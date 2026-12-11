import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Mic, X } from 'lucide-react';
import { MicFrame, MicPitchDetector, IDLE_MIC_FRAME } from '../audio/micPitch';
import { TuningProfile, medianCents, saveTuningProfile } from '../audio/tuningProfile';
import { midiToNoteName } from '../utils/music';

interface PianoCalibrationProps {
  detector: MicPitchDetector;
  /** A reading from an earlier session, if there is one. */
  saved: TuningProfile | null;
  /** Open straight into measuring (used by the recalibrate control). */
  initialMeasuring?: boolean;
  onStart: (cents: number) => void;
  onSkip: () => void;
  onCancel: () => void;
}

const TARGETS = [
  { midi: 48, name: 'C3', hint: 'the C below middle C' },
  { midi: 60, name: 'C4', hint: 'middle C' },
  { midi: 72, name: 'C5', hint: 'the next C up' },
];

/** Frames of a steady, single note before the reading is accepted (~0.4 s). */
const STEADY_FRAMES = 14;
const MAX_SAMPLES_PER_NOTE = 30;
const MAX_SPREAD_CENTS = 34;
const MAX_OFFSET_CENTS = 45;

export const PianoCalibration: React.FC<PianoCalibrationProps> = ({
  detector,
  saved,
  initialMeasuring = false,
  onStart,
  onSkip,
  onCancel,
}) => {
  const [measuring, setMeasuring] = useState(initialMeasuring || !saved);
  const [step, setStep] = useState(0);
  const [readings, setReadings] = useState<{ midi: number; cents: number }[]>([]);
  const [frame, setFrame] = useState<MicFrame>(IDLE_MIC_FRAME);
  const samplesRef = useRef<number[]>([]);
  const finishedRef = useRef(false);

  const target = TARGETS[Math.min(step, TARGETS.length - 1)];
  const done = readings.length >= TARGETS.length;

  const finish = useCallback(
    (list: { midi: number; cents: number }[]) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      const cents = medianCents(list.map((reading) => reading.cents));
      saveTuningProfile({ cents, samples: list, at: Date.now() });
      onStart(cents);
    },
    [onStart]
  );

  // One loop owns the reading while the sheet is open.
  useEffect(() => {
    if (!measuring) return;
    let raf = 0;

    const tick = () => {
      const next = detector.poll();
      setFrame(next);

      const understood =
        next.notes.length === 1 &&
        next.notes[0] === target.midi &&
        Math.abs(next.cents) <= MAX_OFFSET_CENTS &&
        next.rms > 0.006;

      if (!understood) {
        samplesRef.current = [];
      } else {
        const samples = samplesRef.current;
        samples.push(next.cents);
        if (samples.length > MAX_SAMPLES_PER_NOTE) samples.shift();

        if (samples.length >= STEADY_FRAMES) {
          const min = Math.min(...samples);
          const max = Math.max(...samples);
          if (max - min <= MAX_SPREAD_CENTS) {
            const cents = medianCents(samples);
            samplesRef.current = [];
            setReadings((prev) => {
              const nextReadings = [...prev, { midi: target.midi, cents }];
              if (nextReadings.length >= TARGETS.length) {
                finish(nextReadings);
              } else {
                setStep(nextReadings.length);
              }
              return nextReadings;
            });
          } else {
            // Too wobbly to trust: keep only the most recent frames.
            samples.splice(0, Math.floor(samples.length / 2));
          }
        }
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [measuring, detector, target.midi, finish]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onCancel]);

  const useWhatIHave = useCallback(() => {
    if (!readings.length) return;
    finish(readings);
  }, [readings, finish]);

  const cents = Math.max(-50, Math.min(50, frame.cents));
  const level = Math.min(1, frame.rms * 7);
  const holding =
    frame.notes.length === 1 &&
    frame.notes[0] === target.midi &&
    samplesRef.current.length >= Math.ceil(STEADY_FRAMES / 2);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="nf-calibration-title"
    >
      <div className="nf-card nf-floating w-full max-w-md overflow-hidden">
        <header className="flex items-start justify-between gap-4 border-b border-[var(--nf-stage-line)] px-5 py-4">
          <div>
            <p className="nf-eyebrow">Mic calibration</p>
            <h2
              id="nf-calibration-title"
              className="mt-1.5 text-lg text-[var(--nf-ink)]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {measuring ? `Play ${target.name}` : 'Match your piano'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close calibration"
            className="-mr-1 -mt-1 inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--nf-ink-muted)] transition-colors hover:bg-[var(--nf-surface-2)] hover:text-[var(--nf-ink)]"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        {measuring ? (
          <div className="px-5 py-4">
            <p className="text-[12.5px] leading-relaxed text-[var(--nf-ink-muted)]">
              Hold one C at a time — {target.hint}. One note only, at a normal
              volume; the reading locks in once it stops wobbling.
            </p>

            <div className="mt-4 flex items-center gap-2" aria-label="Calibration progress">
              {TARGETS.map((item, index) => {
                const reading = readings.find((entry) => entry.midi === item.midi);
                const current = index === step && !reading;
                return (
                  <span
                    key={item.midi}
                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 font-mono text-[11px] tabular-nums ${
                      reading
                        ? 'border-[var(--nf-accent)]/50 bg-[var(--nf-accent-soft)] text-[var(--nf-accent)]'
                        : current
                          ? 'border-[var(--nf-line-strong)] text-[var(--nf-ink)]'
                          : 'border-[var(--nf-stage-line)] text-[var(--nf-ink-faint)]'
                    }`}
                  >
                    {reading ? <Check className="h-3 w-3" /> : null}
                    {item.name}
                    <span className="text-[var(--nf-ink-faint)]">
                      {reading ? `${reading.cents > 0 ? '+' : ''}${reading.cents}¢` : '·'}
                    </span>
                  </span>
                );
              })}
            </div>

            <div className="mt-5 flex items-end justify-between gap-6">
              <div>
                <p className="nf-label text-[9px]">Hearing</p>
                <p className="nf-num mt-1 font-mono text-2xl leading-none text-[var(--nf-ink)]">
                  {frame.notes.length
                    ? frame.notes.slice(0, 3).map(midiToNoteName).join(' ')
                    : '—'}
                </p>
              </div>

              <div className="text-right">
                <p className="nf-label text-[9px]">Offset</p>
                <p className="nf-num mt-1 font-mono text-2xl leading-none text-[var(--nf-accent)]">
                  {frame.midi !== null ? `${cents > 0 ? '+' : ''}${cents}¢` : '—'}
                </p>
              </div>
            </div>

            <div className="mt-3" aria-hidden="true">
              <div className="relative h-1.5 overflow-hidden rounded-full border border-[var(--nf-stage-line)] bg-[var(--nf-bg)]">
                <span className="absolute inset-y-0 left-1/2 w-px bg-[var(--nf-line-strong)]" />
                {frame.midi !== null && (
                  <span
                    className="absolute inset-y-0 w-1 -translate-x-1/2 rounded-full bg-[var(--nf-accent)] transition-[left] duration-100"
                    style={{ left: `${((cents + 50) / 100) * 100}%` }}
                  />
                )}
              </div>
              <div className="mt-2 h-1 overflow-hidden rounded-full border border-[var(--nf-stage-line)] bg-[var(--nf-bg)]">
                <span
                  className="block h-full rounded-full bg-[var(--nf-ink-faint)] transition-[width] duration-100"
                  style={{ width: `${level * 100}%` }}
                />
              </div>
            </div>

            <p className="mt-3 min-h-[1.25rem] text-[11px] leading-snug text-[var(--nf-ink-muted)]">
              {holding
                ? 'Hold it steady…'
                : frame.notes.length > 1
                  ? 'One note at a time, please.'
                  : `Waiting for ${target.name}.`}
            </p>
          </div>
        ) : (
          <div className="px-5 py-4">
            <p className="text-[12.5px] leading-relaxed text-[var(--nf-ink-muted)]">
              Scoring shifts to your piano&rsquo;s own pitch
              {saved ? (
                <>
                  : its last reading was{' '}
                  <span className="nf-num font-mono text-[var(--nf-ink)]">
                    {saved.cents > 0 ? '+' : ''}
                    {saved.cents}¢
                  </span>
                  {saved.samples.length ? ` across ${saved.samples.length} keys` : ''}.
                </>
              ) : (
                '.'
              )}{' '}
              Re-measure any time it drifts, or after moving the piano.
            </p>
          </div>
        )}

        <footer className="flex items-center gap-2 border-t border-[var(--nf-stage-line)] px-5 py-3">
          {measuring ? (
            <>
              <button
                type="button"
                onClick={useWhatIHave}
                disabled={!readings.length}
                className="nf-btn flex-1"
              >
                {readings.length ? 'Use what I have' : 'Waiting for a reading'}
              </button>
              <button type="button" onClick={onSkip} className="nf-btn-quiet">
                Skip
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onStart(saved?.cents ?? 0)}
                className="nf-btn flex-1"
              >
                <Mic className="h-3.5 w-3.5" />
                Start listening
              </button>
              <button
                type="button"
                onClick={() => {
                  setReadings([]);
                  setStep(0);
                  setMeasuring(true);
                }}
                className="nf-btn-quiet"
              >
                Recalibrate
              </button>
            </>
          )}
        </footer>

        {done && !finishedRef.current && (
          <p className="border-t border-[var(--nf-stage-line)] px-5 py-2 text-[11px] text-[var(--nf-ink-muted)]">
            All three Cs measured.
          </p>
        )}
      </div>
    </div>
  );
};
