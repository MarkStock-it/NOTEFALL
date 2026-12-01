/**
 * Scoring engine for "listen to your piano" practice.
 *
 * The song is folded into steps: one step per struck moment, with every note that
 * starts together kept as a group (a chord is one thing you did, not five). A mic
 * onset is credited to a step when its pitch is one of the step's notes and it
 * lands inside the step's timing window, so a stray note between steps is not
 * punished, and a chord registers on any one of its notes — which is all a phone
 * or laptop mic can honestly pick out of polyphony.
 */

import { NoteEvent } from '../types/note';

export type StepJudgement = 'pending' | 'hit' | 'miss';

export interface ScoreStep {
  time: number;
  midis: number[];
  judgement: StepJudgement;
}

/** Notes starting within this window count as the same struck moment. */
export const CHORD_WINDOW_SEC = 0.09;
export const EARLY_WINDOW_SEC = 0.3;
export const LATE_WINDOW_SEC = 0.42;

interface Detection {
  midi: number;
  at: number;
}

export interface Verdict {
  judgement: 'hit' | 'miss';
  midis: number[];
  time: number;
}

export function buildScoreSteps(notes: NoteEvent[]): ScoreStep[] {
  const ordered = [...notes].sort((a, b) => a.start - b.start);
  const steps: ScoreStep[] = [];

  for (const note of ordered) {
    const last = steps[steps.length - 1];
    if (last && Math.abs(note.start - last.time) <= CHORD_WINDOW_SEC) {
      if (!last.midis.includes(note.midi)) last.midis.push(note.midi);
    } else {
      steps.push({ time: note.start, midis: [note.midi], judgement: 'pending' });
    }
  }

  return steps;
}

export class PracticeScorer {
  private steps: ScoreStep[];
  private detections: Detection[] = [];
  private cursor = 0;

  hits = 0;
  misses = 0;
  streak = 0;
  bestStreak = 0;
  lastVerdict: Verdict | null = null;

  constructor(steps: ScoreStep[]) {
    this.steps = steps;
  }

  get total(): number {
    return this.steps.length;
  }

  get judged(): number {
    return this.hits + this.misses;
  }

  get accuracy(): number {
    return this.judged === 0 ? 0 : Math.round((this.hits / this.judged) * 100);
  }

  /**
   * Re-open everything from `fromTime` onward. Used for restarts, seeks and
   * A-B loop wraps: notes you have already been credited for become scoreable
   * again, and notes before that point keep their result.
   */
  alignTo(fromTime: number): void {
    const floor = fromTime - 0.02;

    for (const step of this.steps) {
      if (step.time < floor || step.judgement === 'pending') continue;
      if (step.judgement === 'hit') this.hits = Math.max(0, this.hits - 1);
      else this.misses = Math.max(0, this.misses - 1);
      step.judgement = 'pending';
    }

    let next = this.steps.findIndex((step) => step.judgement === 'pending' && step.time >= floor);
    if (next === -1) next = this.steps.length;
    this.cursor = next;

    this.detections = this.detections.filter((detection) => detection.at >= floor - 0.5);
    this.streak = 0;
    this.lastVerdict = null;
  }

  addDetection(midi: number, at: number): void {
    this.detections.push({ midi, at });
  }

  /** Resolve every step whose window has closed at playback time `now`. */
  tick(now: number): void {
    const cutoff = now - 2.5;
    let drop = 0;
    while (drop < this.detections.length && this.detections[drop].at < cutoff) drop++;
    if (drop > 0) this.detections.splice(0, drop);

    while (this.cursor < this.steps.length) {
      const step = this.steps[this.cursor];
      if (step.time + LATE_WINDOW_SEC > now) break;

      const played = this.detections.some(
        (detection) =>
          detection.at >= step.time - EARLY_WINDOW_SEC &&
          detection.at <= step.time + LATE_WINDOW_SEC &&
          step.midis.includes(detection.midi)
      );

      step.judgement = played ? 'hit' : 'miss';
      if (played) {
        this.hits += 1;
        this.streak += 1;
        this.bestStreak = Math.max(this.bestStreak, this.streak);
      } else {
        this.misses += 1;
        this.streak = 0;
      }
      this.lastVerdict = { judgement: step.judgement, midis: step.midis, time: step.time };
      this.cursor += 1;
    }
  }

  /** The next struck moment still to come, for the "Next" readout. */
  upcoming(now: number): ScoreStep | null {
    for (let i = this.cursor; i < this.steps.length; i++) {
      const step = this.steps[i];
      if (step.judgement !== 'pending') continue;
      if (step.time + LATE_WINDOW_SEC >= now - 0.1) return step;
    }
    return null;
  }
}
