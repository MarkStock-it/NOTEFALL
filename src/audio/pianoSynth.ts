import * as Tone from 'tone';
import { midiToNoteName } from '../utils/music';

class PianoSynthEngine {
  private synth: Tone.PolySynth | null = null;
  private filter: Tone.Filter | null = null;
  private reverb: Tone.Reverb | null = null;
  private gain: Tone.Gain | null = null;
  private activeMidiCounts = new Map<number, number>();
  private initialized = false;

  private ensureGraph(): void {
    if (this.initialized && this.synth) return;

    this.gain = new Tone.Gain(0.75).toDestination();

    let destination: Tone.ToneAudioNode = this.gain;
    try {
      this.reverb = new Tone.Reverb({
        decay: 1.2,
        preDelay: 0.01,
        wet: 0.14,
      }).connect(this.gain);
      destination = this.reverb;
    } catch {
      this.reverb = null;
      destination = this.gain;
    }

    this.filter = new Tone.Filter({
      type: 'lowpass',
      frequency: 4200,
      rolloff: -12,
    }).connect(destination);

    // Warm acoustic-piano-like synthesis with high polyphony headroom (96 voices)
    this.synth = new Tone.PolySynth({
      maxPolyphony: 96,
      voice: Tone.Synth,
      options: {
        oscillator: {
          type: 'custom',
          partials: [1, 0.48, 0.28, 0.14, 0.08, 0.04],
        },
        envelope: {
          attack: 0.006,
          decay: 1.4,
          sustain: 0.16,
          release: 0.28,
        },
      },
    }).connect(this.filter);

    this.initialized = true;
  }

  async ensureStarted(): Promise<void> {
    await Tone.start();
    this.ensureGraph();
  }

  noteOn(midi: number, velocity = 0.8): void {
    try {
      this.ensureGraph();
      if (!this.synth) return;
      const noteName = midiToNoteName(midi);
      const now = Tone.now();
      const count = this.activeMidiCounts.get(midi) ?? 0;
      if (count > 0) {
        this.synth.triggerRelease(noteName, now);
      }
      this.activeMidiCounts.set(midi, count + 1);
      const clampedVelocity = Math.min(1, Math.max(0.1, velocity));
      this.synth.triggerAttack(noteName, now + (count > 0 ? 0.002 : 0), clampedVelocity);
    } catch {
      // Ignore transient scheduling errors
    }
  }

  noteOff(midi: number): void {
    try {
      if (!this.synth) return;
      const count = this.activeMidiCounts.get(midi) ?? 0;
      if (count <= 1) {
        this.activeMidiCounts.delete(midi);
        this.synth.triggerRelease(midiToNoteName(midi), Tone.now());
      } else {
        this.activeMidiCounts.set(midi, count - 1);
      }
    } catch {
      // Ignore release errors during teardown
    }
  }

  triggerShortNote(midi: number, durationSec: number, velocity = 0.8): void {
    try {
      this.ensureGraph();
      if (!this.synth) return;
      const noteName = midiToNoteName(midi);
      const clampedVelocity = Math.min(1, Math.max(0.1, velocity));
      this.synth.triggerAttackRelease(
        noteName,
        Math.max(0.05, Math.min(0.4, durationSec)),
        Tone.now(),
        clampedVelocity
      );
    } catch {
      // Ignore transient scheduling errors
    }
  }

  releaseAll(): void {
    try {
      this.activeMidiCounts.clear();
      this.synth?.releaseAll(Tone.now());
    } catch {
      // Ignore errors during teardown
    }
  }

  dispose(): void {
    try {
      this.releaseAll();
      this.synth?.dispose();
      this.filter?.dispose();
      this.reverb?.dispose();
      this.gain?.dispose();
    } catch {
      // Ignore dispose errors
    } finally {
      this.synth = null;
      this.filter = null;
      this.reverb = null;
      this.gain = null;
      this.initialized = false;
    }
  }
}

export const pianoSynth = new PianoSynthEngine();
