/**
 * The piano's measured tuning, learned by playing a few Cs into the mic.
 *
 * Acoustic pianos are not at A440: a well-tuned grand is stretched, and an old
 * upright can sit a few cents flat across the whole keyboard. Scoring every
 * note against equal temperament would then call correct playing wrong, so the
 * calibration stores the offset and the detector shifts its note grid by it.
 */

export interface TuningSample {
  midi: number;
  /** Measured deviation from equal temperament, in cents. */
  cents: number;
}

export interface TuningProfile {
  /** Median deviation across the measured keys. */
  cents: number;
  samples: TuningSample[];
  /** When it was measured (ms since epoch). */
  at: number;
}

const STORAGE_KEY = 'notefall_piano_tuning_v1';
const MAX_CENTS = 60;

export function medianCents(values: number[]): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  const median =
    sorted.length % 2 === 0 ? (sorted[middle - 1] + sorted[middle]) / 2 : sorted[middle];
  return Math.round(median);
}

export function loadTuningProfile(): TuningProfile | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<TuningProfile>;
    if (typeof parsed.cents !== 'number' || !Number.isFinite(parsed.cents)) return null;
    if (Math.abs(parsed.cents) > MAX_CENTS) return null;

    const samples: TuningSample[] = Array.isArray(parsed.samples)
      ? parsed.samples.filter(
          (sample): sample is TuningSample =>
            !!sample &&
            typeof sample.midi === 'number' &&
            typeof sample.cents === 'number' &&
            Number.isFinite(sample.cents)
        )
      : [];

    return {
      cents: Math.round(parsed.cents),
      samples,
      at: typeof parsed.at === 'number' ? parsed.at : 0,
    };
  } catch {
    return null;
  }
}

export function saveTuningProfile(profile: TuningProfile): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Private mode or a full quota: the take still works, it just re-asks later.
  }
}

export function clearTuningProfile(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing to do.
  }
}
