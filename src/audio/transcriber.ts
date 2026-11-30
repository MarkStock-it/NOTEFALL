import {
  BasicPitch,
  outputToNotesPoly,
} from '@spotify/basic-pitch';
import { Midi } from '@tonejs/midi';
import { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile } from '@ffmpeg/util';
import { NoteEvent, SongData } from '../types/note';
import { MIDI_MAX, MIDI_MIN } from '../utils/music';
import { loadTranskunBuffers, type TranskunBuffers } from './transkun/buffers';
import {
  detectWebGpuSupport,
  TranskunHeadsModel,
  TranskunModel,
  type GpuCapabilityInfo,
} from './transkun/onnxModel';
import { TranskunTranscriber } from './transkun/transkunTranscriber';

export { detectWebGpuSupport, type GpuCapabilityInfo };

const BASIC_PITCH_SAMPLE_RATE = 22050;
const BASIC_PITCH_FFT_HOP = 256;
const BASIC_PITCH_HOP_SAMPLES = BASIC_PITCH_SAMPLE_RATE * 2 - BASIC_PITCH_FFT_HOP - 30 * BASIC_PITCH_FFT_HOP; // 36164
const TRANSKUN_SAMPLE_RATE = 44100;
const MAX_AUDIO_DURATION_SECONDS = 610; // ~10 minutes
const MAX_FILE_BYTES = 250 * 1024 * 1024; // 250 MB safety cap

const TRANSKUN_HF_BASE = 'https://huggingface.co/TuesdayCrowd/transkun-onnx/resolve/main/';

let cachedBasicPitch: BasicPitch | null = null;
let ffmpegInstance: FFmpeg | null = null;
let cachedTranskunBuffers: TranskunBuffers | null = null;
let cachedTranskunModel: TranskunModel | null = null;
let cachedTranskunHeads: TranskunHeadsModel | null = null;

export type TranscriptionMode = 'balanced' | 'expressive' | 'clean';
export type TranscriptionEngine = 'transkun-gpu' | 'basic-pitch';

export interface TranscriptionProgress {
  stage: 'decoding' | 'extracting' | 'loading-model' | 'transcribing' | 'finalizing';
  percent: number; // 0 to 100
  message: string;
  backendLabel?: string;
}

interface InternalNote {
  midi: number;
  start: number;
  duration: number;
  startFrame: number;
  endFrame: number;
  rawConfidence: number;
  velocity: number;
}

const MODE_PRESETS: Record<
  TranscriptionMode,
  {
    onsetThresh: number;
    frameThresh: number;
    minNoteFrames: number;
    energyTolerance: number;
    maxBoostGain: number;
    minNoteDurationSec: number;
    reStrikeOnsetMin: number;
  }
> = {
  balanced: {
    onsetThresh: 0.44,
    frameThresh: 0.27,
    minNoteFrames: 5,
    energyTolerance: 11,
    maxBoostGain: 4.5,
    minNoteDurationSec: 0.065,
    reStrikeOnsetMin: 0.64,
  },
  expressive: {
    onsetThresh: 0.36,
    frameThresh: 0.21,
    minNoteFrames: 4,
    energyTolerance: 14,
    maxBoostGain: 6.0,
    minNoteDurationSec: 0.055,
    reStrikeOnsetMin: 0.58,
  },
  clean: {
    onsetThresh: 0.54,
    frameThresh: 0.34,
    minNoteFrames: 6,
    energyTolerance: 8,
    maxBoostGain: 3.0,
    minNoteDurationSec: 0.08,
    reStrikeOnsetMin: 0.68,
  },
};

const ASSET_BASE = (import.meta.env.BASE_URL || '/').replace(/\/?$/, '/');

function yieldToMainThread(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

function getTitleFromFileName(fileName: string): string {
  const withoutExt = fileName.replace(/\.[^/.]+$/, '').trim();
  return withoutExt || 'Uploaded Recording';
}

function getFileExtension(fileName: string): string {
  const parts = fileName.toLowerCase().split('.');
  return parts.length > 1 ? parts[parts.length - 1] : '';
}

async function getBasicPitchInstance(): Promise<BasicPitch> {
  if (!cachedBasicPitch) {
    cachedBasicPitch = new BasicPitch(`${ASSET_BASE}basic-pitch-model/model.json`);
  }
  try {
    await cachedBasicPitch.model;
    return cachedBasicPitch;
  } catch (err) {
    cachedBasicPitch = null;
    throw err;
  }
}

async function getFFmpeg(): Promise<FFmpeg> {
  if (ffmpegInstance && ffmpegInstance.loaded) {
    return ffmpegInstance;
  }
  const ffmpeg = new FFmpeg();
  await ffmpeg.load({
    coreURL: `${ASSET_BASE}ffmpeg-core/ffmpeg-core.js`,
    wasmURL: `${ASSET_BASE}ffmpeg-core/ffmpeg-core.wasm`,
  });
  ffmpegInstance = ffmpeg;
  return ffmpeg;
}

async function extractAudioWithFFmpeg(
  file: File,
  onProgress: (p: TranscriptionProgress) => void,
  signal?: AbortSignal
): Promise<ArrayBuffer> {
  const ffmpeg = await getFFmpeg();
  if (signal?.aborted) {
    throw new DOMException('Cancelled', 'AbortError');
  }

  const ext = getFileExtension(file.name).replace(/[^a-z0-9]/g, '') || 'mp4';
  const inputName = `input.${ext}`;
  const outputName = 'extracted.wav';

  const onFfmpegProgress = ({ progress }: { progress: number }) => {
    const pct = Math.min(20, Math.max(8, Math.round(8 + Math.max(0, Math.min(1, progress)) * 12)));
    onProgress({
      stage: 'extracting',
      percent: pct,
      message: 'Extracting audio track from file...',
    });
  };

  ffmpeg.on('progress', onFfmpegProgress);

  try {
    const fileData = await fetchFile(file);
    await ffmpeg.writeFile(inputName, fileData);

    const exitCode = await ffmpeg.exec(
      [
        '-i',
        inputName,
        '-vn',
        '-sn',
        '-dn',
        '-ac',
        '1',
        '-ar',
        String(BASIC_PITCH_SAMPLE_RATE),
        '-c:a',
        'pcm_s16le',
        '-f',
        'wav',
        outputName,
      ],
      -1,
      { signal }
    );
    if (exitCode !== 0) {
      throw new Error('Could not extract an audio track from this video or audio file.');
    }

    const wavBytes = await ffmpeg.readFile(outputName);
    if (!(wavBytes instanceof Uint8Array) || wavBytes.byteLength === 0) {
      throw new Error('No audio stream was found in the uploaded file.');
    }
    return wavBytes.slice().buffer;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError' && ffmpegInstance) {
      try {
        ffmpegInstance.terminate();
      } catch {
        // Ignore termination errors
      }
      ffmpegInstance = null;
    }
    throw err;
  } finally {
    ffmpeg.off('progress', onFfmpegProgress);
    try {
      await ffmpeg.deleteFile(inputName);
    } catch {
      // Ignore cleanup errors
    }
    try {
      await ffmpeg.deleteFile(outputName);
    } catch {
      // Ignore cleanup errors
    }
  }
}

async function decodeToAudioBuffer(
  file: File,
  onProgress: (p: TranscriptionProgress) => void,
  signal?: AbortSignal
): Promise<AudioBuffer> {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) {
    throw new Error('Web Audio API is not supported in this browser.');
  }

  const ext = getFileExtension(file.name);
  const isLargeVideo =
    file.size > 40 * 1024 * 1024 && ['mp4', 'mov', 'webm', 'm4v', 'mkv', 'avi'].includes(ext);

  const ctx = new AudioCtx();
  try {
    if (!isLargeVideo) {
      const rawBuffer = await file.arrayBuffer();
      if (signal?.aborted) {
        throw new DOMException('Cancelled', 'AbortError');
      }

      try {
        return await ctx.decodeAudioData(rawBuffer);
      } catch {
        // Fallback to ffmpeg.wasm when browser decoder cannot handle the container/codec
      }
    }

    onProgress({
      stage: 'extracting',
      percent: 10,
      message: 'Extracting audio track with FFmpeg...',
    });
    const wavBuffer = await extractAudioWithFFmpeg(file, onProgress, signal);
    if (signal?.aborted) {
      throw new DOMException('Cancelled', 'AbortError');
    }
    return await ctx.decodeAudioData(wavBuffer);
  } finally {
    await ctx.close().catch(() => undefined);
  }
}

/**
 * Resample to 22.05 kHz mono, remove DC / pedal thump (<28Hz) and mic hiss (>5500Hz),
 * and build both:
 *  - `originalSamples`: peak-normalized clean audio for measuring true note dynamics
 *  - `leveledSamples`: smoothed local-RMS leveled audio so soft emotional (pp) notes
 *    remain clearly audible to BasicPitch without amplifying background noise or clipping ff chords
 */
async function conditionAndLevelAudio(
  audioBuffer: AudioBuffer,
  maxBoostGain: number
): Promise<{ originalSamples: Float32Array; leveledSamples: Float32Array }> {
  const targetLength = Math.max(1, Math.ceil(audioBuffer.duration * BASIC_PITCH_SAMPLE_RATE));
  const offlineCtx = new OfflineAudioContext(1, targetLength, BASIC_PITCH_SAMPLE_RATE);

  const source = offlineCtx.createBufferSource();
  source.buffer = audioBuffer;

  const highpass = offlineCtx.createBiquadFilter();
  highpass.type = 'highpass';
  highpass.frequency.value = 28;
  highpass.Q.value = 0.707;

  const lowpass = offlineCtx.createBiquadFilter();
  lowpass.type = 'lowpass';
  lowpass.frequency.value = 5500;
  lowpass.Q.value = 0.707;

  source.connect(highpass);
  highpass.connect(lowpass);
  lowpass.connect(offlineCtx.destination);
  source.start(0);

  const rendered = await offlineCtx.startRendering();
  const raw = rendered.getChannelData(0);

  let peak = 0;
  for (let i = 0; i < raw.length; i++) {
    const abs = Math.abs(raw[i]);
    if (abs > peak) peak = abs;
  }

  if (peak < 0.0004) {
    throw new Error('This file appears to be silent or too quiet to detect piano notes.');
  }

  const normScale = 0.92 / peak;
  const originalSamples = new Float32Array(raw.length);
  for (let i = 0; i < raw.length; i++) {
    originalSamples[i] = raw[i] * normScale;
  }

  // Local RMS and peak envelope in 25ms blocks for peak-safe expressive dynamic leveling
  const blockSize = Math.floor(BASIC_PITCH_SAMPLE_RATE * 0.025); // ~551 samples
  const numBlocks = Math.max(1, Math.ceil(originalSamples.length / blockSize));
  const blockRms = new Float32Array(numBlocks);
  const blockPeak = new Float32Array(numBlocks);
  const nonZeroRms: number[] = [];

  for (let b = 0; b < numBlocks; b++) {
    const start = b * blockSize;
    const end = Math.min(originalSamples.length, start + blockSize);
    let sumSq = 0;
    let localMax = 0;
    for (let i = start; i < end; i++) {
      const s = originalSamples[i];
      sumSq += s * s;
      const abs = Math.abs(s);
      if (abs > localMax) localMax = abs;
    }
    const rms = Math.sqrt(sumSq / Math.max(1, end - start));
    blockRms[b] = rms;
    blockPeak[b] = localMax;
    if (rms > 0.0005) nonZeroRms.push(rms);
  }

  nonZeroRms.sort((a, b) => a - b);
  const noiseFloor =
    nonZeroRms.length > 0
      ? Math.min(0.03, Math.max(0.0025, nonZeroRms[Math.floor(nonZeroRms.length * 0.12)]))
      : 0.004;

  // Smooth RMS over +-12 blocks (~0.6s) and take look-ahead peak over +-4 blocks (~0.2s)
  const smoothedRms = new Float32Array(numBlocks);
  const lookAheadPeak = new Float32Array(numBlocks);
  const rmsRadius = 12;
  const peakRadius = 4;

  for (let b = 0; b < numBlocks; b++) {
    const lo = Math.max(0, b - rmsRadius);
    const hi = Math.min(numBlocks - 1, b + rmsRadius);
    let sum = 0;
    for (let k = lo; k <= hi; k++) sum += blockRms[k];
    smoothedRms[b] = sum / (hi - lo + 1);

    const pLo = Math.max(0, b - 1);
    const pHi = Math.min(numBlocks - 1, b + peakRadius);
    let pMax = 0;
    for (let k = pLo; k <= pHi; k++) {
      if (blockPeak[k] > pMax) pMax = blockPeak[k];
    }
    lookAheadPeak[b] = pMax;
  }

  const targetRms = 0.15;
  const rawBlockGain = new Float32Array(numBlocks);
  for (let b = 0; b < numBlocks; b++) {
    const localRms = smoothedRms[b];
    const peakCeiling = 0.86 / Math.max(lookAheadPeak[b], 0.001);
    if (localRms <= noiseFloor * 1.15) {
      rawBlockGain[b] = Math.min(0.55, peakCeiling);
    } else {
      const desiredGain = Math.min(maxBoostGain, Math.max(0.65, targetRms / localRms));
      rawBlockGain[b] = Math.min(desiredGain, peakCeiling);
    }
  }

  // Asymmetric gain smoother: fast ducking before forte attacks, smooth recovery after
  const blockGain = new Float32Array(numBlocks);
  blockGain[0] = rawBlockGain[0];
  for (let b = 1; b < numBlocks; b++) {
    const prev = blockGain[b - 1];
    const target = rawBlockGain[b];
    const coeff = target < prev ? 0.65 : 0.14;
    blockGain[b] = prev + (target - prev) * coeff;
  }
  for (let b = numBlocks - 2; b >= 0; b--) {
    const next = blockGain[b + 1];
    if (next < blockGain[b]) {
      blockGain[b] = blockGain[b] + (next - blockGain[b]) * 0.65;
    }
  }

  const leveledSamples = new Float32Array(originalSamples.length);
  for (let b = 0; b < numBlocks; b++) {
    const start = b * blockSize;
    const end = Math.min(originalSamples.length, start + blockSize);
    const g0 = blockGain[b];
    const g1 = b + 1 < numBlocks ? blockGain[b + 1] : g0;
    const len = Math.max(1, end - start);

    for (let i = start; i < end; i++) {
      const t = (i - start) / len;
      const gain = g0 + (g1 - g0) * t;
      const val = originalSamples[i] * gain;
      leveledSamples[i] = val > 0.96 ? 0.96 : val < -0.96 ? -0.96 : val;
    }
  }

  return { originalSamples, leveledSamples };
}

function measureWindowRms(samples: Float32Array, startSec: number, endSec: number): number {
  const s0 = Math.max(0, Math.floor(startSec * BASIC_PITCH_SAMPLE_RATE));
  const s1 = Math.min(samples.length, Math.max(s0 + 1, Math.ceil(endSec * BASIC_PITCH_SAMPLE_RATE)));
  let sumSq = 0;
  for (let i = s0; i < s1; i++) {
    const x = samples[i];
    sumSq += x * x;
  }
  return Math.sqrt(sumSq / Math.max(1, s1 - s0));
}

function applyExpressiveDynamics(notes: InternalNote[], originalSamples: Float32Array): void {
  if (notes.length === 0) return;

  const noteRmsValues: number[] = new Array(notes.length);
  for (let i = 0; i < notes.length; i++) {
    const n = notes[i];
    const winEnd = Math.min(n.start + Math.max(0.05, Math.min(0.11, n.duration)), n.start + 0.11);
    noteRmsValues[i] = measureWindowRms(originalSamples, Math.max(0, n.start - 0.008), winEnd);
  }

  const sortedRms = noteRmsValues.slice().sort((a, b) => a - b);
  const p95Rms = Math.max(0.015, sortedRms[Math.floor(sortedRms.length * 0.95)] || 0.15);

  for (let i = 0; i < notes.length; i++) {
    const rel = Math.min(1, Math.max(0, noteRmsValues[i] / p95Rms));
    const audioVel = Math.pow(rel, 0.52);
    const blended = audioVel * 0.62 + notes[i].rawConfidence * 0.38;
    notes[i].velocity = Number(Math.min(1, Math.max(0.18, blended)).toFixed(3));
  }
}

/**
 * Prevent BasicPitch from splitting a sustaining note in half whenever another chord note
 * starts or releases nearby and causes a small mid-sustain onset bump.
 */
function suppressMidSustainOnsets(
  frames: number[][],
  onsets: number[][],
  reStrikeOnsetMin: number
): void {
  const numFrames = frames.length;
  if (numFrames < 4) return;
  const numBins = frames[0].length;

  for (let f = 3; f < numFrames; f++) {
    for (let m = 0; m < numBins; m++) {
      const o = onsets[f][m];
      if (o <= 0 || o >= reStrikeOnsetMin) continue;

      const f0 = frames[f][m];
      const f1 = frames[f - 1][m];
      const f2 = frames[f - 2][m];
      const f3 = frames[f - 3][m];
      if (f0 >= 0.42 && f1 >= 0.42 && f2 >= 0.42 && f3 >= 0.38) {
        onsets[f][m] = 0;
      }
    }
  }
}

function cleanupPianoNotes(
  notes: InternalNote[],
  frames: number[][],
  onsets: number[][],
  mode: TranscriptionMode
): InternalNote[] {
  if (notes.length === 0) return [];
  const preset = MODE_PRESETS[mode];

  // 1. Merge same-pitch splits and micro-stutters FIRST so fundamentals keep their full duration
  const byMidi = new Map<number, InternalNote[]>();
  for (const n of notes) {
    const list = byMidi.get(n.midi);
    if (list) list.push(n);
    else byMidi.set(n.midi, [n]);
  }

  const mergedNotes: InternalNote[] = [];
  for (const list of byMidi.values()) {
    list.sort((a, b) => a.start - b.start);
    const cleanedPitch: InternalNote[] = [];
    const binIdx = list[0].midi - 21;

    for (const n of list) {
      const prev = cleanedPitch[cleanedPitch.length - 1];
      if (!prev) {
        cleanedPitch.push({ ...n });
        continue;
      }

      const prevEnd = prev.start + prev.duration;
      const gapSec = n.start - prevEnd;
      const isDoubleTrigger = n.start - prev.start < 0.075;

      let isContinuousSustainSplit = false;
      if (gapSec <= 0.045 && binIdx >= 0 && binIdx < 88) {
        const sCheck = Math.max(0, n.startFrame - 2);
        const eCheck = Math.min(frames.length - 1, n.startFrame + 1);
        let minFrameVal = 1;
        for (let f = sCheck; f <= eCheck; f++) {
          minFrameVal = Math.min(minFrameVal, frames[f]?.[binIdx] ?? 0);
        }
        const onsetPeak = Math.max(
          onsets[n.startFrame]?.[binIdx] ?? 0,
          onsets[Math.max(0, n.startFrame - 1)]?.[binIdx] ?? 0
        );
        if (minFrameVal >= preset.frameThresh + 0.08 && onsetPeak < preset.reStrikeOnsetMin) {
          isContinuousSustainSplit = true;
        }
      }

      if (isDoubleTrigger || isContinuousSustainSplit) {
        const curEnd = n.start + n.duration;
        const nextEnd = Math.max(prevEnd, curEnd);
        prev.duration = Number((nextEnd - prev.start).toFixed(3));
        prev.endFrame = Math.max(prev.endFrame, n.endFrame);
        prev.rawConfidence = Math.max(prev.rawConfidence, n.rawConfidence);
        prev.velocity = Math.max(prev.velocity, n.velocity);
      } else {
        if (prevEnd > n.start - 0.008) {
          prev.duration = Math.max(0.05, Number((n.start - 0.008 - prev.start).toFixed(3)));
        }
        cleanedPitch.push({ ...n });
      }
    }

    mergedNotes.push(...cleanedPitch);
  }

  // 2. Suppress harmonic/octave overtone ghosts (+12, +19, +24) triggered by strong lower notes
  const byStart = mergedNotes.slice().sort((a, b) => a.start - b.start || a.midi - b.midi);
  const keepAfterHarmonicFilter = new Array<boolean>(byStart.length).fill(true);
  const ghostRatioLimit = mode === 'expressive' ? 0.52 : mode === 'balanced' ? 0.6 : 0.68;

  for (let i = 0; i < byStart.length; i++) {
    if (!keepAfterHarmonicFilter[i]) continue;
    const candidate = byStart[i];

    for (let j = i - 1; j >= 0; j--) {
      const lower = byStart[j];
      if (candidate.start - lower.start > 0.05) break;
      if (!keepAfterHarmonicFilter[j]) continue;

      const interval = candidate.midi - lower.midi;
      if (interval === 12 || interval === 19 || interval === 24) {
        const isWeaker = candidate.rawConfidence < lower.rawConfidence * ghostRatioLimit;
        const isShortOrFaint =
          candidate.duration < lower.duration * 0.72 || candidate.rawConfidence < 0.4;
        if (isWeaker && isShortOrFaint) {
          keepAfterHarmonicFilter[i] = false;
          break;
        }
      }
    }

    if (!keepAfterHarmonicFilter[i]) continue;

    for (let j = i + 1; j < byStart.length; j++) {
      const other = byStart[j];
      if (other.start - candidate.start > 0.05) break;
      const interval = candidate.midi - other.midi;
      if (interval === 12 || interval === 19 || interval === 24) {
        const isWeaker = candidate.rawConfidence < other.rawConfidence * ghostRatioLimit;
        const isShortOrFaint =
          candidate.duration < other.duration * 0.72 || candidate.rawConfidence < 0.4;
        if (isWeaker && isShortOrFaint) {
          keepAfterHarmonicFilter[i] = false;
          break;
        }
      }
    }
  }

  // 3. Simultaneous 10-finger polyphony guard per 40ms onset slice
  const filtered = byStart.filter((_, idx) => keepAfterHarmonicFilter[idx]);
  filtered.sort((a, b) => a.start - b.start || b.rawConfidence - a.rawConfidence);

  const finalNotes: InternalNote[] = [];
  let idx = 0;
  while (idx < filtered.length) {
    const windowStart = filtered[idx].start;
    const slice: InternalNote[] = [];
    while (idx < filtered.length && filtered[idx].start - windowStart <= 0.04) {
      slice.push(filtered[idx]);
      idx++;
    }
    if (slice.length <= 10) {
      finalNotes.push(...slice);
    } else {
      slice.sort((a, b) => b.rawConfidence * b.velocity - a.rawConfidence * a.velocity);
      finalNotes.push(...slice.slice(0, 10));
    }
  }

  finalNotes.sort((a, b) => a.start - b.start || a.midi - b.midi);
  return finalNotes;
}

function estimateTempoBpm(notes: NoteEvent[]): number | undefined {
  if (notes.length < 12) return undefined;

  // Group simultaneous chords into single onset timestamps (within 45ms)
  const onsets: number[] = [];
  for (const n of notes) {
    if (n.velocity < 0.28) continue;
    if (onsets.length === 0 || n.start - onsets[onsets.length - 1] > 0.045) {
      onsets.push(n.start);
    }
  }

  if (onsets.length < 8) return undefined;

  const bpmBins = new Float32Array(201); // indices 50..180 used
  for (let i = 0; i < onsets.length; i++) {
    for (let j = i + 1; j < Math.min(onsets.length, i + 5); j++) {
      const dt = onsets[j] - onsets[i];
      if (dt < 0.22 || dt > 1.8) continue;
      let bpm = 60 / dt;
      while (bpm < 64) bpm *= 2;
      while (bpm > 136) bpm /= 2;
      const rounded = Math.round(bpm);
      if (rounded >= 55 && rounded <= 150) {
        const weight = j === i + 1 ? 1.5 : 0.7;
        bpmBins[rounded] += weight;
        bpmBins[rounded - 1] += weight * 0.5;
        bpmBins[rounded + 1] += weight * 0.5;
      }
    }
  }

  let bestBpm = 100;
  let bestScore = 0;
  for (let b = 60; b <= 140; b++) {
    if (bpmBins[b] > bestScore) {
      bestScore = bpmBins[b];
      bestBpm = b;
    }
  }

  return bestScore >= 4 ? bestBpm : undefined;
}

export async function parseMidiFile(file: File): Promise<SongData> {
  const buffer = await file.arrayBuffer();
  const midi = new Midi(buffer);

  const notes: NoteEvent[] = [];
  for (const track of midi.tracks) {
    for (const n of track.notes) {
      const clampedMidi = Math.round(n.midi);
      if (clampedMidi < MIDI_MIN || clampedMidi > MIDI_MAX) continue;
      if (n.duration < 0.04) continue;
      notes.push({
        midi: clampedMidi,
        start: Number(Math.max(0, n.time).toFixed(4)),
        duration: Number(Math.max(0.05, n.duration).toFixed(4)),
        velocity: Number(Math.min(1, Math.max(0.1, n.velocity)).toFixed(3)),
      });
    }
  }

  notes.sort((a, b) => a.start - b.start || a.midi - b.midi);

  if (notes.length === 0) {
    throw new Error('This MIDI file does not contain any playable piano notes.');
  }

  const bpmFromMidi =
    midi.header.tempos?.[0]?.bpm && Number.isFinite(midi.header.tempos[0].bpm)
      ? Math.min(200, Math.max(50, Math.round(midi.header.tempos[0].bpm)))
      : estimateTempoBpm(notes);

  const maxEnd = notes.reduce((max, n) => Math.max(max, n.start + n.duration), 0);
  return {
    id: `midi-${Date.now()}`,
    title: getTitleFromFileName(file.name),
    tempoBpm: bpmFromMidi,
    notes,
    duration: Number(Math.max(1, maxEnd + 0.5).toFixed(2)),
  };
}

async function resampleToMono44100(audioBuffer: AudioBuffer): Promise<Float32Array> {
  const targetLength = Math.max(1, Math.ceil(audioBuffer.duration * TRANSKUN_SAMPLE_RATE));
  const offlineCtx = new OfflineAudioContext(1, targetLength, TRANSKUN_SAMPLE_RATE);

  const source = offlineCtx.createBufferSource();
  source.buffer = audioBuffer;

  // Strip DC offset and sub-24Hz rumble while preserving A0 (27.5 Hz)
  const highpass = offlineCtx.createBiquadFilter();
  highpass.type = 'highpass';
  highpass.frequency.value = 24;
  highpass.Q.value = 0.707;

  source.connect(highpass);
  highpass.connect(offlineCtx.destination);
  source.start(0);

  const rendered = await offlineCtx.startRendering();
  const mono = rendered.getChannelData(0);

  let peak = 0;
  for (let i = 0; i < mono.length; i++) {
    const abs = Math.abs(mono[i]);
    if (abs > peak) peak = abs;
  }
  if (peak < 0.0004) {
    throw new Error('This file appears to be silent or too quiet to detect piano notes.');
  }

  // Normalize gentle dynamics safely for Transkun
  const copy = new Float32Array(mono.length);
  const scale = peak > 0.96 ? 0.94 / peak : peak < 0.25 ? 0.5 / peak : 1.0;
  for (let i = 0; i < mono.length; i++) {
    copy[i] = mono[i] * scale;
  }
  return copy;
}

async function runTranskunGpuTranscription(
  file: File,
  decoded: AudioBuffer,
  mode: TranscriptionMode,
  onProgress: (p: TranscriptionProgress) => void,
  signal?: AbortSignal
): Promise<SongData> {
  onProgress({
    stage: 'decoding',
    percent: 22,
    message: 'Preparing 44.1 kHz studio audio for piano AI...',
  });

  const mono44k = await resampleToMono44100(decoded);
  if (signal?.aborted) {
    throw new DOMException('Cancelled', 'AbortError');
  }

  if (!cachedTranskunBuffers) {
    onProgress({
      stage: 'loading-model',
      percent: 25,
      message: 'Loading Transkun mel filterbank...',
    });
    cachedTranskunBuffers = await loadTranskunBuffers(`${ASSET_BASE}models/transkun/`);
  }

  const gpuInfo = await detectWebGpuSupport();
  const preferWebGpu = gpuInfo.hasWebGpu;

  if (!cachedTranskunModel) {
    cachedTranskunModel = new TranskunModel(`${TRANSKUN_HF_BASE}transkun.onnx`);
  }
  if (!cachedTranskunHeads) {
    cachedTranskunHeads = new TranskunHeadsModel(`${TRANSKUN_HF_BASE}transkun-heads.onnx`);
  }

  onProgress({
    stage: 'loading-model',
    percent: 27,
    message: preferWebGpu
      ? 'Downloading / initializing Transkun V2 GPU model (~56 MB, cached)...'
      : 'Downloading / initializing Transkun V2 model (~56 MB, cached)...',
  });

  const activeBackend = await cachedTranskunModel.load(
    preferWebGpu,
    (loaded, total) => {
      const ratio = total > 0 ? Math.min(1, loaded / total) : 0;
      const mbLoaded = (loaded / (1024 * 1024)).toFixed(1);
      const mbTotal = (total / (1024 * 1024)).toFixed(1);
      const pct = Math.min(44, Math.round(27 + ratio * 17));
      onProgress({
        stage: 'loading-model',
        percent: pct,
        message:
          ratio >= 0.99
            ? preferWebGpu
              ? 'Compiling WebGPU shaders...'
              : 'Initializing ONNX runtime...'
            : `Downloading Transkun V2 (${mbLoaded} / ${mbTotal} MB)...`,
      });
    },
    signal
  );

  await cachedTranskunHeads.load(activeBackend === 'webgpu', undefined, signal);

  const backendLabel =
    activeBackend === 'webgpu'
      ? `WebGPU GPU${gpuInfo.adapterLabel ? ` (${gpuInfo.adapterLabel})` : ''}`
      : 'WASM SIMD';

  onProgress({
    stage: 'transcribing',
    percent: 46,
    message: `Transcribing grand piano on ${backendLabel}...`,
    backendLabel,
  });

  const engine = new TranskunTranscriber(
    cachedTranskunBuffers,
    cachedTranskunModel,
    cachedTranskunHeads
  );

  const notes = await engine.transcribe(
    mono44k,
    (tp) => {
      const segPct = tp.segmentsTotal > 0 ? tp.segmentsDone / tp.segmentsTotal : 0;
      const pct = Math.min(95, Math.round(46 + segPct * 49));
      const stageDesc =
        tp.stage === 'onnx'
          ? 'GPU transformer pass'
          : tp.stage === 'viterbi'
          ? 'Semi-CRF note decoding'
          : tp.stage === 'heads'
          ? 'Refining velocity & timing'
          : 'Computing spectrogram';
      onProgress({
        stage: 'transcribing',
        percent: pct,
        message: `${stageDesc} (segment ${Math.min(tp.segmentsTotal, tp.segmentsDone + 1)}/${tp.segmentsTotal})...`,
        backendLabel,
      });
    },
    signal,
    mode !== 'clean'
  );

  if (notes.length === 0) {
    throw new Error('No clear piano notes were detected in this recording.');
  }

  const estimatedBpm = estimateTempoBpm(notes);
  const maxNoteEnd = notes.reduce((max, n) => Math.max(max, n.start + n.duration), 0);

  onProgress({
    stage: 'finalizing',
    percent: 100,
    message: `Detected ${notes.length} notes via Transkun V2 (${backendLabel}).`,
    backendLabel,
  });

  return {
    id: `transkun-${Date.now()}`,
    title: getTitleFromFileName(file.name),
    tempoBpm: estimatedBpm,
    notes,
    duration: Number(Math.max(decoded.duration, maxNoteEnd + 0.4).toFixed(2)),
  };
}

export async function transcribeAudioFile(
  file: File,
  onProgress: (p: TranscriptionProgress) => void,
  signal?: AbortSignal,
  mode: TranscriptionMode = 'expressive',
  engine: TranscriptionEngine = 'transkun-gpu'
): Promise<SongData> {
  if (file.size === 0) {
    throw new Error('The selected file is empty.');
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new Error('This file is over 250 MB. Please upload a shorter or compressed audio/video file.');
  }

  const ext = getFileExtension(file.name);
  if (ext === 'mid' || ext === 'midi') {
    onProgress({ stage: 'decoding', percent: 45, message: 'Reading MIDI file...' });
    const song = await parseMidiFile(file);
    onProgress({ stage: 'finalizing', percent: 100, message: 'MIDI loaded.' });
    return song;
  }

  const preset = MODE_PRESETS[mode];

  onProgress({
    stage: 'decoding',
    percent: 4,
    message: 'Decoding audio in your browser...',
  });

  const decoded = await decodeToAudioBuffer(file, onProgress, signal);
  if (signal?.aborted) {
    throw new DOMException('Cancelled', 'AbortError');
  }

  if (decoded.duration > MAX_AUDIO_DURATION_SECONDS) {
    throw new Error(
      `This recording is ${Math.ceil(decoded.duration / 60)} minutes long. Please upload a file under 10 minutes.`
    );
  }

  if (decoded.duration < 0.35) {
    throw new Error('This recording is too short to transcribe.');
  }

  if (engine === 'transkun-gpu') {
    try {
      return await runTranskunGpuTranscription(file, decoded, mode, onProgress, signal);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw err;
      }
      console.warn('Transkun GPU transcription failed, falling back to BasicPitch:', err);
      onProgress({
        stage: 'loading-model',
        percent: 25,
        message: 'GPU model unavailable — switching to built-in BasicPitch analyzer...',
      });
    }
  }

  onProgress({
    stage: 'decoding',
    percent: 22,
    message: 'Conditioning audio & balancing dynamic range...',
  });

  const { originalSamples, leveledSamples } = await conditionAndLevelAudio(
    decoded,
    preset.maxBoostGain
  );
  if (signal?.aborted) {
    throw new DOMException('Cancelled', 'AbortError');
  }

  onProgress({
    stage: 'loading-model',
    percent: 28,
    message: 'Loading piano transcription neural model...',
  });

  const basicPitch = await getBasicPitchInstance();
  if (signal?.aborted) {
    throw new DOMException('Cancelled', 'AbortError');
  }

  // Run BasicPitch window-by-window with explicit tensor disposal and sample-accurate frame timestamps
  const [reshapedInput] = await basicPitch.prepareData(leveledSamples);
  const numWindows = reshapedInput.shape[0];
  const frames: number[][] = [];
  const onsets: number[][] = [];
  const frameTimes: number[] = [];

  try {
    for (let w = 0; w < numWindows; w++) {
      if (signal?.aborted) {
        throw new DOMException('Cancelled', 'AbortError');
      }

      const [framesT, onsetsT, contoursT] = await basicPitch.evaluateSingleFrame(reshapedInput, w);
      const unwrappedFrames = basicPitch.unwrapOutput(framesT);
      const unwrappedOnsets = basicPitch.unwrapOutput(onsetsT);

      framesT.dispose();
      onsetsT.dispose();
      contoursT.dispose();

      const [fArr, oArr] = await Promise.all([
        unwrappedFrames.array(),
        unwrappedOnsets.array(),
      ]);

      unwrappedFrames.dispose();
      unwrappedOnsets.dispose();

      for (let localIdx = 0; localIdx < fArr.length; localIdx++) {
        const tSec =
          (w * BASIC_PITCH_HOP_SAMPLES + localIdx * BASIC_PITCH_FFT_HOP) /
          BASIC_PITCH_SAMPLE_RATE;
        if (tSec > decoded.duration + 0.05) break;
        frames.push(fArr[localIdx]);
        onsets.push(oArr[localIdx]);
        frameTimes.push(tSec);
      }

      const pct = Math.min(89, Math.round(30 + ((w + 1) / numWindows) * 59));
      onProgress({
        stage: 'transcribing',
        percent: pct,
        message: `Analyzing piano notes (${pct}%)...`,
      });

      if (w % 2 === 1) {
        await yieldToMainThread();
      }
    }
  } finally {
    reshapedInput.dispose();
  }

  if (frames.length === 0 || onsets.length === 0) {
    throw new Error('Could not extract spectrogram frames from this recording.');
  }

  onProgress({
    stage: 'finalizing',
    percent: 93,
    message: 'Refining dynamics & filtering pedal overtones...',
  });
  await yieldToMainThread();

  // Suppress spurious mid-sustain onset bumps caused by adjacent notes entering/releasing
  suppressMidSustainOnsets(frames, onsets, preset.reStrikeOnsetMin);

  // melodiaTrick=false & inferOnsets=false prevents sustain-pedal shimmer and false splits
  const polyEvents = outputToNotesPoly(
    frames,
    onsets,
    preset.onsetThresh,
    preset.frameThresh,
    preset.minNoteFrames,
    false,
    4250,
    27.5,
    false,
    preset.energyTolerance
  );

  const rawNotes: InternalNote[] = [];
  for (const ev of polyEvents) {
    if (ev.startFrame >= frameTimes.length - 1) continue;
    const startIdx = Math.max(0, ev.startFrame);
    const endIdx = Math.min(
      frameTimes.length - 1,
      ev.startFrame + Math.max(1, ev.durationFrames)
    );
    const startSec = frameTimes[startIdx];
    const durationSec = Math.max(0, frameTimes[endIdx] - startSec);
    const clampedMidi = Math.round(ev.pitchMidi);

    if (clampedMidi < MIDI_MIN || clampedMidi > MIDI_MAX) continue;
    if (durationSec < preset.minNoteDurationSec) continue;

    rawNotes.push({
      midi: clampedMidi,
      start: Number(Math.max(0, startSec).toFixed(3)),
      duration: Number(durationSec.toFixed(3)),
      startFrame: startIdx,
      endFrame: endIdx,
      rawConfidence: Math.min(1, Math.max(0, ev.amplitude)),
      velocity: Math.min(1, Math.max(0.2, ev.amplitude)),
    });
  }

  applyExpressiveDynamics(rawNotes, originalSamples);
  const cleaned = cleanupPianoNotes(rawNotes, frames, onsets, mode);

  if (cleaned.length === 0) {
    throw new Error(
      'No clear piano notes were detected. Try switching Sensitivity to "Expressive" or uploading a cleaner solo piano recording.'
    );
  }

  const finalNotes: NoteEvent[] = cleaned.map((n) => ({
    midi: n.midi,
    start: n.start,
    duration: n.duration,
    velocity: n.velocity,
  }));

  const estimatedBpm = estimateTempoBpm(finalNotes);
  const maxNoteEnd = finalNotes.reduce((max, n) => Math.max(max, n.start + n.duration), 0);

  onProgress({
    stage: 'finalizing',
    percent: 100,
    message: `Detected ${finalNotes.length} notes.`,
  });

  return {
    id: `transcribed-${Date.now()}`,
    title: getTitleFromFileName(file.name),
    tempoBpm: estimatedBpm,
    notes: finalNotes,
    duration: Number(Math.max(decoded.duration, maxNoteEnd + 0.4).toFixed(2)),
  };
}
