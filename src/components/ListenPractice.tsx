import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Mic, MicOff, RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import { SongData } from '../types/note';
import { midiToNoteName } from '../utils/music';
import {
  HeardNote,
  IDLE_MIC_FRAME,
  MicPitchDetector,
  MicFrame,
  NO_HEARD_NOTE,
} from '../audio/micPitch';
import { buildScoreSteps, PracticeScorer, Verdict } from '../audio/practiceScore';
import { loadTuningProfile, TuningProfile } from '../audio/tuningProfile';
import { PianoCalibration } from './PianoCalibration';
import { PlaybackClockState } from './PianoVisualizer';

interface ListenPracticeProps {
  song: SongData;
  clockRef: React.MutableRefObject<PlaybackClockState>;
  /** Shared with the stage so the on-screen key sinks while you play. */
  heardRef?: React.MutableRefObject<HeardNote>;
}

type Status = 'off' | 'starting' | 'calibrating' | 'live';

interface ScoreReadout {
  hits: number;
  judged: number;
  total: number;
  accuracy: number;
  streak: number;
  best: number;
}

const EMPTY_SCORE: ScoreReadout = {
  hits: 0,
  judged: 0,
  total: 0,
  accuracy: 0,
  streak: 0,
  best: 0,
};

function formatHeardNotes(notes: number[]): string {
  if (!notes.length) return '—';
  const shown = notes.slice(0, 3).map(midiToNoteName).join(' ');
  return notes.length > 3 ? `${shown} +${notes.length - 3}` : shown;
}

function readScore(scorer: PracticeScorer): ScoreReadout {
  return {
    hits: scorer.hits,
    judged: scorer.judged,
    total: scorer.total,
    accuracy: scorer.accuracy,
    streak: scorer.streak,
    best: scorer.bestStreak,
  };
}

function micErrorMessage(error: unknown): string {
  if (typeof error === 'object' && error !== null) {
    const name = (error as { name?: string }).name;
    if (name === 'NotAllowedError' || name === 'SecurityError') {
      return 'Microphone access is blocked. Allow it for this site, then try again.';
    }
    if (name === 'NotFoundError' || name === 'OverconstrainedError') {
      return 'No microphone found. Plug one in or pick a different input device.';
    }
    if (name === 'NotReadableError') {
      return 'Another app is holding the microphone. Close it and try again.';
    }
  }
  return error instanceof Error ? error.message : 'Could not open the microphone.';
}

const Metric: React.FC<{ label: string; value: string; accent?: boolean }> = ({
  label,
  value,
  accent,
}) => (
  <div className="flex items-baseline gap-1.5">
    <span className="nf-label text-[9px] leading-none">{label}</span>
    <span
      className={`nf-num font-mono text-[11px] leading-none tabular-nums ${
        accent ? 'text-[var(--nf-accent)]' : 'text-[var(--nf-ink)]'
      }`}
    >
      {value}
    </span>
  </div>
);

export const ListenPractice: React.FC<ListenPracticeProps> = ({ song, clockRef, heardRef }) => {
  const steps = useMemo(() => buildScoreSteps(song.notes), [song.notes]);
  const scorer = useMemo(() => new PracticeScorer(steps), [steps]);

  const detectorRef = useRef<MicPitchDetector | null>(null);
  const lastVerdictRef = useRef<Verdict | null>(null);
  const verdictKeyRef = useRef(0);

  const [status, setStatus] = useState<Status>('off');
  const [savedTuning, setSavedTuning] = useState<TuningProfile | null>(() => loadTuningProfile());
  const [tuningCents, setTuningCents] = useState(savedTuning?.cents ?? 0);
  const [calibrationMode, setCalibrationMode] = useState<'check' | 'measure'>('check');
  const [error, setError] = useState<string | null>(null);
  const [frame, setFrame] = useState<MicFrame>(IDLE_MIC_FRAME);
  const [score, setScore] = useState<ScoreReadout>(EMPTY_SCORE);
  const [verdict, setVerdict] = useState<{ key: number; verdict: Verdict } | null>(null);
  const [nextMidis, setNextMidis] = useState<number[] | null>(null);

  // A different song (or a rebuild of its notes) starts a fresh take.
  useEffect(() => {
    scorer.alignTo(clockRef.current.currentTime);
    setScore(readScore(scorer));
    setVerdict(null);
    setNextMidis(null);
    lastVerdictRef.current = null;
  }, [scorer, clockRef]);

  useEffect(() => {
    return () => {
      detectorRef.current?.stop();
      detectorRef.current = null;
      if (heardRef) heardRef.current = NO_HEARD_NOTE;
    };
  }, [heardRef]);

  const stopMic = useCallback(() => {
    detectorRef.current?.stop();
    detectorRef.current = null;
    setStatus('off');
    setFrame(IDLE_MIC_FRAME);
    if (heardRef) heardRef.current = NO_HEARD_NOTE;
  }, [heardRef]);

  const handleToggle = useCallback(async () => {
    if (status !== 'off') {
      stopMic();
      return;
    }

    setError(null);
    setStatus('starting');
    const detector = new MicPitchDetector();
    try {
      await detector.start();
      detectorRef.current = detector;
      if (heardRef) heardRef.current = NO_HEARD_NOTE;
      const saved = loadTuningProfile();
      setSavedTuning(saved);
      detector.setTuningCents(saved?.cents ?? 0);
      setCalibrationMode('check');
      // Every take opens on the tuning check: one tap accepts a stored reading,
      // three Cs measure a piano the app has never heard.
      setStatus('calibrating');
    } catch (err) {
      detector.stop();
      detectorRef.current = null;
      setStatus('off');
      if (heardRef) heardRef.current = NO_HEARD_NOTE;
      setError(micErrorMessage(err));
    }
  }, [status, heardRef, stopMic]);

  const handleStartListening = useCallback((cents: number) => {
    const detector = detectorRef.current;
    if (!detector) return;
    detector.setTuningCents(cents);
    setTuningCents(cents);
    setSavedTuning(loadTuningProfile());
    setStatus('live');
  }, []);

  const handleCalibrationSkip = useCallback(() => {
    handleStartListening(0);
  }, [handleStartListening]);

  const handleRecalibrate = useCallback(() => {
    setCalibrationMode('measure');
    setStatus('calibrating');
  }, []);

  const handleReset = useCallback(() => {
    scorer.alignTo(clockRef.current.currentTime);
    setScore(readScore(scorer));
    setVerdict(null);
    lastVerdictRef.current = null;
  }, [scorer, clockRef]);

  // One loop owns the mic poll, the scoring tick and the readouts.
  useEffect(() => {
    if (status !== 'live') return;
    const detector = detectorRef.current;
    if (!detector) return;

    let raf = 0;
    let lastUiAt = 0;
    let lastSeekGen = clockRef.current.seekGeneration;
    let lastTime = clockRef.current.currentTime;

    const loop = () => {
      const clock = clockRef.current;
      const now = clock.currentTime;
      const wrapped = now < lastTime - 0.25;

      if (clock.seekGeneration !== lastSeekGen || wrapped) {
        lastSeekGen = clock.seekGeneration;
        scorer.alignTo(now);
        lastVerdictRef.current = null;
      }
      lastTime = now;

      const micFrame = detector.poll();

      // Publish the heard note so the stage keyboard presses in time with you.
      if (heardRef) {
        heardRef.current = {
          midi: micFrame.midi,
          notes: micFrame.notes,
          cents: micFrame.cents,
          at: performance.now(),
        };
      }

      if (clock.isPlaying) {
        // Every note that started this frame, so a chord is scored as a chord.
        for (const onset of micFrame.onsets) scorer.addDetection(onset, now);
        scorer.tick(now);
        if (now >= song.duration - 0.2) scorer.tick(song.duration + 1);
      }

      if (performance.now() - lastUiAt > 90) {
        lastUiAt = performance.now();
        setFrame(micFrame);
        setScore(readScore(scorer));
        const nextStep = scorer.upcoming(now);
        setNextMidis(nextStep ? nextStep.midis : null);
        if (scorer.lastVerdict && scorer.lastVerdict !== lastVerdictRef.current) {
          lastVerdictRef.current = scorer.lastVerdict;
          verdictKeyRef.current += 1;
          setVerdict({ key: verdictKeyRef.current, verdict: scorer.lastVerdict });
        }
      }

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [status, scorer, clockRef, song.duration, heardRef]);

  const listening = status === 'live';
  const cents = Math.max(-50, Math.min(50, frame.cents));
  const level = Math.min(1, frame.rms * 7);
  const verdictTone =
    verdict?.verdict.judgement === 'hit' ? 'text-[var(--nf-accent)]' : 'text-red-300';

  return (
    <>
      {status === 'calibrating' && detectorRef.current && (
        <PianoCalibration
          detector={detectorRef.current}
          saved={savedTuning}
          initialMeasuring={calibrationMode === 'measure'}
          onStart={handleStartListening}
          onSkip={handleCalibrationSkip}
          onCancel={stopMic}
        />
      )}

      <section
        aria-label="Live scoring from your microphone"
      className={`pointer-events-auto w-fit max-w-full overflow-hidden rounded-xl border bg-[var(--nf-surface)] transition-colors ${
        listening ? 'border-[var(--nf-accent)]/40' : 'border-[var(--nf-stage-line)]'
      }`}
    >
      {/* What the mic is doing, what it hears, what comes next */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-2.5 py-2">
        <button
          type="button"
          onClick={() => void handleToggle()}
          aria-pressed={listening}
          title="Scores what you play — headphones recommended"
          className={`inline-flex h-7 items-center gap-1.5 rounded-md border px-2 text-[11px] font-semibold whitespace-nowrap transition-colors ${
            listening
              ? 'border-[var(--nf-accent)]/60 bg-[var(--nf-accent-soft)] text-[var(--nf-accent)]'
              : 'border-[var(--nf-stage-line)] text-[var(--nf-ink)] hover:bg-[var(--nf-surface-2)]'
          }`}
        >
          {listening ? <Mic className="h-3 w-3" /> : <MicOff className="h-3 w-3" />}
          <span>
            {status === 'live'
              ? 'Listening'
              : status === 'starting'
                ? 'Allow mic…'
                : status === 'calibrating'
                  ? 'Calibrating'
                  : 'Listen & score'}
          </span>
          {listening && (
            <span
              className="nf-listen-dot h-1.5 w-1.5 rounded-full bg-[var(--nf-accent)]"
              aria-hidden="true"
            />
          )}
        </button>

        <div className="flex items-center gap-2">
          <span className="nf-label text-[9px] leading-none">Hearing</span>
          <span
            className={`nf-num whitespace-nowrap font-mono text-sm leading-none ${
              frame.notes.length ? 'text-[var(--nf-ink)]' : 'text-[var(--nf-ink-faint)]'
            }`}
          >
            {formatHeardNotes(frame.notes)}
          </span>
          <div className="flex flex-col gap-1" aria-hidden="true">
            <div className="relative h-1 w-14 overflow-hidden rounded-full border border-[var(--nf-stage-line)] bg-[var(--nf-bg)]">
              <span className="absolute bottom-0 left-1/2 top-0 w-px bg-[var(--nf-line-strong)]" />
              {frame.midi !== null && (
                <span
                  className="absolute bottom-0 top-0 w-1 -translate-x-1/2 rounded-full bg-[var(--nf-accent)] transition-[left] duration-100"
                  style={{ left: `${((cents + 50) / 100) * 100}%` }}
                />
              )}
            </div>
            <div className="h-1 w-14 overflow-hidden rounded-full border border-[var(--nf-stage-line)] bg-[var(--nf-bg)]">
              <span
                className="block h-full rounded-full bg-[var(--nf-ink-faint)] transition-[width] duration-100"
                style={{ width: `${level * 100}%` }}
              />
            </div>
          </div>
          <span className="nf-num w-8 font-mono text-[10px] tabular-nums text-[var(--nf-ink-faint)]">
            {frame.midi !== null ? `${cents > 0 ? '+' : ''}${cents}¢` : ''}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="nf-label text-[9px] leading-none">Next</span>
          <span className="nf-num font-mono text-[11px] text-[var(--nf-ink-muted)]">
            {nextMidis ? nextMidis.map(midiToNoteName).join(' · ') : '—'}
          </span>
        </div>

        {verdict && (
          <span
            key={verdict.key}
            role="status"
            className={`nf-verdict nf-num ml-auto inline-flex items-center gap-1 font-mono text-[10px] font-semibold ${verdictTone}`}
          >
            {verdict.verdict.judgement === 'hit' ? (
              <Check className="h-3 w-3" />
            ) : (
              <X className="h-3 w-3" />
            )}
            <span>{verdict.verdict.midis.map(midiToNoteName).join(' ')}</span>
          </span>
        )}
      </div>

      {/* Score, on its own line so nothing is squeezed */}
      <div className="flex items-center gap-4 border-t border-[var(--nf-stage-line)] px-2.5 py-1.5">
        <Metric label="Hit" value={`${score.hits}/${score.judged}`} />
        <Metric label="Acc" value={`${score.accuracy}%`} accent={score.judged > 0} />
        <Metric label="Streak" value={`${score.streak}`} />

        <button
          type="button"
          onClick={handleRecalibrate}
          disabled={!listening}
          title="Re-measure your piano's tuning"
          className="ml-auto inline-flex h-6 items-center gap-1 rounded-md border border-[var(--nf-stage-line)] px-1.5 text-[var(--nf-ink-muted)] transition-colors hover:bg-[var(--nf-surface-2)] hover:text-[var(--nf-ink)] disabled:opacity-40"
        >
          <SlidersHorizontal className="h-3 w-3" />
          <span className="font-mono text-[9px] uppercase tracking-[0.08em]">
            {tuningCents > 0 ? `+${tuningCents}¢` : `${tuningCents}¢`}
          </span>
        </button>

        <button
          type="button"
          onClick={handleReset}
          disabled={score.judged === 0}
          title="Reset this take"
          aria-label="Reset score"
          className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-[var(--nf-stage-line)] text-[var(--nf-ink-muted)] transition-colors hover:bg-[var(--nf-surface-2)] hover:text-[var(--nf-ink)] disabled:opacity-40"
        >
          <RotateCcw className="h-3 w-3" />
        </button>
      </div>

      {error && (
        <p
          role="alert"
          className="border-t border-[var(--nf-stage-line)] px-2.5 py-1.5 text-[10px] leading-snug text-red-300"
        >
          {error}
        </p>
      )}
      </section>
    </>
  );
};
