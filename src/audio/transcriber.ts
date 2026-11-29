import {
  BasicPitch,
  addPitchBendsToNoteEvents,
  noteFramesToTime,
  outputToNotesPoly,
} from '@spotify/basic-pitch';
import { Midi } from '@tonejs/midi';
import { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile } from '@ffmpeg/util';
import { NoteEvent, SongData } from '../types/note';
import { MIDI_MAX, MIDI_MIN } from '../utils/music';

const BASIC_PITCH_SAMPLE_RATE = 22050;
const MAX_AUDIO_DURATION_SECONDS = 310; // ~5 minutes
const CHUNK_SECONDS = 24;
const OVERLAP_SECONDS = 1;
const MIN_NOTE_DURATION = 0.08;
const MIN_NOTE_VELOCITY = 0.22;

let cachedBasicPitch: BasicPitch | null = null;
let ffmpegInstance: FFmpeg | null = null;

export interface TranscriptionProgress {
  stage: 'decoding' | 'extracting' | 'loading-model' | 'transcribing' | 'finalizing';
  percent: number; // 0 to 100
  message: string;
}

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
    cachedBasicPitch = new BasicPitch('/basic-pitch-model/model.json');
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
    coreURL: '/ffmpeg-core/ffmpeg-core.js',
    wasmURL: '/ffmpeg-core/ffmpeg-core.wasm',
  });
  ffmpegInstance = ffmpeg;
  return ffmpeg;
}

async function extractAudioWithFFmpeg(
  file: File,
  signal?: AbortSignal
): Promise<ArrayBuffer> {
  const ffmpeg = await getFFmpeg();
  if (signal?.aborted) {
    throw new DOMException('Cancelled', 'AbortError');
  }

  const ext = getFileExtension(file.name) || 'mp4';
  const inputName = `input.${ext}`;
  const outputName = 'extracted.wav';

  try {
    const fileData = await fetchFile(file);
    await ffmpeg.writeFile(inputName, fileData);

    const exitCode = await ffmpeg.exec(
      ['-i', inputName, '-vn', '-ac', '1', '-ar', String(BASIC_PITCH_SAMPLE_RATE), '-f', 'wav', outputName],
      -1,
      { signal }
    );
    if (exitCode !== 0) {
      throw new Error('FFmpeg failed to extract an audio track from this file.');
    }

    const wavBytes = await ffmpeg.readFile(outputName);
    if (!(wavBytes instanceof Uint8Array) || wavBytes.byteLength === 0) {
      throw new Error('No audio stream was found in the uploaded file.');
    }
    return wavBytes.slice().buffer;
  } finally {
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
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) {
    throw new Error('Web Audio API is not supported in this browser.');
  }

  const ctx = new AudioCtx();
  try {
    const rawBuffer = await file.arrayBuffer();
    if (signal?.aborted) {
      throw new DOMException('Cancelled', 'AbortError');
    }

    try {
      return await ctx.decodeAudioData(rawBuffer.slice(0));
    } catch {
      // Fallback to ffmpeg.wasm (especially for video containers like .mp4 or unsupported codecs)
      onProgress({
        stage: 'extracting',
        percent: 12,
        message: 'Extracting audio track with FFmpeg...',
      });
      const wavBuffer = await extractAudioWithFFmpeg(file, signal);
      return await ctx.decodeAudioData(wavBuffer);
    }
  } finally {
    await ctx.close().catch(() => undefined);
  }
}

async function resampleTo22050Mono(audioBuffer: AudioBuffer): Promise<Float32Array> {
  if (
    audioBuffer.sampleRate === BASIC_PITCH_SAMPLE_RATE &&
    audioBuffer.numberOfChannels === 1
  ) {
    return audioBuffer.getChannelData(0).slice();
  }

  const targetLength = Math.max(1, Math.ceil(audioBuffer.duration * BASIC_PITCH_SAMPLE_RATE));
  const offlineCtx = new OfflineAudioContext(1, targetLength, BASIC_PITCH_SAMPLE_RATE);
  const source = offlineCtx.createBufferSource();
  source.buffer = audioBuffer;
  source.connect(offlineCtx.destination);
  source.start(0);

  const rendered = await offlineCtx.startRendering();
  return rendered.getChannelData(0).slice();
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

  const maxEnd = notes.reduce((max, n) => Math.max(max, n.start + n.duration), 0);
  return {
    id: `midi-${Date.now()}`,
    title: getTitleFromFileName(file.name),
    notes,
    duration: Number(Math.max(1, maxEnd + 0.5).toFixed(2)),
  };
}

export async function transcribeAudioFile(
  file: File,
  onProgress: (p: TranscriptionProgress) => void,
  signal?: AbortSignal
): Promise<SongData> {
  const ext = getFileExtension(file.name);
  if (ext === 'mid' || ext === 'midi') {
    onProgress({ stage: 'decoding', percent: 40, message: 'Reading MIDI file...' });
    const song = await parseMidiFile(file);
    onProgress({ stage: 'finalizing', percent: 100, message: 'MIDI loaded.' });
    return song;
  }

  onProgress({
    stage: 'decoding',
    percent: 5,
    message: 'Decoding audio in your browser...',
  });

  const decoded = await decodeToAudioBuffer(file, onProgress, signal);
  if (signal?.aborted) {
    throw new DOMException('Cancelled', 'AbortError');
  }

  if (decoded.duration > MAX_AUDIO_DURATION_SECONDS) {
    throw new Error(
      `This recording is ${Math.ceil(decoded.duration / 60)} minutes long. Please upload a file under 5 minutes.`
    );
  }

  if (decoded.duration < 0.3) {
    throw new Error('This audio file is too short to transcribe.');
  }

  onProgress({
    stage: 'decoding',
    percent: 18,
    message: 'Resampling audio to 22.05 kHz mono...',
  });

  const monoSamples = await resampleTo22050Mono(decoded);
  if (signal?.aborted) {
    throw new DOMException('Cancelled', 'AbortError');
  }

  onProgress({
    stage: 'loading-model',
    percent: 24,
    message: 'Loading piano transcription model...',
  });

  const basicPitch = await getBasicPitchInstance();
  if (signal?.aborted) {
    throw new DOMException('Cancelled', 'AbortError');
  }

  // Process in chunks so long recordings keep the UI responsive
  const chunkSampleLen = CHUNK_SECONDS * BASIC_PITCH_SAMPLE_RATE;
  const stepSampleLen = (CHUNK_SECONDS - OVERLAP_SECONDS) * BASIC_PITCH_SAMPLE_RATE;
  const totalSamples = monoSamples.length;

  const chunkStarts: number[] = [];
  for (let offset = 0; offset < totalSamples; offset += stepSampleLen) {
    chunkStarts.push(offset);
    if (offset + chunkSampleLen >= totalSamples) break;
  }

  const rawNotes: NoteEvent[] = [];

  for (let cIdx = 0; cIdx < chunkStarts.length; cIdx++) {
    if (signal?.aborted) {
      throw new DOMException('Cancelled', 'AbortError');
    }

    const startSample = chunkStarts[cIdx];
    const endSample = Math.min(totalSamples, startSample + chunkSampleLen);
    const chunkSlice = monoSamples.slice(startSample, endSample);
    const chunkOffsetSec = startSample / BASIC_PITCH_SAMPLE_RATE;
    const isFirstChunk = cIdx === 0;
    const isLastChunk = cIdx === chunkStarts.length - 1;
    const keepStartSec = isFirstChunk ? 0 : chunkOffsetSec + OVERLAP_SECONDS * 0.5;
    const keepEndSec = isLastChunk
      ? decoded.duration + 1
      : chunkOffsetSec + CHUNK_SECONDS - OVERLAP_SECONDS * 0.5;

    const frames: number[][] = [];
    const onsets: number[][] = [];
    const contours: number[][] = [];

    await basicPitch.evaluateModel(
      chunkSlice,
      (f, o, c) => {
        frames.push(...f);
        onsets.push(...o);
        contours.push(...c);
      },
      (chunkPct) => {
        const overall = 28 + ((cIdx + chunkPct) / chunkStarts.length) * 66;
        onProgress({
          stage: 'transcribing',
          percent: Math.min(94, Math.round(overall)),
          message: `Transcribing notes (${Math.min(94, Math.round(overall))}%)...`,
        });
      }
    );

    if (frames.length > 0 && onsets.length > 0) {
      const polyNotes = outputToNotesPoly(frames, onsets, 0.5, 0.3, 5);
      const withBends =
        contours.length > 0 ? addPitchBendsToNoteEvents(contours, polyNotes) : polyNotes;
      const timedNotes = noteFramesToTime(withBends);

      for (const n of timedNotes) {
        const absStart = n.startTimeSeconds + chunkOffsetSec;
        if (absStart < keepStartSec || absStart >= keepEndSec) continue;

        const clampedMidi = Math.round(n.pitchMidi);
        if (clampedMidi < MIDI_MIN || clampedMidi > MIDI_MAX) continue;
        if (n.durationSeconds < MIN_NOTE_DURATION) continue;

        const velocity = Math.min(1, Math.max(0, n.amplitude));
        if (velocity < MIN_NOTE_VELOCITY) continue;

        rawNotes.push({
          midi: clampedMidi,
          start: Number(Math.max(0, absStart).toFixed(3)),
          duration: Number(n.durationSeconds.toFixed(3)),
          velocity: Number(velocity.toFixed(3)),
        });
      }
    }

    await yieldToMainThread();
  }

  onProgress({
    stage: 'finalizing',
    percent: 97,
    message: 'Cleaning up detected notes...',
  });

  // Sort and deduplicate near-identical notes at chunk boundaries
  rawNotes.sort((a, b) => a.start - b.start || a.midi - b.midi);
  const filteredNotes: NoteEvent[] = [];
  for (const n of rawNotes) {
    let matched: NoteEvent | undefined;
    for (let j = filteredNotes.length - 1; j >= 0; j--) {
      const existing = filteredNotes[j];
      if (n.start - existing.start >= 0.06) break;
      if (existing.midi === n.midi) {
        matched = existing;
        break;
      }
    }
    if (!matched) {
      filteredNotes.push(n);
    } else if (n.duration > matched.duration) {
      matched.duration = n.duration;
      matched.velocity = Math.max(matched.velocity, n.velocity);
    }
  }

  if (filteredNotes.length === 0) {
    throw new Error(
      'No clear piano notes were detected in this file. Try a cleaner solo piano recording or a .mid file.'
    );
  }

  const maxNoteEnd = filteredNotes.reduce(
    (max, n) => Math.max(max, n.start + n.duration),
    0
  );

  onProgress({
    stage: 'finalizing',
    percent: 100,
    message: `Detected ${filteredNotes.length} notes.`,
  });

  return {
    id: `transcribed-${Date.now()}`,
    title: getTitleFromFileName(file.name),
    notes: filteredNotes,
    duration: Number(Math.max(decoded.duration, maxNoteEnd + 0.4).toFixed(2)),
  };
}
