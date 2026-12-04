/**
 * Microphone pitch detection for live scoring.
 *
 * Two detectors share one analyser:
 *  - harmonic-sum spectrum analysis finds every note sounding at once, so a
 *    chord registers as a chord instead of collapsing to its loudest partial;
 *  - YIN autocorrelation on the strongest partial gives a precise cents reading
 *    and is what the piano calibration measures.
 *
 * The spectrum is also shifted by the tuning offset learned at calibration, so
 * a piano that sits a few cents flat of A440 still reports its own C3 as C3.
 * Nothing is recorded or uploaded: the waveform never leaves this audio graph.
 */

export interface MicFrame {
  /** RMS level of the latest window, 0..1-ish. */
  rms: number;
  /** Fundamental in Hz of the strongest partial, or null when nothing sounds. */
  frequency: number | null;
  /** Lowest sounding note this frame, or null. */
  midi: number | null;
  /** Deviation from `midi`, -50..50. */
  cents: number;
  /** YIN clarity, 0..1. */
  clarity: number;
  /** Lowest note struck this frame (one frame only), or null. */
  onset: number | null;
  /** Every note currently sounding, low to high. */
  notes: number[];
  /** Every note that started this frame. */
  onsets: number[];
}

const MIN_FREQ = 65; // C2 — below this a phone mic hears mostly room rumble
const MAX_FREQ = 2200; // C#7
const SILENCE_RMS = 0.008;
const ABS_THRESHOLD = 0.16;
const MIN_CLARITY = 0.55;
const TARGET_RATE = 16000;
const POLL_INTERVAL_MS = 28;
const SILENCE_FRAMES_TO_RESET = 3;

/** Frequency resolution for chord detection (~5.9 Hz at 48 kHz). */
const ANALYSER_FFT = 8192;
/** How much of the window YIN reads. Long enough for two cycles of C2. */
const YIN_WINDOW = 2048;

const NOTE_MIN = 36; // C2
const NOTE_MAX = 96; // C7
const PARTIAL_COUNT = 6;
const PARTIAL_WEIGHTS = [1, 0.82, 0.68, 0.56, 0.46, 0.38];
/** How far from the expected frequency a partial may sit and still count. */
const FUNDAMENTAL_CENTS = 45;
const PARTIAL_CENTS = 60;
/** Peaks quieter than this relative to the loudest bin are room noise. */
const PEAK_FLOOR_DB = 40;
/** A note's partials never stay this loud as the harmonic number climbs. */
const ENVELOPE_DECAY = 0.55;
/**
 * A note only counts as a second key when it carries this much more energy
 * than its own partial's place on the parent's spectral envelope. Two keys at
 * one pitch add up; a harmonic is exactly where the envelope says it is.
 */
const GHOST_EXCESS = 1.45;
const MAX_NOTES = 8;
/** Frames a note keeps sounding after detection loses it (~0.1 s). */
const NOTE_HOLD_FRAMES = 4;

/**
 * What the mic is hearing right now, shared with the on-screen keyboard so a
 * key sinks when the physical piano plays it.
 */
export interface HeardNote {
  midi: number | null;
  /** Every note heard in that frame. */
  notes: number[];
  cents: number;
  /** performance.now() of the frame this reading came from. */
  at: number;
}

export const NO_HEARD_NOTE: HeardNote = { midi: null, notes: [], cents: 0, at: 0 };

export const IDLE_MIC_FRAME: MicFrame = {
  rms: 0,
  frequency: null,
  midi: null,
  cents: 0,
  clarity: 0,
  onset: null,
  notes: [],
  onsets: [],
};

export function rmsOf(buffer: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < buffer.length; i++) {
    sum += buffer[i] * buffer[i];
  }
  return Math.sqrt(sum / Math.max(1, buffer.length));
}

/** Box-average decimation; a cheap anti-alias before pitch analysis. */
function decimate(source: Float32Array, target: Float32Array, factor: number): void {
  if (factor <= 1) {
    target.set(source.subarray(0, target.length));
    return;
  }
  for (let i = 0; i < target.length; i++) {
    let sum = 0;
    const base = i * factor;
    for (let j = 0; j < factor; j++) {
      sum += source[base + j] ?? 0;
    }
    target[i] = sum / factor;
  }
}

/**
 * YIN fundamental-frequency estimate. Pure function so it can be exercised
 * without audio hardware.
 */
export function detectPitch(
  buffer: Float32Array,
  sampleRate: number
): { frequency: number; clarity: number } | null {
  const size = buffer.length;
  if (size < 256) return null;

  // Remove DC offset, which otherwise biases every lag difference.
  let mean = 0;
  for (let i = 0; i < size; i++) mean += buffer[i];
  mean /= size;

  const minLag = Math.max(2, Math.floor(sampleRate / MAX_FREQ));
  const maxLag = Math.min(Math.floor(sampleRate / MIN_FREQ), Math.floor(size / 2));
  if (maxLag <= minLag + 2) return null;

  const diff = new Float32Array(maxLag + 1);
  for (let lag = minLag; lag <= maxLag; lag++) {
    let sum = 0;
    const limit = size - lag;
    for (let i = 0; i < limit; i++) {
      const d = (buffer[i] - mean) - (buffer[i + lag] - mean);
      sum += d * d;
    }
    diff[lag] = sum;
  }

  // Cumulative mean normalized difference.
  const cmnd = new Float32Array(maxLag + 1);
  cmnd[0] = 1;
  let running = 0;
  for (let lag = 1; lag <= maxLag; lag++) {
    running += diff[lag];
    cmnd[lag] = running === 0 ? 1 : (diff[lag] * lag) / running;
  }

  let tau = -1;
  for (let lag = minLag; lag <= maxLag; lag++) {
    if (cmnd[lag] < ABS_THRESHOLD) {
      tau = lag;
      break;
    }
  }

  if (tau === -1) {
    let best = 0.4;
    let bestLag = -1;
    for (let lag = minLag; lag <= maxLag; lag++) {
      if (cmnd[lag] < best) {
        best = cmnd[lag];
        bestLag = lag;
      }
    }
    if (bestLag === -1) return null;
    tau = bestLag;
  } else {
    while (tau + 1 <= maxLag && cmnd[tau + 1] < cmnd[tau]) tau++;
  }

  const y0 = cmnd[tau - 1] ?? cmnd[tau];
  const y1 = cmnd[tau];
  const y2 = cmnd[tau + 1] ?? cmnd[tau];
  const denom = 2 * (2 * y1 - y2 - y0);
  const rawShift = denom === 0 ? 0 : (y2 - y0) / denom;
  const shift = Number.isFinite(rawShift) ? Math.max(-0.5, Math.min(0.5, rawShift)) : 0;
  const betterTau = tau + shift;
  if (betterTau <= 0) return null;

  const frequency = sampleRate / betterTau;
  if (frequency < MIN_FREQ || frequency > MAX_FREQ) return null;

  return { frequency, clarity: Math.max(0, Math.min(1, 1 - y1)) };
}

interface SpectralPeak {
  frequency: number;
  /** Linear amplitude, 0..1-ish. */
  amplitude: number;
}

/** Local maxima of the spectrum, with sub-bin frequency from parabolic interpolation. */
function findPeaks(
  spectrumDb: Float32Array,
  binHz: number,
  floorDb: number
): SpectralPeak[] {
  const peaks: SpectralPeak[] = [];
  for (let bin = 2; bin < spectrumDb.length - 1; bin++) {
    const level = spectrumDb[bin];
    if (level <= floorDb) continue;
    if (level <= spectrumDb[bin - 1] || level < spectrumDb[bin + 1]) continue;

    const left = spectrumDb[bin - 1];
    const right = spectrumDb[bin + 1];
    const curvature = left - 2 * level + right;
    const raw = curvature === 0 ? 0 : (0.5 * (left - right)) / curvature;
    const offset = Number.isFinite(raw) ? Math.max(-0.5, Math.min(0.5, raw)) : 0;
    peaks.push({
      frequency: (bin + offset) * binHz,
      amplitude: Math.pow(10, level / 20),
    });
  }
  return peaks;
}

/**
 * Where a note's partial should sit on its own spectral envelope.
 *
 * Piano and synth tones both fall away as the harmonic number rises, so the
 * amplitude of partial `harmonic` can be predicted from the partials around it.
 * The measured partial is excluded: it is the same peak the candidate note is
 * being judged on, and including it would make every real note look like a ghost.
 */
function partialEnvelope(
  partials: (number | null)[],
  harmonic: number
): number | null {
  const fundamental = partials[0];
  if (!fundamental || fundamental <= 0) return null;

  // Slope from the fundamental only. The partials just above it are the ones
  // other held notes are most likely to have pumped up, so they are a poor
  // ruler — the fundamental is the one partial every note owns outright. For
  // the octave there is nothing below to measure against, so the nearest
  // partial above stands in.
  let slope: number | null = null;
  if (harmonic === 2) {
    for (let h = 3; h <= partials.length; h++) {
      const amplitude = partials[h - 1];
      if (amplitude && amplitude > 0) {
        slope = Math.log(amplitude / fundamental) / Math.log(h);
        break;
      }
    }
  } else {
    for (let h = 2; h < harmonic; h++) {
      const amplitude = partials[h - 1];
      if (amplitude && amplitude > 0) {
        slope = Math.log(amplitude / fundamental) / Math.log(h);
        break;
      }
    }
  }
  if (slope === null) {
    return fundamental * Math.pow(ENVELOPE_DECAY, harmonic - 1);
  }

  const clamped = Math.min(-0.2, Math.max(-3.6, slope));
  return fundamental * Math.pow(harmonic, clamped);
}

/** The peak nearest `frequency`, as long as it sits within `cents` of it. */
function closestPeak(
  peaks: SpectralPeak[],
  frequency: number,
  cents: number
): SpectralPeak | null {
  let best: SpectralPeak | null = null;
  let bestDistance = cents;
  for (const peak of peaks) {
    const distance = Math.abs(1200 * Math.log2(peak.frequency / frequency));
    if (distance <= bestDistance) {
      best = peak;
      bestDistance = distance;
    }
  }
  return best;
}

/**
 * Every note sounding in one FFT frame.
 *
 * Each note is scored by how many of its first six partials have a spectral
 * peak within a few tens of cents of where that partial should be. Notes whose
 * partials are already explained by a louder note below them — the octave and
 * twelfth that any single note sounds — are dropped as ghosts. That is what
 * lets a chord report every key that is actually down. Pure function of a dB
 * spectrum so it can be exercised without a microphone.
 */
export function detectNotes(
  spectrumDb: Float32Array,
  sampleRate: number,
  fftSize: number,
  tuningCents = 0
): number[] {
  const binHz = sampleRate / fftSize;
  if (!spectrumDb.length || !Number.isFinite(binHz) || binHz <= 0) return [];

  let loudest = -Infinity;
  for (let bin = 1; bin < spectrumDb.length; bin++) {
    if (spectrumDb[bin] > loudest) loudest = spectrumDb[bin];
  }
  if (!Number.isFinite(loudest) || loudest < -92) return [];

  const peaks = findPeaks(spectrumDb, binHz, loudest - PEAK_FLOOR_DB);
  if (!peaks.length) return [];

  const tuning = Math.pow(2, tuningCents / 1200);
  const nyquist = binHz * spectrumDb.length;
  const candidates: {
    midi: number;
    frequency: number;
    amplitude: number;
    /** Amplitude of partial h, or null where no peak supports it. */
    partials: (number | null)[];
    score: number;
  }[] = [];

  for (let midi = NOTE_MIN; midi <= NOTE_MAX; midi++) {
    const f0 = 440 * Math.pow(2, (midi - 69) / 12) * tuning;
    if (f0 > MAX_FREQ) break;
    const fundamental = closestPeak(peaks, f0, FUNDAMENTAL_CENTS);
    if (!fundamental) continue;

    const partials: (number | null)[] = new Array(PARTIAL_COUNT).fill(null);
    let score = 0;
    let matched = 0;
    for (let h = 1; h <= PARTIAL_COUNT; h++) {
      const partial = f0 * h;
      if (partial >= nyquist) break;
      const peak = closestPeak(peaks, partial, h === 1 ? FUNDAMENTAL_CENTS : PARTIAL_CENTS);
      if (!peak) continue;
      partials[h - 1] = peak.amplitude;
      score += peak.amplitude * PARTIAL_WEIGHTS[h - 1];
      matched += 1;
    }
    // One peak is a blip; a struck note shows at least its first two partials.
    if (matched < 2) continue;
    candidates.push({ midi, frequency: f0, amplitude: fundamental.amplitude, partials, score });
  }

  candidates.sort((a, b) => b.score - a.score);

  const accepted: typeof candidates = [];
  for (const candidate of candidates) {
    if (accepted.length >= MAX_NOTES) break;
    // Every note already puts energy on its own octave, twelfth and so on. Add
    // up what all the lower notes explain at this pitch — two notes' harmonics
    // can land on the same peak — and only energy above that is a second key.
    let explained = 0;
    for (const parent of accepted) {
      if (parent.frequency >= candidate.frequency) continue;
      const ratio = candidate.frequency / parent.frequency;
      const harmonic = Math.round(ratio);
      if (harmonic < 2 || harmonic > 8) continue;
      if (Math.abs(1200 * Math.log2(ratio / harmonic)) > 40) continue;
      const envelope = partialEnvelope(parent.partials, harmonic);
      explained += envelope ?? parent.amplitude * Math.pow(ENVELOPE_DECAY, harmonic - 1);
    }
    const explainedByLower = explained > 0 && candidate.amplitude < explained * GHOST_EXCESS;
    if (explainedByLower) continue;
    accepted.push(candidate);
  }

  return accepted.map((note) => note.midi).sort((a, b) => a - b);
}

export class MicPitchDetector {
  private context: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private analyser: AnalyserNode | null = null;
  private timeBuffer = new Float32Array(ANALYSER_FFT);
  private spectrum = new Float32Array(ANALYSER_FFT / 2);
  private workBuffer = new Float32Array(Math.floor(YIN_WINDOW / 3));
  private decimation = 3;
  private effectiveRate = TARGET_RATE;
  private tuningCents = 0;
  /** midi -> frames left before it stops sounding, so decays do not flicker. */
  private sounding = new Map<number, number>();
  private reported = new Set<number>();
  private silenceFrames = 0;
  private lastFrame: MicFrame = IDLE_MIC_FRAME;
  private lastPollAt = 0;

  get active(): boolean {
    return this.analyser !== null;
  }

  /** Cents the piano sits away from equal temperament. */
  get tuning(): number {
    return this.tuningCents;
  }

  setTuningCents(cents: number): void {
    this.tuningCents = Number.isFinite(cents) ? Math.max(-60, Math.min(60, cents)) : 0;
  }

  async start(): Promise<void> {
    if (this.active) return;
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      throw new Error('This browser cannot reach a microphone.');
    }

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      },
    });

    const Ctor =
      typeof window !== 'undefined'
        ? window.AudioContext ??
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
        : undefined;

    if (!Ctor) {
      stream.getTracks().forEach((track) => track.stop());
      throw new Error('Web Audio is not available in this browser.');
    }

    const context = new Ctor();
    try {
      await context.resume();
    } catch {
      // Some browsers resume on the next gesture; analysis still works once live.
    }

    const source = context.createMediaStreamSource(stream);
    const highpass = context.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.value = 55;
    highpass.Q.value = 0.7;

    const analyser = context.createAnalyser();
    analyser.fftSize = ANALYSER_FFT;
    analyser.smoothingTimeConstant = 0;

    source.connect(highpass);
    highpass.connect(analyser); // deliberately not routed to the speakers

    this.context = context;
    this.stream = stream;
    this.analyser = analyser;
    this.decimation = Math.max(1, Math.round(context.sampleRate / TARGET_RATE));
    this.effectiveRate = context.sampleRate / this.decimation;
    this.timeBuffer = new Float32Array(analyser.fftSize);
    this.spectrum = new Float32Array(analyser.frequencyBinCount);
    this.workBuffer = new Float32Array(Math.floor(YIN_WINDOW / this.decimation));
    this.sounding.clear();
    this.reported.clear();
    this.silenceFrames = 0;
    this.lastFrame = IDLE_MIC_FRAME;
    this.lastPollAt = 0;
  }

  /** Read the latest window. Call from a requestAnimationFrame loop. */
  poll(): MicFrame {
    const analyser = this.analyser;
    if (!analyser) return IDLE_MIC_FRAME;

    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - this.lastPollAt < POLL_INTERVAL_MS) {
      return { ...this.lastFrame, onset: null, onsets: [] };
    }
    this.lastPollAt = now;

    analyser.getFloatTimeDomainData(this.timeBuffer);
    const rms = rmsOf(this.timeBuffer);

    if (rms < SILENCE_RMS) {
      this.silenceFrames += 1;
      if (this.silenceFrames >= SILENCE_FRAMES_TO_RESET) {
        this.sounding.clear();
        this.reported.clear();
        this.lastFrame = { ...IDLE_MIC_FRAME, rms };
        return this.lastFrame;
      }
    } else {
      this.silenceFrames = 0;
    }

    analyser.getFloatFrequencyData(this.spectrum);
    const detected =
      rms >= SILENCE_RMS
        ? detectNotes(
            this.spectrum,
            analyser.context.sampleRate,
            analyser.fftSize,
            this.tuningCents
          )
        : [];

    // Hold notes briefly across frames: a piano note decays unevenly and would
    // otherwise drop out of a sustained chord.
    for (const [note, frames] of this.sounding) {
      if (detected.includes(note)) this.sounding.set(note, NOTE_HOLD_FRAMES);
      else if (frames <= 1) this.sounding.delete(note);
      else this.sounding.set(note, frames - 1);
    }
    for (const note of detected) {
      if (!this.sounding.has(note)) this.sounding.set(note, NOTE_HOLD_FRAMES);
    }

    const notes = [...this.sounding.keys()].sort((a, b) => a - b);
    const onsets = detected.filter((note) => !this.reported.has(note)).sort((a, b) => a - b);

    let midi: number | null = notes.length ? notes[0] : null;
    let cents = 0;
    let frequency: number | null = null;
    let clarity = 0;

    if (notes.length && rms >= SILENCE_RMS) {
      const tail = this.timeBuffer.subarray(this.timeBuffer.length - YIN_WINDOW);
      decimate(tail, this.workBuffer, this.decimation);
      const pitch = detectPitch(this.workBuffer, this.effectiveRate);

      if (pitch && pitch.clarity >= MIN_CLARITY) {
        frequency = pitch.frequency;
        clarity = pitch.clarity;
        const fractional =
          69 + 12 * Math.log2(pitch.frequency / 440) - this.tuningCents / 100;
        // Credit the cents reading only to a note the spectrum actually found.
        const nearest = notes.reduce((best, note) =>
          Math.abs(note - fractional) < Math.abs(best - fractional) ? note : best
        );
        if (Math.abs(nearest - fractional) <= 0.6) {
          midi = nearest;
          cents = Math.round((fractional - nearest) * 100);
        }
      }
    }

    this.reported = new Set(notes);
    this.lastFrame = {
      rms,
      frequency,
      midi,
      cents,
      clarity,
      onset: onsets.length ? onsets[0] : null,
      notes,
      onsets,
    };
    return this.lastFrame;
  }

  stop(): void {
    this.stream?.getTracks().forEach((track) => track.stop());
    if (this.context && this.context.state !== 'closed') {
      void this.context.close().catch(() => undefined);
    }
    this.context = null;
    this.stream = null;
    this.analyser = null;
    this.tuningCents = 0;
    this.sounding.clear();
    this.reported.clear();
    this.silenceFrames = 0;
    this.lastFrame = IDLE_MIC_FRAME;
    this.lastPollAt = 0;
  }
}
