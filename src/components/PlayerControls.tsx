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
      className="bg-[var(--nf-surface)] border border-[var(--nf-line)] rounded-xl p-4 sm:p-5 space-y-4"
    >
      {/* Seek Bar with A & B Loop Markers */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs text-[var(--nf-ink-muted)] font-mono tabular-nums">
          <span>{formatTime(currentTime)}</span>
          <span className="hidden font-sans text-xs text-[var(--nf-ink-muted)] sm:inline">
            Space to play/pause · Click keys to audition
          </span>
          <span>{formatTime(duration)}</span>
        </div>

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
          className="relative h-8 flex items-center cursor-pointer select-none touch-none group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded"
        >
          {/* Base track */}
          <div className="relative w-full h-2 bg-[var(--nf-surface-2)] rounded-full overflow-visible">
            {/* A-B Loop Highlight Span */}
            {loopAPct !== null && loopBPct !== null && loopBPct > loopAPct && (
              <div
                className={`absolute top-0 bottom-0 rounded-full transition-colors ${
                  loopEnabled ? 'bg-amber-400/35 border-y border-amber-400/60' : 'bg-slate-600/40'
                }`}
                style={{
                  left: `${loopAPct}%`,
                  width: `${loopBPct - loopAPct}%`,
                }}
              />
            )}

            {/* Playback Fill */}
            <div
              className="absolute left-0 top-0 bottom-0 bg-blue-500 rounded-full pointer-events-none"
              style={{ width: `${progressPct}%` }}
            />

            {/* Loop Marker A */}
            {loopAPct !== null && (
              <div
                className="absolute -top-2.5 -translate-x-1/2 flex flex-col items-center pointer-events-none"
                style={{ left: `${loopAPct}%` }}
              >
                <span className="text-[11px] leading-none font-mono font-semibold text-amber-300 bg-[var(--nf-surface)] px-1 rounded">
                  A
                </span>
                <span className="w-0.5 h-3.5 bg-amber-400" />
              </div>
            )}

            {/* Loop Marker B */}
            {loopBPct !== null && (
              <div
                className="absolute -top-2.5 -translate-x-1/2 flex flex-col items-center pointer-events-none"
                style={{ left: `${loopBPct}%` }}
              >
                <span className="text-[11px] leading-none font-mono font-semibold text-amber-300 bg-[var(--nf-surface)] px-1 rounded">
                  B
                </span>
                <span className="w-0.5 h-3.5 bg-amber-400" />
              </div>
            )}

            {/* Playhead Knob */}
            <div
              className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-white border-2 border-blue-500 shadow-md transition-transform group-hover:scale-110 pointer-events-none"
              style={{ left: `${progressPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Transport + Speed + A-B Loop Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pt-1 border-t border-[var(--nf-line)]">
        {/* Left: Transport */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onTogglePlay}
            className="nf-btn min-h-[42px] px-5 whitespace-nowrap shrink-0"
          >
            {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current" />}
            <span>{isPlaying ? 'Pause' : 'Play'}</span>
          </button>

          <button
            type="button"
            onClick={onRestart}
            title="Restart from beginning (R)"
            className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-lg bg-[var(--nf-surface-2)] hover:bg-[var(--nf-line)] text-[var(--nf-ink)] text-sm font-medium border border-[var(--nf-line-strong)] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Restart</span>
          </button>
        </div>

        {/* Center: Speed Slider (0.25x - 1.0x, pitch preserved) */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-3 min-w-[220px]">
            <label
              htmlFor="speed-slider"
              className="text-xs font-medium text-[var(--nf-ink-muted)] whitespace-nowrap shrink-0"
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
              className="notefall-slider w-28 sm:w-36"
            />
            <span className="font-mono text-xs font-semibold text-[var(--nf-ink)] tabular-nums w-11 text-right">
              {speed.toFixed(2)}x
            </span>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[var(--nf-bg-deep)] border border-[var(--nf-line)] rounded-lg">
            {SPEED_PRESETS.map((preset) => {
              const active = Math.abs(speed - preset) < 0.01;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onSpeedChange(preset)}
                  className={`px-2.5 py-1 text-xs font-mono tabular-nums rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-cyan-400 text-[#04121a] font-bold'
                      : 'text-[var(--nf-ink-muted)] hover:text-[var(--nf-ink)] hover:bg-[var(--nf-surface-2)]'
                  }`}
                >
                  {preset}x
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Loop A-B Section */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onSetLoopA}
            className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 tabular-nums ${
              loopA !== null
                ? 'bg-amber-500/15 border-amber-500/50 text-amber-200 hover:bg-amber-500/25'
                : 'bg-[var(--nf-surface-2)] border-[var(--nf-line-strong)] text-[var(--nf-ink-muted)] hover:bg-[var(--nf-line)]'
            }`}
          >
            {loopA !== null ? `A: ${formatTime(loopA)}` : 'Set A'}
          </button>

          <button
            type="button"
            onClick={onSetLoopB}
            className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 tabular-nums ${
              loopB !== null
                ? 'bg-amber-500/15 border-amber-500/50 text-amber-200 hover:bg-amber-500/25'
                : 'bg-[var(--nf-surface-2)] border-[var(--nf-line-strong)] text-[var(--nf-ink-muted)] hover:bg-[var(--nf-line)]'
            }`}
          >
            {loopB !== null ? `B: ${formatTime(loopB)}` : 'Set B'}
          </button>

          <button
            type="button"
            onClick={onToggleLoop}
            disabled={!hasValidLoopRange}
            title={
              hasValidLoopRange
                ? 'Toggle A-B loop playback (L)'
                : 'Set both A and B points (with B after A) to enable looping'
            }
            className={`inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
              loopEnabled && hasValidLoopRange
                ? 'bg-amber-500 text-slate-950 border-amber-400 hover:bg-amber-400'
                : hasValidLoopRange
                ? 'bg-[var(--nf-surface-2)] text-[var(--nf-ink)] border-[var(--nf-line-strong)] hover:bg-[var(--nf-line)]'
                : 'bg-[var(--nf-bg-deep)] text-[var(--nf-ink-muted)] border-[var(--nf-line)] cursor-not-allowed'
            }`}
          >
            <Repeat className="w-3.5 h-3.5" />
            <span>{loopEnabled && hasValidLoopRange ? 'Looping' : 'Loop A–B'}</span>
          </button>

          {(loopA !== null || loopB !== null) && (
            <button
              type="button"
              onClick={onClearLoop}
              aria-label="Clear A-B loop markers"
              title="Clear loop markers"
              className="inline-flex items-center justify-center min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs text-[var(--nf-ink-muted)] hover:text-[var(--nf-ink)] bg-[var(--nf-bg-deep)] hover:bg-[var(--nf-surface-2)] border border-[var(--nf-line)] transition-colors shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </section>
  );
};
