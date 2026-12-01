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
}

export const PlayerView: React.FC<PlayerViewProps> = ({ song, initialSpeed }) => {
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
    <div className="flex flex-col flex-1 gap-4 min-h-0">
      {errorMsg && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 px-4 py-3 rounded-lg bg-red-950/60 border border-red-800/80 text-red-200 text-sm"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            aria-label="Dismiss error"
            className="text-red-300 hover:text-[var(--nf-ink)] p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Primary Interactive Visualizer Stage */}
      <div className="relative flex-1 min-h-[340px] flex overflow-hidden rounded-2xl border border-[var(--nf-line)] bg-[var(--nf-bg-deep)] shadow-[0_40px_90px_-60px_rgba(56,189,248,0.85)]">
        <PianoVisualizer
          notes={song.notes}
          duration={song.duration}
          clockRef={clockRef}
          onTimeUpdate={setCurrentTime}
          onPlaybackEnd={handlePlaybackEnd}
          onAudioError={setErrorMsg}
          heardRef={heardRef}
        />
      </div>

      {/* Microphone scoring: listens to the room and grades what you play */}
      <ListenPractice song={song} clockRef={clockRef} heardRef={heardRef} />

      {/* Playback & Practice Deck */}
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
  );
};
