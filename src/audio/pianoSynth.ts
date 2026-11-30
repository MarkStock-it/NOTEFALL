import * as Tone from 'tone';
import { midiToNoteName } from '../utils/music';

const ASSET_BASE = (import.meta.env.BASE_URL || '/').replace(/\/?$/, '/');
const SALAMANDER_BASE_URL = `${ASSET_BASE}audio/salamander/`;

const SALAMANDER_SAMPLE_URLS: Record<string, string> = {
  A0: 'A0.mp3',
  C1: 'C1.mp3',
  'D#1': 'Ds1.mp3',
  'F#1': 'Fs1.mp3',
  A1: 'A1.mp3',
  C2: 'C2.mp3',
  'D#2': 'Ds2.mp3',
  'F#2': 'Fs2.mp3',
  A2: 'A2.mp3',
  C3: 'C3.mp3',
  'D#3': 'Ds3.mp3',
  'F#3': 'Fs3.mp3',
  A3: 'A3.mp3',
  C4: 'C4.mp3',
  'D#4': 'Ds4.mp3',
  'F#4': 'Fs4.mp3',
  A4: 'A4.mp3',
  C5: 'C5.mp3',
  'D#5': 'Ds5.mp3',
  'F#5': 'Fs5.mp3',
  A5: 'A5.mp3',
  C6: 'C6.mp3',
  'D#6': 'Ds6.mp3',
  'F#6': 'Fs6.mp3',
  A6: 'A6.mp3',
  C7: 'C7.mp3',
  'D#7': 'Ds7.mp3',
  'F#7': 'Fs7.mp3',
  A7: 'A7.mp3',
  C8: 'C8.mp3',
};

type ActiveVoiceInfo = {
  count: number;
  backend: 'sampler' | 'fallback';
};

class PianoSynthEngine {
  private sampler: Tone.Sampler | null = null;
  private fallbackSynth: Tone.PolySynth | null = null;
  private filter: Tone.Filter | null = null;
  private reverb: Tone.Reverb | null = null;
  private limiter: Tone.Limiter | null = null;
  private gain: Tone.Gain | null = null;

  private activeNotes = new Map<number, ActiveVoiceInfo>();
  private initialized = false;
  private samplerLoaded = false;
  private samplerLoadPromise: Promise<void> | null = null;

  private ensureGraph(): void {
    if (this.initialized && this.sampler) return;

    this.limiter = new Tone.Limiter(-1.5).toDestination();
    this.gain = new Tone.Gain(0.95).connect(this.limiter);

    let destination: Tone.ToneAudioNode = this.gain;
    try {
      this.reverb = new Tone.Reverb({
        decay: 1.9,
        preDelay: 0.018,
        wet: 0.18,
      }).connect(this.gain);
      destination = this.reverb;
    } catch {
      this.reverb = null;
      destination = this.gain;
    }

    // Real Salamander Concert Grand Piano sampler (A0 - C8, minor third mapping)
    this.samplerLoadPromise = new Promise<void>((resolve) => {
      let settled = false;
      const finish = () => {
        if (!settled) {
          settled = true;
          resolve();
        }
      };

      // Never block playback indefinitely if a sample fetch is slow/offline
      const timeoutId = window.setTimeout(finish, 4000);

      this.sampler = new Tone.Sampler({
        urls: SALAMANDER_SAMPLE_URLS,
        baseUrl: SALAMANDER_BASE_URL,
        attack: 0,
        release: 0.72,
        volume: -1,
        onload: () => {
          window.clearTimeout(timeoutId);
          this.samplerLoaded = true;
          finish();
        },
        onerror: () => {
          window.clearTimeout(timeoutId);
          this.samplerLoaded = false;
          finish();
        },
      }).connect(destination);
    });

    // Immediate fallback synth only if a user triggers a key before samples finish decoding
    this.filter = new Tone.Filter({
      type: 'lowpass',
      frequency: 3600,
      rolloff: -12,
    }).connect(destination);

    this.fallbackSynth = new Tone.PolySynth({
      maxPolyphony: 96,
      voice: Tone.Synth,
      options: {
        oscillator: {
          type: 'custom',
          partials: [1, 0.45, 0.25, 0.12, 0.06, 0.03],
        },
        envelope: {
          attack: 0.005,
          decay: 1.4,
          sustain: 0.14,
          release: 0.45,
        },
      },
    }).connect(this.filter);

    this.initialized = true;
  }

  preload(): void {
    try {
      this.ensureGraph();
    } catch {
      // Ignore preload issues prior to user gesture
    }
  }

  async ensureStarted(waitForGrandSamples = false): Promise<void> {
    await Tone.start();
    this.ensureGraph();
    if (waitForGrandSamples && !this.samplerLoaded && this.samplerLoadPromise) {
      await this.samplerLoadPromise;
    }
  }

  private shapeVelocity(velocity: number): number {
    const clamped = Math.min(1, Math.max(0.08, velocity));
    return Number(Math.pow(clamped, 1.3).toFixed(3));
  }

  noteOn(midi: number, velocity = 0.8): void {
    try {
      this.ensureGraph();
      const noteName = midiToNoteName(midi);
      const now = Tone.now();
      const existing = this.activeNotes.get(midi);

      if (existing && existing.count > 0) {
        if (existing.backend === 'sampler') {
          this.sampler?.triggerRelease(noteName, now);
        } else {
          this.fallbackSynth?.triggerRelease(noteName, now);
        }
      }

      const useSampler = this.samplerLoaded && Boolean(this.sampler);
      const backend: 'sampler' | 'fallback' = useSampler ? 'sampler' : 'fallback';
      const nextCount = (existing?.count ?? 0) + 1;
      this.activeNotes.set(midi, { count: nextCount, backend });

      const shapedVelocity = this.shapeVelocity(velocity);
      const triggerTime = now + (existing ? 0.002 : 0);

      if (useSampler && this.sampler) {
        this.sampler.triggerAttack(noteName, triggerTime, shapedVelocity);
      } else {
        this.fallbackSynth?.triggerAttack(noteName, triggerTime, shapedVelocity * 0.75);
      }
    } catch {
      // Ignore transient scheduling errors
    }
  }

  noteOff(midi: number): void {
    try {
      const existing = this.activeNotes.get(midi);
      if (!existing) return;

      if (existing.count <= 1) {
        this.activeNotes.delete(midi);
        const noteName = midiToNoteName(midi);
        const now = Tone.now();
        if (existing.backend === 'sampler') {
          this.sampler?.triggerRelease(noteName, now);
        } else {
          this.fallbackSynth?.triggerRelease(noteName, now);
        }
      } else {
        this.activeNotes.set(midi, {
          count: existing.count - 1,
          backend: existing.backend,
        });
      }
    } catch {
      // Ignore release errors during teardown
    }
  }

  triggerShortNote(midi: number, durationSec: number, velocity = 0.8): void {
    try {
      this.ensureGraph();
      const noteName = midiToNoteName(midi);
      const shapedVelocity = this.shapeVelocity(velocity);
      const clampedDuration = Math.max(0.06, Math.min(0.45, durationSec));

      if (this.samplerLoaded && this.sampler) {
        this.sampler.triggerAttackRelease(noteName, clampedDuration, Tone.now(), shapedVelocity);
      } else {
        this.fallbackSynth?.triggerAttackRelease(
          noteName,
          clampedDuration,
          Tone.now(),
          shapedVelocity * 0.75
        );
      }
    } catch {
      // Ignore transient scheduling errors
    }
  }

  releaseAll(): void {
    try {
      this.activeNotes.clear();
      const now = Tone.now();
      this.sampler?.releaseAll(now);
      this.fallbackSynth?.releaseAll(now);
    } catch {
      // Ignore errors during teardown
    }
  }

  dispose(): void {
    try {
      this.releaseAll();
      this.sampler?.dispose();
      this.fallbackSynth?.dispose();
      this.filter?.dispose();
      this.reverb?.dispose();
      this.gain?.dispose();
      this.limiter?.dispose();
    } catch {
      // Ignore dispose errors
    } finally {
      this.sampler = null;
      this.fallbackSynth = null;
      this.filter = null;
      this.reverb = null;
      this.gain = null;
      this.limiter = null;
      this.initialized = false;
      this.samplerLoaded = false;
      this.samplerLoadPromise = null;
    }
  }
}

export const pianoSynth = new PianoSynthEngine();
