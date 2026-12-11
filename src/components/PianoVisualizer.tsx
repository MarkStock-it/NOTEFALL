import React, { useEffect, useRef } from 'react';
import { NoteEvent } from '../types/note';
import {
  computeKeyboardLayout,
  isLeftHandMidi,
  KeyboardLayout,
  midiToPitchClass,
} from '../utils/music';
import { pianoSynth } from '../audio/pianoSynth';
import { HeardNote } from '../audio/micPitch';

export interface PlaybackClockState {
  currentTime: number;
  isPlaying: boolean;
  speed: number;
  loopEnabled: boolean;
  loopA: number | null;
  loopB: number | null;
  seekGeneration: number;
}

interface PianoVisualizerProps {
  notes: NoteEvent[];
  duration: number;
  clockRef: React.MutableRefObject<PlaybackClockState>;
  onTimeUpdate: (time: number) => void;
  onPlaybackEnd: () => void;
  onAudioError: (message: string) => void;
  /** Latest note the microphone hears, so that key sinks as you play it. */
  heardRef?: React.MutableRefObject<HeardNote>;
}

const BASE_LOOKAHEAD_SECONDS = 2.6; // Scales with playback speed (2-3 seconds at 1.0x)
const BLUE_FILL = '#3B82F6';
const BLUE_HIGHLIGHT = '#60A5FA';
const BLUE_DARK = '#1D4ED8';
const GREEN_FILL = '#22C55E';
const GREEN_HIGHLIGHT = '#4ADE80';
const GREEN_DARK = '#15803D';
const ACCENT_FILL = '#5FC8DC';
const ACCENT_HIGHLIGHT = '#A9EDF7';
const ACCENT_DARK = '#2F95A8';

function drawRoundedBar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export const PianoVisualizer: React.FC<PianoVisualizerProps> = ({
  notes,
  duration,
  clockRef,
  onTimeUpdate,
  onPlaybackEnd,
  onAudioError,
  heardRef,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const layoutRef = useRef<KeyboardLayout | null>(null);
  const sizeRef = useRef<{ width: number; height: number }>({ width: 0, height: 0 });
  const manualPressedMidiRef = useRef<number | null>(null);
  const hoveredMidiRef = useRef<number | null>(null);

  // Track which note indices are currently sounding in Tone.js
  const activeNoteIndicesRef = useRef<Set<number>>(new Set());
  const wasPlayingRef = useRef<boolean>(false);
  const lastSeekGenRef = useRef<number>(0);

  // Release notes when song changes
  useEffect(() => {
    activeNoteIndicesRef.current.clear();
    pianoSynth.releaseAll();
  }, [notes]);

  // ResizeObserver for crisp high-DPI canvas sizing
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const updateSize = () => {
      const rect = container.getBoundingClientRect();
      const width = Math.max(320, Math.floor(rect.width));
      const height = Math.max(320, Math.floor(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);

      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }

      sizeRef.current = { width, height };
      const keyboardHeight = Math.max(92, Math.min(156, Math.round(height * 0.25)));
      layoutRef.current = computeKeyboardLayout(width, keyboardHeight);
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  // Single requestAnimationFrame loop driving both playback clock & rendering
  useEffect(() => {
    let rafId = 0;
    let lastFrameMs = performance.now();
    let lastUiSyncMs = 0;

    const releaseActiveAudio = () => {
      if (activeNoteIndicesRef.current.size > 0) {
        activeNoteIndicesRef.current.clear();
      }
      pianoSynth.releaseAll();
    };

    const triggerNotesAtPlayhead = (t0: number) => {
      for (let i = 0; i < notes.length; i++) {
        const note = notes[i];
        if (note.start >= t0 - 0.04 && note.start <= t0 + 0.002 && t0 < note.start + note.duration) {
          activeNoteIndicesRef.current.add(i);
          pianoSynth.noteOn(note.midi, note.velocity);
        }
      }
    };

    const tick = (nowMs: number) => {
      const dtReal = Math.min(Math.max((nowMs - lastFrameMs) / 1000, 0), 0.1);
      lastFrameMs = nowMs;

      const clock = clockRef.current;

      // Handle explicit seek or restart (whether playing or paused)
      const seekHappened = clock.seekGeneration !== lastSeekGenRef.current;
      if (seekHappened) {
        lastSeekGenRef.current = clock.seekGeneration;
        releaseActiveAudio();
        if (clock.isPlaying) {
          triggerNotesAtPlayhead(clock.currentTime);
        }
      }

      if (clock.isPlaying) {
        if (!wasPlayingRef.current) {
          if (!seekHappened) {
            releaseActiveAudio();
            triggerNotesAtPlayhead(clock.currentTime);
          }
        } else {
          const stepStart = clock.currentTime;
          let nextTime = stepStart + dtReal * clock.speed;

          const hasValidLoop =
            clock.loopEnabled &&
            clock.loopA !== null &&
            clock.loopB !== null &&
            clock.loopB > clock.loopA + 0.05;

          if (hasValidLoop && clock.loopA !== null && clock.loopB !== null && nextTime >= clock.loopB) {
            releaseActiveAudio();
            const span = clock.loopB - clock.loopA;
            nextTime = clock.loopA + ((nextTime - clock.loopB) % span);
            clock.currentTime = nextTime;

            for (let i = 0; i < notes.length; i++) {
              const note = notes[i];
              if (
                note.start >= clock.loopA - 0.02 &&
                note.start <= nextTime &&
                nextTime < note.start + note.duration
              ) {
                activeNoteIndicesRef.current.add(i);
                pianoSynth.noteOn(note.midi, note.velocity);
              }
            }
          } else if (nextTime >= duration) {
            clock.currentTime = duration;
            clock.isPlaying = false;
            releaseActiveAudio();
            onTimeUpdate(duration);
            onPlaybackEnd();
          } else {
            // Release ended notes
            for (const idx of Array.from(activeNoteIndicesRef.current)) {
              const n = notes[idx];
              if (!n || nextTime >= n.start + n.duration) {
                activeNoteIndicesRef.current.delete(idx);
                if (n) pianoSynth.noteOff(n.midi);
              }
            }

            // Trigger newly started notes in (stepStart, nextTime]
            for (let i = 0; i < notes.length; i++) {
              const note = notes[i];
              if (!activeNoteIndicesRef.current.has(i) && note.start > stepStart && note.start <= nextTime) {
                if (nextTime < note.start + note.duration) {
                  activeNoteIndicesRef.current.add(i);
                  pianoSynth.noteOn(note.midi, note.velocity);
                } else {
                  pianoSynth.triggerShortNote(note.midi, note.duration / clock.speed, note.velocity);
                }
              }
            }

            clock.currentTime = nextTime;
          }
        }

        // Throttle React UI timecode updates (~30fps) while canvas draws at full 60/120fps
        if (nowMs - lastUiSyncMs > 32) {
          lastUiSyncMs = nowMs;
          onTimeUpdate(clock.currentTime);
        }
      } else if (wasPlayingRef.current) {
        releaseActiveAudio();
        onTimeUpdate(clock.currentTime);
      }

      wasPlayingRef.current = clock.isPlaying;

      // Render Canvas
      renderFrame(clock, nowMs);
      rafId = requestAnimationFrame(tick);
    };

    const renderFrame = (clock: PlaybackClockState, nowMs: number) => {
      const canvas = canvasRef.current;
      const layout = layoutRef.current;
      const { width, height } = sizeRef.current;
      if (!canvas || !layout || width === 0 || height === 0) return;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const keyboardHeight = Math.max(92, Math.min(156, Math.round(height * 0.25)));
      const fallHeight = height - keyboardHeight;
      const hitLineY = fallHeight;
      const currentTime = clock.currentTime;
      const hoveredMidi = hoveredMidiRef.current;

      // A reading older than this means the mic went quiet or stopped.
      const heard = heardRef?.current;
      const heardMidis =
        heard && nowMs - heard.at <= 400
          ? heard.notes.length
            ? heard.notes
            : heard.midi !== null
              ? [heard.midi]
              : []
          : [];

      // Look-ahead window (~2.6s at 1x) scales proportionally with playback speed
      const lookAheadSeconds = Math.max(0.35, BASE_LOOKAHEAD_SECONDS * clock.speed);
      const pixelsPerSecond = fallHeight / lookAheadSeconds;

      // 1. Deep stage background (matches the home-screen piano stage)
      const stageGradient = ctx.createLinearGradient(0, 0, 0, fallHeight);
      stageGradient.addColorStop(0, '#15120E');
      stageGradient.addColorStop(0.55, '#191510');
      stageGradient.addColorStop(1, '#221B14');
      ctx.fillStyle = stageGradient;
      ctx.fillRect(0, 0, width, fallHeight);

      // 2. Faint vertical guide lines at each C
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 1;
      for (const cx of layout.cLinePositions) {
        const crispX = Math.round(cx) + 0.5;
        ctx.beginPath();
        ctx.moveTo(crispX, 0);
        ctx.lineTo(crispX, fallHeight);
        ctx.stroke();
      }

      // Subtle A-B loop indicator tint on the canvas edge if loop markers are active
      if (clock.loopEnabled && clock.loopA !== null && clock.loopB !== null && clock.loopB > clock.loopA) {
        const yB = hitLineY - (clock.loopB - currentTime) * pixelsPerSecond;
        const yA = hitLineY - (clock.loopA - currentTime) * pixelsPerSecond;
        if (yB < fallHeight && yA > 0) {
          const topY = Math.max(0, yB);
          const bottomY = Math.min(fallHeight, yA);
          ctx.fillStyle = 'rgba(227, 124, 99, 0.055)';
          ctx.fillRect(0, topY, width, bottomY - topY);
        }
      }

      // Track active MIDI keys for keyboard illumination
      const activeKeyColors = new Map<number, 'blue' | 'green' | 'mic'>();
      if (manualPressedMidiRef.current !== null) {
        activeKeyColors.set(
          manualPressedMidiRef.current,
          isLeftHandMidi(manualPressedMidiRef.current) ? 'blue' : 'green'
        );
      }

      const visibleWhiteBars: Array<{ note: NoteEvent; x: number; y: number; w: number; h: number }> = [];
      const visibleBlackBars: Array<{ note: NoteEvent; x: number; y: number; w: number; h: number }> = [];

      const windowEnd = currentTime + lookAheadSeconds;

      for (let i = 0; i < notes.length; i++) {
        const note = notes[i];
        const noteEnd = note.start + note.duration;

        if (note.start <= currentTime && currentTime < noteEnd) {
          activeKeyColors.set(note.midi, isLeftHandMidi(note.midi) ? 'blue' : 'green');
        }

        if (noteEnd < currentTime || note.start > windowEnd) {
          continue;
        }

        const keyRect = layout.keysByMidi.get(note.midi);
        if (!keyRect) continue;

        const barBottomY = hitLineY - (note.start - currentTime) * pixelsPerSecond;
        const barHeight = Math.max(6, note.duration * pixelsPerSecond);
        const barTopY = barBottomY - barHeight;

        const inset = keyRect.isBlack ? 0.5 : Math.min(1.5, keyRect.width * 0.08);
        const barX = keyRect.x + inset;
        const barW = Math.max(2, keyRect.width - inset * 2);

        const item = { note, x: barX, y: barTopY, w: barW, h: barHeight };
        if (keyRect.isBlack) {
          visibleBlackBars.push(item);
        } else {
          visibleWhiteBars.push(item);
        }
      }

      // What you play on the physical piano wins over the score's own colour.
      // A chord lights every key the mic found, not just the loudest one.
      for (const midi of heardMidis) activeKeyColors.set(midi, 'mic');

      // 3. Draw falling note bars (clip strictly to falling area above keyboard)
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, width, fallHeight);
      ctx.clip();

      const drawBarList = (bars: typeof visibleWhiteBars) => {
        for (const bar of bars) {
          const leftHand = isLeftHandMidi(bar.note.midi);
          const fill = leftHand ? BLUE_FILL : GREEN_FILL;
          const highlight = leftHand ? BLUE_HIGHLIGHT : GREEN_HIGHLIGHT;
          const darkEdge = leftHand ? BLUE_DARK : GREEN_DARK;
          const isTouching = bar.note.start <= currentTime && currentTime < bar.note.start + bar.note.duration;

          const drawTop = Math.max(-12, bar.y);
          const drawBottom = Math.min(fallHeight + 12, bar.y + bar.h);
          const drawH = drawBottom - drawTop;
          if (drawH <= 0) continue;

          const grad = ctx.createLinearGradient(bar.x, 0, bar.x + bar.w, 0);
          grad.addColorStop(0, darkEdge);
          grad.addColorStop(0.18, fill);
          grad.addColorStop(0.5, isTouching ? highlight : fill);
          grad.addColorStop(0.85, fill);
          grad.addColorStop(1, darkEdge);

          const radius = Math.min(5, bar.w * 0.28, bar.h * 0.45);
          drawRoundedBar(ctx, bar.x, bar.y, bar.w, bar.h, radius);
          ctx.fillStyle = grad;
          ctx.fill();

          ctx.lineWidth = 1;
          ctx.strokeStyle = isTouching ? 'rgba(255,255,255,0.65)' : 'rgba(0,0,0,0.45)';
          ctx.stroke();

          if (bar.h >= 16 && bar.w >= 10) {
            const label = midiToPitchClass(bar.note.midi);
            const fontSize = Math.max(9, Math.min(12, Math.floor(bar.w * 0.56)));
            const labelY = Math.min(fallHeight - 4, bar.y + bar.h - 5);
            if (labelY >= bar.y + fontSize && labelY > 6) {
              ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
              ctx.textAlign = 'center';
              ctx.textBaseline = 'bottom';
              ctx.lineWidth = 2.6;
              ctx.lineJoin = 'round';
              ctx.strokeStyle = 'rgba(0, 0, 0, 0.88)';
              ctx.strokeText(label, bar.x + bar.w / 2, labelY);
              ctx.fillStyle = '#FFFFFF';
              ctx.fillText(label, bar.x + bar.w / 2, labelY);
            }
          }
        }
      };

      drawBarList(visibleWhiteBars);
      drawBarList(visibleBlackBars);
      ctx.restore();

      // 4. Draw 88-key realistic piano beneath the hit line
      for (const key of layout.whiteKeys) {
        const activeColor = activeKeyColors.get(key.midi);
        const isHovered = hoveredMidi === key.midi;
        const micPressed = activeColor === 'mic';
        // A pressed key sinks a few pixels, leaving a shadow gap under the hit line.
        const pressDepth = micPressed ? Math.max(4, Math.min(9, key.height * 0.08)) : 0;

        if (micPressed) {
          const grad = ctx.createLinearGradient(0, hitLineY, 0, height);
          grad.addColorStop(0, ACCENT_HIGHLIGHT);
          grad.addColorStop(0.55, ACCENT_FILL);
          grad.addColorStop(1, ACCENT_DARK);
          ctx.fillStyle = grad;
        } else if (activeColor === 'blue') {
          const grad = ctx.createLinearGradient(0, hitLineY, 0, height);
          grad.addColorStop(0, '#60A5FA');
          grad.addColorStop(0.55, '#3B82F6');
          grad.addColorStop(1, '#2563EB');
          ctx.fillStyle = grad;
        } else if (activeColor === 'green') {
          const grad = ctx.createLinearGradient(0, hitLineY, 0, height);
          grad.addColorStop(0, '#4ADE80');
          grad.addColorStop(0.55, '#22C55E');
          grad.addColorStop(1, '#16A34A');
          ctx.fillStyle = grad;
        } else {
          const grad = ctx.createLinearGradient(0, hitLineY, 0, height);
          grad.addColorStop(0, isHovered ? '#F3EBDD' : '#EDE4D4');
          grad.addColorStop(0.08, isHovered ? '#FFFCF6' : '#FFFDF8');
          grad.addColorStop(0.92, isHovered ? '#F8F1E4' : '#F4EDE0');
          grad.addColorStop(1, '#DCCFB8');
          ctx.fillStyle = grad;
        }

        ctx.fillRect(key.x, hitLineY + pressDepth, key.width, key.height - pressDepth);

        // Shadow gap left by the sunk key, drawn after the body keeps the accent fill.
        if (pressDepth > 0) {
          ctx.fillStyle = 'rgba(15, 12, 9, 0.75)';
          ctx.fillRect(key.x, hitLineY, key.width, pressDepth);
        }

        ctx.strokeStyle = '#B3A48D';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(key.x + key.width, hitLineY);
        ctx.lineTo(key.x + key.width, height);
        ctx.stroke();

        if (pressDepth > 0) {
          ctx.fillStyle = 'rgba(206, 250, 255, 0.9)';
          ctx.fillRect(key.x, hitLineY + pressDepth, key.width, 1.5);
        }

        // On a phone the 88 keys are only a few pixels wide: name the C keys
        // only, so the labels never print on top of each other.
        if (key.isC || layout.whiteKeyWidth >= 16) {
          const labelFontSize = key.isC
            ? Math.max(10, Math.min(11, Math.floor(layout.whiteKeyWidth * 0.6)))
            : Math.max(8, Math.min(11, Math.floor(layout.whiteKeyWidth * 0.45)));
          ctx.font = `${key.isC ? '700' : '600'} ${labelFontSize}px "Schibsted Grotesk", system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'bottom';
          ctx.fillStyle = micPressed
            ? '#04141A'
            : activeColor
              ? '#FFFFFF'
              : key.isC
                ? '#0F172A'
                : '#475569';
          const labelText = key.isC ? `C${key.octave}` : key.pitchClass;
          ctx.fillText(labelText, key.x + key.width / 2, height - 6);
        }
      }

      for (const key of layout.blackKeys) {
        const activeColor = activeKeyColors.get(key.midi);
        const isHovered = hoveredMidi === key.midi;
        const micPressed = activeColor === 'mic';
        const keyTop = hitLineY + (micPressed ? 3 : 0);

        ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
        ctx.fillRect(key.x + 1, hitLineY + 2, key.width + 1, key.height + 2);

        if (micPressed) {
          const grad = ctx.createLinearGradient(0, keyTop, 0, keyTop + key.height);
          grad.addColorStop(0, ACCENT_FILL);
          grad.addColorStop(1, ACCENT_DARK);
          ctx.fillStyle = grad;
        } else if (activeColor === 'blue') {
          const grad = ctx.createLinearGradient(0, hitLineY, 0, hitLineY + key.height);
          grad.addColorStop(0, '#3B82F6');
          grad.addColorStop(1, '#1D4ED8');
          ctx.fillStyle = grad;
        } else if (activeColor === 'green') {
          const grad = ctx.createLinearGradient(0, hitLineY, 0, hitLineY + key.height);
          grad.addColorStop(0, '#22C55E');
          grad.addColorStop(1, '#15803D');
          ctx.fillStyle = grad;
        } else {
          const grad = ctx.createLinearGradient(0, hitLineY, 0, hitLineY + key.height);
          grad.addColorStop(0, isHovered ? '#4A3F32' : '#332C23');
          grad.addColorStop(0.82, isHovered ? '#332C23' : '#201B15');
          grad.addColorStop(1, '#0E0B08');
          ctx.fillStyle = grad;
        }

        const r = Math.min(3, key.width * 0.25);
        ctx.beginPath();
        ctx.moveTo(key.x, keyTop);
        ctx.lineTo(key.x + key.width, keyTop);
        ctx.lineTo(key.x + key.width, keyTop + key.height - r);
        ctx.quadraticCurveTo(
          key.x + key.width,
          keyTop + key.height,
          key.x + key.width - r,
          keyTop + key.height
        );
        ctx.lineTo(key.x + r, keyTop + key.height);
        ctx.quadraticCurveTo(key.x, keyTop + key.height, key.x, keyTop + key.height - r);
        ctx.closePath();
        ctx.fill();

        if (micPressed) {
          ctx.fillStyle = 'rgba(3, 6, 12, 0.85)';
          ctx.fillRect(key.x, hitLineY, key.width, 3);
        }

        ctx.strokeStyle = activeColor ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.12)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // 5. Thin red hit line right at the top of the keyboard
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(0, hitLineY - 1, width, 2.5);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      releaseActiveAudio();
    };
  }, [notes, duration, clockRef, onTimeUpdate, onPlaybackEnd]);

  // Interactive piano key click/touch auditioning
  const getMidiAtPointer = (clientX: number, clientY: number): number | null => {
    const canvas = canvasRef.current;
    const layout = layoutRef.current;
    const { height } = sizeRef.current;
    if (!canvas || !layout || height === 0) return null;

    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const keyboardHeight = Math.max(92, Math.min(156, Math.round(height * 0.25)));
    const hitLineY = height - keyboardHeight;

    if (y < hitLineY || y > height) return null;

    for (const key of layout.blackKeys) {
      if (x >= key.x && x <= key.x + key.width && y <= hitLineY + key.height) {
        return key.midi;
      }
    }
    for (const key of layout.whiteKeys) {
      if (x >= key.x && x <= key.x + key.width) {
        return key.midi;
      }
    }
    return null;
  };

  const handlePointerDown = async (e: React.PointerEvent<HTMLCanvasElement>) => {
    const midi = getMidiAtPointer(e.clientX, e.clientY);
    if (midi === null) return;

    const canvasEl = e.currentTarget;
    const pointerId = e.pointerId;
    try {
      canvasEl.setPointerCapture(pointerId);
    } catch {
      // Ignore pointer capture errors
    }

    try {
      await pianoSynth.ensureStarted();
    } catch {
      onAudioError('Unable to initialize audio playback in this browser.');
      return;
    }

    if (manualPressedMidiRef.current !== null) {
      pianoSynth.noteOff(manualPressedMidiRef.current);
    }
    manualPressedMidiRef.current = midi;
    pianoSynth.noteOn(midi, 0.8);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const midi = getMidiAtPointer(e.clientX, e.clientY);
    hoveredMidiRef.current = midi;
    if (
      manualPressedMidiRef.current !== null &&
      e.buttons > 0 &&
      midi !== null &&
      midi !== manualPressedMidiRef.current
    ) {
      pianoSynth.noteOff(manualPressedMidiRef.current);
      manualPressedMidiRef.current = midi;
      pianoSynth.noteOn(midi, 0.8);
    }
  };

  const handlePointerUpOrLeave = () => {
    if (manualPressedMidiRef.current !== null) {
      pianoSynth.noteOff(manualPressedMidiRef.current);
      manualPressedMidiRef.current = null;
    }
    hoveredMidiRef.current = null;
  };

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 overflow-hidden bg-[#15120E]"
    >
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUpOrLeave}
        onPointerCancel={handlePointerUpOrLeave}
        onPointerLeave={handlePointerUpOrLeave}
        className="absolute inset-0 block w-full h-full touch-none select-none cursor-pointer"
        aria-label="Falling notes piano visualizer and 88-key keyboard"
      />
    </div>
  );
};
