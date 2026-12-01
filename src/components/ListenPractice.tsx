import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Mic, MicOff, RotateCcw, X } from 'lucide-react';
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
import { PlaybackClockState } from './PianoVisualizer';

interface ListenPracticeProps {
  song: SongData;
  clockRef: React.MutableRefObject<PlaybackClockState>;
  /** Shared with the stage so the on-screen key sinks while you play. */
  heardRef?: React.MutableRefObject<HeardNote>;
}

type Status = 'off' | 'starting' | 'live';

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
  <div className="flex flex-col gap-0.5">
    <span className="nf-label text-[10px] leading-none">{label}</span>
    <span
      className={`nf-num font-mono text-sm leading-none ${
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

  const handleToggle = useCallback(async () => {
    if (status === 'live' || status === 'starting') {
      detectorRef.current?.stop();
      detectorRef.current = null;
      setStatus('off');
      setFrame(IDLE_MIC_FRAME);
      if (heardRef) heardRef.current = NO_HEARD_NOTE;
      return;
    }

    setError(null);
    setStatus('starting');
    const detector = new MicPitchDetector();
    try {
      await detector.start();
      detectorRef.current = detector;
      if (heardRef) heardRef.current = NO_HEARD_NOTE;
      setStatus('live');
    } catch (err) {
      detector.stop();
      detectorRef.current = null;
      setStatus('off');
      if (heardRef) heardRef.current = NO_HEARD_NOTE;
      setError(micErrorMessage(err));
    }
  }, [status, heardRef]);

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
        heardRef.current = { midi: micFrame.midi, cents: micFrame.cents, at: performance.now() };
      }

      if (clock.isPlaying) {
        if (micFrame.onset !== null) scorer.addDetection(micFrame.onset, now);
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
    verdict?.verdict.judgement === 'hit'
      ? 'text-[var(--nf-accent)]'
      : 'text-red-300';

  return (
    <section
      aria-label="Live scoring from your microphone"
      className={`shrink-0 rounded-xl border bg-[var(--nf-surface)] transition-colors ${
        listening ? 'border-[var(--nf-line-strong)]' : 'border-[var(--nf-line)]'
      }`}
    >
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3">
        <button
          type="button"
          onClick={() => void handleToggle()}
          aria-pressed={listening}
          className={`inline-flex min-h-[36px] items-center gap-2 rounded-lg border px-3 text-xs font-semibold whitespace-nowrap transition-colors ${
            listening
              ? 'border-[var(--nf-accent)] bg-[var(--nf-accent-soft)] text-[var(--nf-accent)]'
              : 'border-[var(--nf-line-strong)] text-[var(--nf-ink)] hover:bg-[var(--nf-surface-2)]'
          }`}
        >
          {listening ? <Mic className="h-3.5 w-3.5" /> : <MicOff className="h-3.5 w-3.5" />}
          <span>
            {status === 'live'
              ? 'Listening'
              : status === 'starting'
                ? 'Allow mic…'
                : 'Listen & score'}
          </span>
          {listening && (
            <span
              className="nf-listen-dot h-1.5 w-1.5 rounded-full bg-[var(--nf-accent)]"
              aria-hidden="true"
            />
          )}
        </button>

        {/* What the mic hears right now */}
        <div className="flex items-center gap-3">
          <span className="nf-label">Hearing</span>
          <span
            className={`nf-num w-[3.4rem] font-mono text-lg leading-none ${
              frame.midi !== null ? 'text-[var(--nf-ink)]' : 'text-[var(--nf-ink-faint)]'
            }`}
          >
            {frame.midi !== null ? midiToNoteName(frame.midi) : '—'}
          </span>
          <div className="flex flex-col gap-1" aria-hidden="true">
            <div className="relative h-1.5 w-[86px] overflow-hidden rounded-full border border-[var(--nf-line)] bg-[var(--nf-bg-deep)]">
              <span className="absolute left-1/2 top-0 bottom-0 w-px bg-[var(--nf-line-strong)]" />
              {frame.midi !== null && (
                <span
                  className="absolute top-0 bottom-0 w-1.5 -translate-x-1/2 rounded-full bg-[var(--nf-accent)] transition-[left] duration-100"
                  style={{ left: `${((cents + 50) / 100) * 100}%` }}
                />
              )}
            </div>
            <div className="h-1 w-[86px] overflow-hidden rounded-full border border-[var(--nf-line)] bg-[var(--nf-bg-deep)]">
              <span
                className="block h-full rounded-full bg-[var(--nf-ink-faint)] transition-[width] duration-100"
                style={{ width: `${level * 100}%` }}
              />
            </div>
          </div>
          <span className="nf-num hidden w-[3.2rem] font-mono text-[11px] text-[var(--nf-ink-faint)] sm:inline">
            {frame.midi !== null ? `${cents > 0 ? '+' : ''}${cents}¢` : ''}
          </span>
        </div>

        {/* What to play next */}
        <div className="hidden min-w-[7rem] items-center gap-2 md:flex">
          <span className="nf-label">Next</span>
          <span className="nf-num font-mono text-xs text-[var(--nf-ink-muted)]">
            {nextMidis ? nextMidis.map(midiToNoteName).join(' · ') : '—'}
          </span>
        </div>

        {/* Verdict flash */}
        <div className="min-w-[6.5rem]">
          {verdict && (
            <span
              key={verdict.key}
              role="status"
              className={`nf-verdict nf-num inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold ${verdictTone}`}
            >
              {verdict.verdict.judgement === 'hit' ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <X className="h-3.5 w-3.5" />
              )}
              <span>{verdict.verdict.midis.map(midiToNoteName).join(' ')}</span>
            </span>
          )}
        </div>

        {/* Score */}
        <div className="ml-auto flex items-center gap-5">
          <Metric label="Hit" value={`${score.hits}/${score.judged}`} />
          <Metric label="Accuracy" value={`${score.accuracy}%`} accent={score.judged > 0} />
          <Metric label="Streak" value={`${score.streak}`} />
          <button
            type="button"
            onClick={handleReset}
            disabled={score.judged === 0}
            title="Reset this take"
            aria-label="Reset score"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--nf-line)] text-[var(--nf-ink-muted)] transition-colors hover:bg-[var(--nf-surface-2)] hover:text-[var(--nf-ink)] disabled:opacity-40"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {error && (
        <p role="alert" className="border-t border-[var(--nf-line)] px-4 py-2 text-[11px] text-red-300">
          {error}
        </p>
      )}

      {!listening && !error && (
        <p className="border-t border-[var(--nf-line)] px-4 py-2 text-[11px] text-[var(--nf-ink-faint)]">
          Scores the notes you play along with the falling track. Headphones recommended — speaker
          playback can be picked up by the mic.
        </p>
      )}
    </section>
  );
};
