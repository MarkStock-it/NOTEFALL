/**
 * Microphone pitch detection for live scoring.
 *
 * The mic is sampled through a Web Audio analyser, decimated to ~16 kHz and run
 * through YIN (cumulative mean normalized difference) so a single held piano
 * note resolves to a MIDI number and a cents offset. Nothing is recorded or
 * uploaded: the waveform never leaves this audio graph.
 */

export interface MicFrame {
  /** RMS level of the latest window, 0..1-ish. */
  rms: number;
  /** Fundamental in Hz, or null when nothing pitched is sounding. */
  frequency: number | null;
  /** Nearest MIDI note, or null. */
  midi: number | null;
  /** Deviation from the nearest note, -50..50. */
  cents: number;
  /** YIN clarity, 0..1. */
  clarity: number;
  /** MIDI number of a freshly struck note (one frame only), or null. */
  onset: number | null;
}

const MIN_FREQ = 65; // C2 — below this a phone mic hears mostly room rumble
const MAX_FREQ = 2200; // C#7
const SILENCE_RMS = 0.008;
const ABS_THRESHOLD = 0.16;
const MIN_CLARITY = 0.55;
const TARGET_RATE = 16000;
const POLL_INTERVAL_MS = 28;
const ONSET_STABLE_FRAMES = 2;
const SILENCE_FRAMES_TO_RESET = 3;

/**
 * What the mic is hearing right now, shared with the on-screen keyboard so a
 * key sinks when the physical piano plays it.
 */
export interface HeardNote {
  midi: number | null;
  cents: number;
  /** performance.now() of the frame this reading came from. */
  at: number;
}

export const NO_HEARD_NOTE: HeardNote = { midi: null, cents: 0, at: 0 };

export const IDLE_MIC_FRAME: MicFrame = {
  rms: 0,
  frequency: null,
  midi: null,
  cents: 0,
  clarity: 0,
  onset: null,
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

export class MicPitchDetector {
  private context: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private analyser: AnalyserNode | null = null;
  private timeBuffer = new Float32Array(4096);
  private workBuffer = new Float32Array(1365);
  private decimation = 3;
  private effectiveRate = TARGET_RATE;
  private candidate: number | null = null;
  private candidateFrames = 0;
  private silenceFrames = 0;
  private sounding: number | null = null;
  private lastFrame: MicFrame = IDLE_MIC_FRAME;
  private lastPollAt = 0;

  get active(): boolean {
    return this.analyser !== null;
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
    analyser.fftSize = 4096;
    analyser.smoothingTimeConstant = 0;

    source.connect(highpass);
    highpass.connect(analyser); // deliberately not routed to the speakers

    this.context = context;
    this.stream = stream;
    this.analyser = analyser;
    this.decimation = Math.max(1, Math.round(context.sampleRate / TARGET_RATE));
    this.effectiveRate = context.sampleRate / this.decimation;
    this.timeBuffer = new Float32Array(analyser.fftSize);
    this.workBuffer = new Float32Array(Math.floor(analyser.fftSize / this.decimation));
    this.candidate = null;
    this.candidateFrames = 0;
    this.silenceFrames = 0;
    this.sounding = null;
    this.lastFrame = IDLE_MIC_FRAME;
    this.lastPollAt = 0;
  }

  /** Read the latest window. Call from a requestAnimationFrame loop. */
  poll(): MicFrame {
    const analyser = this.analyser;
    if (!analyser) return IDLE_MIC_FRAME;

    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - this.lastPollAt < POLL_INTERVAL_MS) {
      return { ...this.lastFrame, onset: null };
    }
    this.lastPollAt = now;

    analyser.getFloatTimeDomainData(this.timeBuffer);
    const rms = rmsOf(this.timeBuffer);

    decimate(this.timeBuffer, this.workBuffer, this.decimation);
    const pitch =
      rms >= SILENCE_RMS ? detectPitch(this.workBuffer, this.effectiveRate) : null;

    let midi: number | null = null;
    let cents = 0;
    let frequency: number | null = null;
    let clarity = 0;

    if (pitch && pitch.clarity >= MIN_CLARITY) {
      frequency = pitch.frequency;
      clarity = pitch.clarity;
      const fractional = 69 + 12 * Math.log2(pitch.frequency / 440);
      midi = Math.round(fractional);
      cents = Math.round((fractional - midi) * 100);
    }

    let onset: number | null = null;

    if (midi === null) {
      this.silenceFrames += 1;
      this.candidate = null;
      this.candidateFrames = 0;
      if (this.silenceFrames >= SILENCE_FRAMES_TO_RESET) this.sounding = null;
    } else {
      this.silenceFrames = 0;
      if (this.candidate === midi) {
        this.candidateFrames += 1;
      } else {
        this.candidate = midi;
        this.candidateFrames = 1;
      }
      // A note counts as struck once it has been stable for a couple of frames.
      if (this.candidateFrames >= ONSET_STABLE_FRAMES && this.sounding !== midi) {
        onset = midi;
        this.sounding = midi;
      }
    }

    this.lastFrame = { rms, frequency, midi, cents, clarity, onset };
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
    this.candidate = null;
    this.candidateFrames = 0;
    this.silenceFrames = 0;
    this.sounding = null;
    this.lastFrame = IDLE_MIC_FRAME;
    this.lastPollAt = 0;
  }
}
