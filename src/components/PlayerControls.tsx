import React, { useRef, useState } from 'react';
import { Pause, Play, Repeat, RotateCcw, X } from 'lucide-react';
import { formatTime } from '../utils/music';

interface PlayerControlsProps {
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  speed: number;
  loopEnabled: boolean;
  loopA: number | null;
  loopB: number | null;
  onTogglePlay: () => void;
  onRestart: () => void;
  onSeek: (time: number) => void;
  onSpeedChange: (speed: number) => void;
  onSetLoopA: () => void;
  onSetLoopB: () => void;
  onToggleLoop: () => void;
  onClearLoop: () => void;
}

const SPEED_PRESETS = [0.25, 0.5, 0.75, 1.0];

export const PlayerControls: React.FC<PlayerControlsProps> = ({
  isPlaying,
  currentTime,
  duration,
  speed,
  loopEnabled,
  loopA,
  loopB,
  onTogglePlay,
  onRestart,
  onSeek,
  onSpeedChange,
  onSetLoopA,
  onSetLoopB,
  onToggleLoop,
  onClearLoop,
}) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const [isDraggingSeek, setIsDraggingSeek] = useState(false);

  const safeDuration = Math.max(0.1, duration);
  const progressPct = Math.min(100, Math.max(0, (currentTime / safeDuration) * 100));

  const loopAPct = loopA !== null ? Math.min(100, Math.max(0, (loopA / safeDuration) * 100)) : null;
  const loopBPct = loopB !== null ? Math.min(100, Math.max(0, (loopB / safeDuration) * 100)) : null;
  const hasValidLoopRange = loopA !== null && loopB !== null && loopB > loopA;

  const seekFromClientX = (clientX: number) => {
    const track = trackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / Math.max(1, rect.width)));
    onSeek(ratio * safeDuration);
  };

  const handleSeekPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDraggingSeek(true);
    seekFromClientX(e.clientX);
  };

  const handleSeekPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingSeek) return;
    seekFromClientX(e.clientX);
  };

  const handleSeekPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isDraggingSeek) {
      setIsDraggingSeek(false);
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

  return (
    <section
      aria-label="Playback and practice controls"
      className="pointer-events-auto rounded-xl border border-[var(--nf-stage-line)] bg-[var(--nf-surface)] px-3 py-2 sm:px-4"
    >
      {/* Scrubber: the only full-width line in the deck */}
      <div className="flex items-center gap-2.5">
        <span className="nf-num w-11 shrink-0 font-mono text-[11px] tabular-nums text-[var(--nf-ink-muted)]">
          {formatTime(currentTime)}
        </span>

        <div
          ref={trackRef}
          role="slider"
          tabIndex={0}
          aria-label="Song timeline seek bar"
          aria-valuemin={0}
          aria-valuemax={duration}
          aria-valuenow={Number(currentTime.toFixed(2))}
          onPointerDown={handleSeekPointerDown}
          onPointerMove={handleSeekPointerMove}
          onPointerUp={handleSeekPointerUp}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft') {
              e.preventDefault();
              onSeek(Math.max(0, currentTime - 1));
            } else if (e.key === 'ArrowRight') {
              e.preventDefault();
              onSeek(Math.min(duration, currentTime + 1));
            }
          }}
          className="group relative flex h-6 flex-1 cursor-pointer touch-none select-none items-center rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--nf-accent)]"
        >
          <div className="relative h-1.5 w-full rounded-full bg-[var(--nf-stage-line)]">
            {/* A-B loop span */}
            {loopAPct !== null && loopBPct !== null && loopBPct > loopAPct && (
              <div
                className={`absolute bottom-0 top-0 rounded-full transition-colors ${
                  loopEnabled ? 'bg-[var(--nf-accent)]/45' : 'bg-[var(--nf-stage-line)]'
                }`}
                style={{ left: `${loopAPct}%`, width: `${loopBPct - loopAPct}%` }}
              />
            )}

            {/* Played portion */}
            <div
              className="pointer-events-none absolute bottom-0 left-0 top-0 rounded-full bg-[var(--nf-accent)]"
              style={{ width: `${progressPct}%` }}
            />

            {/* Loop markers */}
            {loopAPct !== null && (
              <div
                className="pointer-events-none absolute -top-2 -translate-x-1/2"
                style={{ left: `${loopAPct}%` }}
              >
                <span className="rounded bg-[var(--nf-stage-2)] px-1 font-mono text-[10px] font-semibold leading-none text-[var(--nf-accent)]">
                  A
                </span>
              </div>
            )}
            {loopBPct !== null && (
              <div
                className="pointer-events-none absolute -top-2 -translate-x-1/2"
                style={{ left: `${loopBPct}%` }}
              >
                <span className="rounded bg-[var(--nf-stage-2)] px-1 font-mono text-[10px] font-semibold leading-none text-[var(--nf-accent)]">
                  B
                </span>
              </div>
            )}

            {/* Playhead */}
            <div
              className="pointer-events-none absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--nf-ink)] shadow-[0_0_0_2px_var(--nf-accent)] transition-transform group-hover:scale-110"
              style={{ left: `${progressPct}%` }}
            />
          </div>
        </div>

        <span className="nf-num w-11 shrink-0 text-right font-mono text-[11px] tabular-nums text-[var(--nf-ink-muted)]">
          {formatTime(duration)}
        </span>
      </div>

      {/* Transport, tempo and loop, one row on desktop */}
      <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[var(--nf-stage-line)] pt-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[var(--nf-accent)] text-[var(--nf-accent-ink)] transition-transform hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--nf-ink)]"
          >
            {isPlaying ? (
              <Pause className="h-4 w-4 fill-current" />
            ) : (
              <Play className="h-4 w-4 translate-x-[1px] fill-current" />
            )}
          </button>

          <button
            type="button"
            onClick={onRestart}
            title="Restart from beginning (R)"
            aria-label="Restart from beginning"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--nf-stage-line)] text-[var(--nf-ink-muted)] transition-colors hover:border-[var(--nf-ink-faint)] hover:text-[var(--nf-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--nf-accent)]"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center gap-2.5">
          <label
            htmlFor="speed-slider"
            className="nf-label whitespace-nowrap text-[10px] text-[var(--nf-ink-muted)]"
          >
            Speed
          </label>
          <input
            id="speed-slider"
            type="range"
            min={0.25}
            max={1}
            step={0.05}
            value={speed}
            onChange={(e) => onSpeedChange(parseFloat(e.target.value))}
            className="notefall-slider w-20 sm:w-28"
          />
          <span className="nf-num w-10 font-mono text-[11px] font-semibold tabular-nums text-[var(--nf-ink)]">
            {speed.toFixed(2)}x
          </span>
          <div className="flex items-center gap-0.5 rounded-md border border-[var(--nf-stage-line)] bg-[var(--nf-bg)] p-0.5">
            {SPEED_PRESETS.map((preset) => {
              const active = Math.abs(speed - preset) < 0.01;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onSpeedChange(preset)}
                  aria-pressed={active}
                  className={`rounded px-1.5 py-0.5 font-mono text-[10px] tabular-nums transition-colors ${
                    active
                      ? 'bg-[var(--nf-accent)] font-bold text-[var(--nf-accent-ink)]'
                      : 'text-[var(--nf-ink-muted)] hover:text-[var(--nf-ink)]'
                  }`}
                >
                  {preset}x
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onSetLoopA}
            title="Set loop start (A)"
            className={`inline-flex h-7 items-center rounded-md border px-2 font-mono text-[10px] tabular-nums transition-colors ${
              loopA !== null
                ? 'border-[var(--nf-accent)]/50 bg-[var(--nf-accent-soft)] text-[var(--nf-accent)] hover:bg-[var(--nf-accent)]/20'
                : 'border-[var(--nf-stage-line)] bg-[var(--nf-bg)] text-[var(--nf-ink-muted)] hover:text-[var(--nf-ink)]'
            }`}
          >
            {loopA !== null ? `A ${formatTime(loopA)}` : 'Set A'}
          </button>

          <button
            type="button"
            onClick={onSetLoopB}
            title="Set loop end (B)"
            className={`inline-flex h-7 items-center rounded-md border px-2 font-mono text-[10px] tabular-nums transition-colors ${
              loopB !== null
                ? 'border-[var(--nf-accent)]/50 bg-[var(--nf-accent-soft)] text-[var(--nf-accent)] hover:bg-[var(--nf-accent)]/20'
                : 'border-[var(--nf-stage-line)] bg-[var(--nf-bg)] text-[var(--nf-ink-muted)] hover:text-[var(--nf-ink)]'
            }`}
          >
            {loopB !== null ? `B ${formatTime(loopB)}` : 'Set B'}
          </button>

          <button
            type="button"
            onClick={onToggleLoop}
            disabled={!hasValidLoopRange}
            aria-pressed={loopEnabled && hasValidLoopRange}
            title={
              hasValidLoopRange
                ? 'Toggle A-B loop playback (L)'
                : 'Set both A and B points (with B after A) to enable looping'
            }
            className={`inline-flex h-7 items-center gap-1.5 rounded-md border px-2 text-[10px] font-semibold transition-colors ${
              loopEnabled && hasValidLoopRange
                ? 'border-[var(--nf-accent)] bg-[var(--nf-accent)] text-[var(--nf-accent-ink)]'
                : hasValidLoopRange
                  ? 'border-[var(--nf-stage-line)] bg-[var(--nf-bg)] text-[var(--nf-ink)] hover:bg-[var(--nf-surface-2)]'
                  : 'cursor-not-allowed border-[var(--nf-stage-line)] text-[var(--nf-ink-faint)]'
            }`}
          >
            <Repeat className="h-3 w-3" />
            <span>{loopEnabled && hasValidLoopRange ? 'Looping' : 'Loop'}</span>
          </button>

          {(loopA !== null || loopB !== null) && (
            <button
              type="button"
              onClick={onClearLoop}
              aria-label="Clear A-B loop markers"
              title="Clear loop markers"
              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--nf-stage-line)] bg-[var(--nf-bg)] text-[var(--nf-ink-muted)] transition-colors hover:text-[var(--nf-ink)]"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>

        <span className="ml-auto hidden font-sans text-[10px] text-[var(--nf-ink-faint)] xl:inline">
          Space play/pause · R restart · L loop
        </span>
      </div>
    </section>
  );
};
