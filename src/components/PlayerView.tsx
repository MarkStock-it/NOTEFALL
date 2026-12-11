import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as Tone from 'tone';
import { AlertCircle, X } from 'lucide-react';
import { SongData } from '../types/note';
import { pianoSynth } from '../audio/pianoSynth';
import { HeardNote, NO_HEARD_NOTE } from '../audio/micPitch';
import { PianoVisualizer, PlaybackClockState } from './PianoVisualizer';
import { PlayerControls } from './PlayerControls';
import { ListenPractice } from './ListenPractice';

interface PlayerViewProps {
  song: SongData;
  initialSpeed?: number;
  /** Overlays drawn on top of the stage (song bar, practice cards, tutor). */
  children?: React.ReactNode;
}

export const PlayerView: React.FC<PlayerViewProps> = ({ song, initialSpeed, children }) => {
  const resolvedInitialSpeed =
    typeof initialSpeed === 'number' && Number.isFinite(initialSpeed)
      ? Math.min(1.0, Math.max(0.25, Math.round(initialSpeed * 100) / 100))
      : 1.0;

  const clockRef = useRef<PlaybackClockState>({
    currentTime: 0,
    isPlaying: false,
    speed: resolvedInitialSpeed,
    loopEnabled: false,
    loopA: null,
    loopB: null,
    seekGeneration: 0,
  });

  // Shared between the mic and the stage: what your piano is sounding right now.
  const heardRef = useRef<HeardNote>(NO_HEARD_NOTE);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [speed, setSpeed] = useState(resolvedInitialSpeed);
  const [loopEnabled, setLoopEnabled] = useState(false);
  const [loopA, setLoopA] = useState<number | null>(null);
  const [loopB, setLoopB] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Reset playback state when song or preset initialSpeed changes
  useEffect(() => {
    const targetSpeed =
      typeof initialSpeed === 'number' && Number.isFinite(initialSpeed)
        ? Math.min(1.0, Math.max(0.25, Math.round(initialSpeed * 100) / 100))
        : clockRef.current.speed;

    clockRef.current = {
      currentTime: 0,
      isPlaying: false,
      speed: targetSpeed,
      loopEnabled: false,
      loopA: null,
      loopB: null,
      seekGeneration: clockRef.current.seekGeneration + 1,
    };
    setSpeed(targetSpeed);
    setIsPlaying(false);
    setCurrentTime(0);
    setLoopEnabled(false);
    setLoopA(null);
    setLoopB(null);
    pianoSynth.releaseAll();
  }, [song, initialSpeed]);

  useEffect(() => {
    pianoSynth.preload();
  }, []);

  const handleTogglePlay = useCallback(async () => {
    if (clockRef.current.isPlaying) {
      clockRef.current.isPlaying = false;
      setIsPlaying(false);
      pianoSynth.releaseAll();
      return;
    }

    try {
      setErrorMsg(null);
      await Tone.start();
      await pianoSynth.ensureStarted(true);
    } catch {
      clockRef.current.isPlaying = false;
      setIsPlaying(false);
      setErrorMsg('Unable to initialize audio playback in this browser.');
      return;
    }

    // If at the very end, restart from beginning (or loopA if looping)
    if (clockRef.current.currentTime >= song.duration - 0.02) {
      const startTarget =
        clockRef.current.loopEnabled && clockRef.current.loopA !== null
          ? clockRef.current.loopA
          : 0;
      clockRef.current.currentTime = startTarget;
      clockRef.current.seekGeneration += 1;
      setCurrentTime(startTarget);
    }

    clockRef.current.isPlaying = true;
    setIsPlaying(true);
  }, [song.duration]);

  const handleRestart = useCallback(() => {
    pianoSynth.releaseAll();
    clockRef.current.currentTime = 0;
    clockRef.current.seekGeneration += 1;
    setCurrentTime(0);
  }, []);

  const handleSeek = useCallback(
    (time: number) => {
      const clamped = Math.min(song.duration, Math.max(0, time));
      pianoSynth.releaseAll();
      clockRef.current.currentTime = clamped;
      clockRef.current.seekGeneration += 1;
      setCurrentTime(clamped);
    },
    [song.duration]
  );

  const handleSpeedChange = useCallback((nextSpeed: number) => {
    const clamped = Math.min(1.0, Math.max(0.25, Math.round(nextSpeed * 100) / 100));
    clockRef.current.speed = clamped;
    setSpeed(clamped);
  }, []);

  const handleSetLoopA = useCallback(() => {
    const t = Number(clockRef.current.currentTime.toFixed(2));
    let nextB = loopB;
    let nextEnabled = loopEnabled;
    if (nextB !== null && t >= nextB - 0.1) {
      nextB = null;
      nextEnabled = false;
    }
    clockRef.current.loopA = t;
    clockRef.current.loopB = nextB;
    clockRef.current.loopEnabled = nextEnabled;
    setLoopA(t);
    setLoopB(nextB);
    setLoopEnabled(nextEnabled);
  }, [loopB, loopEnabled]);

  const handleSetLoopB = useCallback(() => {
    const t = Number(clockRef.current.currentTime.toFixed(2));
    let nextA = loopA;
    if (nextA === null || t <= nextA + 0.1) {
      nextA = 0;
    }
    const canEnable = t > nextA + 0.1;
    clockRef.current.loopA = nextA;
    clockRef.current.loopB = t;
    clockRef.current.loopEnabled = canEnable;
    setLoopA(nextA);
    setLoopB(t);
    setLoopEnabled(canEnable);
  }, [loopA]);

  const handleToggleLoop = useCallback(() => {
    if (loopA === null || loopB === null || loopB <= loopA + 0.05) return;
    const next = !loopEnabled;
    clockRef.current.loopEnabled = next;
    if (next && (clockRef.current.currentTime < loopA || clockRef.current.currentTime >= loopB)) {
      pianoSynth.releaseAll();
      clockRef.current.currentTime = loopA;
      clockRef.current.seekGeneration += 1;
      setCurrentTime(loopA);
    }
    setLoopEnabled(next);
  }, [loopA, loopB, loopEnabled]);

  const handleClearLoop = useCallback(() => {
    clockRef.current.loopEnabled = false;
    clockRef.current.loopA = null;
    clockRef.current.loopB = null;
    setLoopEnabled(false);
    setLoopA(null);
    setLoopB(null);
  }, []);

  const handlePlaybackEnd = useCallback(() => {
    setIsPlaying(false);
  }, []);

  // Keyboard shortcuts for practice workflow
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        if (target.getAttribute('type') !== 'range') return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        void handleTogglePlay();
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        handleRestart();
      } else if (e.key === 'l' || e.key === 'L') {
        e.preventDefault();
        handleToggleLoop();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleTogglePlay, handleRestart, handleToggleLoop]);

  return (
    <div className="nf-stage-scope relative flex min-h-0 flex-1 flex-col overflow-hidden bg-[var(--nf-stage)]">
      {/* The stage: falling notes and the full 88-key keyboard */}
      <div className="relative min-h-[360px] flex-1 overflow-hidden">
        <PianoVisualizer
          notes={song.notes}
          duration={song.duration}
          clockRef={clockRef}
          onTimeUpdate={setCurrentTime}
          onPlaybackEnd={handlePlaybackEnd}
          onAudioError={setErrorMsg}
          heardRef={heardRef}
        />

        {children}

        {errorMsg && (
          <div
            role="alert"
            className="pointer-events-auto absolute left-1/2 top-20 z-40 flex -translate-x-1/2 items-center gap-2.5 rounded-lg border border-red-800/80 bg-red-950/90 px-3.5 py-2 text-xs text-red-100 backdrop-blur-md"
          >
            <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
            <span>{errorMsg}</span>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              aria-label="Dismiss error"
              className="ml-1 p-0.5 text-red-300 transition-colors hover:text-[var(--nf-ink)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Floating deck at the stage's bottom edge: mic scoring beside the transport */}
      <div className="pointer-events-auto shrink-0 border-t border-[var(--nf-stage-line)] bg-[var(--nf-stage-2)] px-3 py-2 sm:px-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-stretch">
          <div className="min-w-0 sm:w-[27rem] sm:shrink-0">
            <ListenPractice song={song} clockRef={clockRef} heardRef={heardRef} />
          </div>

          <div className="min-w-0 flex-1">
            <PlayerControls
              isPlaying={isPlaying}
              currentTime={currentTime}
              duration={song.duration}
              speed={speed}
              loopEnabled={loopEnabled}
              loopA={loopA}
              loopB={loopB}
              onTogglePlay={() => void handleTogglePlay()}
              onRestart={handleRestart}
              onSeek={handleSeek}
              onSpeedChange={handleSpeedChange}
              onSetLoopA={handleSetLoopA}
              onSetLoopB={handleSetLoopB}
              onToggleLoop={handleToggleLoop}
              onClearLoop={handleClearLoop}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
