import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { pianoSynth } from '../audio/pianoSynth';
import { isBlackKey, midiToNoteName } from '../utils/music';

// A deliberately oversized, playable slice of the keyboard: three octaves centred
// on middle C. Big keys are tappable on phones and read as a toy/game surface,
// rather than the dense 88-key strip used on the practice stage.
const START_MIDI = 48; // C3
const END_MIDI = 84; // C6 — three octaves on tablet and up
// Phones get one octave of deliberately oversized keys, so white *and* black
// keys both clear the 24px tap-target floor instead of becoming hairlines.
const COMPACT_START_MIDI = 60; // C4
const COMPACT_END_MIDI = 71; // B4

// Realistic black-key placement within the white key to its left.
const BLACK_OFFSETS: Record<number, number> = {
  1: 0.66, // C#
  3: 0.76, // D#
  6: 0.63, // F#
  8: 0.71, // G#
  10: 0.79, // A#
};

// Desktop typing: home row plays C4-C5, bottom row adds the lower octave.
const KEYBOARD_MAP: Record<string, number> = {
  a: 60,
  w: 61,
  s: 62,
  e: 63,
  d: 64,
  f: 65,
  t: 66,
  g: 67,
  y: 68,
  h: 69,
  u: 70,
  j: 71,
  k: 72,
  z: 48,
  x: 50,
  c: 52,
  v: 53,
  b: 55,
  n: 57,
  m: 59,
};

interface KeyFace {
  midi: number;
  leftPct: number;
  widthPct: number;
  label: string | null;
}

type Burst = { id: number; midi: number; xPct: number };

function buildLayout(startMidi: number, endMidi: number): {
  whiteKeys: KeyFace[];
  blackKeys: KeyFace[];
  xByMidi: Map<number, number>;
} {
  const whiteMidis: number[] = [];
  for (let midi = startMidi; midi <= endMidi; midi++) {
    if (!isBlackKey(midi)) whiteMidis.push(midi);
  }

  const whiteCount = whiteMidis.length;
  const whitePct = 100 / whiteCount;
  const indexByMidi = new Map<number, number>();
  const whiteKeys: KeyFace[] = [];

  whiteMidis.forEach((midi, index) => {
    indexByMidi.set(midi, index);
    whiteKeys.push({
      midi,
      leftPct: index * whitePct,
      widthPct: whitePct,
      label: midi % 12 === 0 ? midiToNoteName(midi) : null,
    });
  });

  const blackKeys: KeyFace[] = [];
  for (let midi = startMidi; midi <= endMidi; midi++) {
    if (!isBlackKey(midi)) continue;
    const leftIndex = indexByMidi.get(midi - 1);
    if (leftIndex === undefined) continue;
    const offset = BLACK_OFFSETS[midi % 12] ?? 0.71;
    blackKeys.push({
      midi,
      leftPct: (leftIndex + offset) * whitePct,
      widthPct: whitePct * 0.58,
      label: null,
    });
  }

  const xByMidi = new Map<number, number>();
  for (const key of [...whiteKeys, ...blackKeys]) {
    xByMidi.set(key.midi, key.leftPct + key.widthPct / 2);
  }

  return { whiteKeys, blackKeys, xByMidi };
}

export interface PianoStageProps {
  onNotePlayed?: (midi: number) => void;
}

function useCompactStage(): boolean {
  const [compact, setCompact] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches
  );

  useEffect(() => {
    const query = window.matchMedia('(max-width: 767px)');
    const onChange = (event: MediaQueryListEvent) => setCompact(event.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  return compact;
}

export function PianoStage({ onNotePlayed }: PianoStageProps) {
  const compact = useCompactStage();
  const { whiteKeys, blackKeys, xByMidi } = useMemo(
    () =>
      compact
        ? buildLayout(COMPACT_START_MIDI, COMPACT_END_MIDI)
        : buildLayout(START_MIDI, END_MIDI),
    [compact]
  );

  const pressedRef = useRef<Set<number>>(new Set());
  const pointersRef = useRef<Map<number, number>>(new Map());
  const burstIdRef = useRef(0);

  const [pressed, setPressed] = useState<number[]>([]);
  const [bursts, setBursts] = useState<Burst[]>([]);

  const press = useCallback(
    (midi: number, velocity = 0.9) => {
      void pianoSynth.ensureStarted();
      if (pressedRef.current.has(midi)) return;
      pressedRef.current.add(midi);
      setPressed(Array.from(pressedRef.current));
      pianoSynth.noteOn(midi, velocity);
      onNotePlayed?.(midi);

      const xPct = xByMidi.get(midi);
      if (xPct !== undefined) {
        const id = ++burstIdRef.current;
        setBursts((prev) => [...prev.slice(-7), { id, midi, xPct }]);
      }
    },
    [onNotePlayed, xByMidi]
  );

  const release = useCallback((midi: number) => {
    if (!pressedRef.current.has(midi)) return;
    pressedRef.current.delete(midi);
    setPressed(Array.from(pressedRef.current));
    pianoSynth.noteOff(midi);
  }, []);

  const midiFromPoint = useCallback((x: number, y: number): number | null => {
    const el = document.elementFromPoint(x, y);
    const keyEl = el instanceof Element ? el.closest('[data-midi]') : null;
    if (!keyEl) return null;
    const midi = Number(keyEl.getAttribute('data-midi'));
    return Number.isFinite(midi) ? midi : null;
  }, []);

  // Drag across keys to glissando; release wherever the pointer ends.
  useEffect(() => {
    const move = (event: PointerEvent) => {
      const held = pointersRef.current.get(event.pointerId);
      if (held === undefined) return;
      const midi = midiFromPoint(event.clientX, event.clientY);
      if (midi === null || midi === held) return;
      release(held);
      pointersRef.current.set(event.pointerId, midi);
      press(midi, 0.75);
    };

    const end = (event: PointerEvent) => {
      const held = pointersRef.current.get(event.pointerId);
      if (held === undefined) return;
      pointersRef.current.delete(event.pointerId);
      release(held);
    };

    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
    };
  }, [midiFromPoint, press, release]);

  // Typing the home row plays notes while the stage is mounted.
  useEffect(() => {
    const isTypingTarget = (target: EventTarget | null) =>
      target instanceof HTMLElement &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable);

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.repeat) return;
      if (isTypingTarget(event.target)) return;
      const midi = KEYBOARD_MAP[event.key.toLowerCase()];
      if (midi === undefined) return;
      event.preventDefault();
      press(midi, 0.85);
    };

    const onKeyUp = (event: KeyboardEvent) => {
      const midi = KEYBOARD_MAP[event.key.toLowerCase()];
      if (midi === undefined) return;
      release(midi);
    };

    const onBlur = () => {
      pressedRef.current.forEach((midi) => pianoSynth.noteOff(midi));
      pressedRef.current.clear();
      setPressed([]);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      onBlur();
    };
  }, [press, release]);

  const isPressed = (midi: number) => pressed.includes(midi);

  const renderKey = (key: KeyFace, black: boolean) => (
    <button
      key={key.midi}
      type="button"
      data-midi={key.midi}
      tabIndex={-1}
      aria-label={midiToNoteName(key.midi)}
      onPointerDown={(event) => {
        event.preventDefault();
        pointersRef.current.set(event.pointerId, key.midi);
        press(key.midi, black ? 0.82 : 0.92);
      }}
      className={`absolute touch-none select-none outline-none ${
        black
          ? `top-0 z-20 h-[62%] rounded-b-[7px] border border-black/60 transition-[transform,box-shadow,background] duration-75 ${
              isPressed(key.midi) ? 'nf-key-black-on' : 'nf-key-black'
            }`
          : `bottom-0 z-10 h-full rounded-b-[10px] border-x border-slate-400/40 border-b-4 border-b-slate-500/50 transition-[transform,box-shadow,background] duration-75 ${
              isPressed(key.midi) ? 'nf-key-white-on' : 'nf-key-white'
            }`
      }`}
      style={{ left: `${key.leftPct}%`, width: `${key.widthPct}%` }}
    >
      {key.label && (
        <span className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 font-mono text-[11px] font-semibold tracking-[0.18em] text-[var(--nf-ink-muted)]/80">
          {key.label}
        </span>
      )}
    </button>
  );

  return (
    <div className="relative w-full">
      {/* Note names drifting up from whatever you play */}
      <div className="pointer-events-none absolute inset-x-0 bottom-[140px] z-30 sm:bottom-[176px]">
        {bursts.map((burst) => (
          <span
            key={burst.id}
            onAnimationEnd={() =>
              setBursts((prev) => prev.filter((item) => item.id !== burst.id))
            }
            className="nf-burst nf-num absolute font-mono text-xs font-semibold text-[var(--nf-accent)]"
            style={{ left: `${burst.xPct}%` }}
          >
            {midiToNoteName(burst.midi)}
          </span>
        ))}
      </div>

      {/* Hairline where the notes meet the keys */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-30 h-px bg-[var(--nf-line-strong)]" />

      <div
        className="relative h-[150px] touch-none select-none sm:h-[186px]"
        role="group"
        aria-label="Playable piano — tap or drag the keys, or use your keyboard"
      >
        {whiteKeys.map((key) => renderKey(key, false))}
        {blackKeys.map((key) => renderKey(key, true))}
      </div>

      {/* Keyboard body / floor */}
      <div className="h-2 w-full bg-[var(--nf-bg-deep)]" />
    </div>
  );
}

/** Ambient falling-note rain used behind the hero. */
export function NoteRain() {
  const notes = useMemo(() => {
    const rand = (n: number) => {
      const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
      return x - Math.floor(x);
    };
    const palette = [
      'linear-gradient(180deg, rgba(162,176,194,.5), rgba(162,176,194,.04))',
      'linear-gradient(180deg, rgba(95,200,220,.42), rgba(95,200,220,.03))',
    ];
    return Array.from({ length: 24 }, (_, i) => ({
      id: i,
      left: rand(i + 1) * 97,
      width: 5 + rand(i + 11) * 12,
      height: 26 + rand(i + 21) * 62,
      duration: 9 + rand(i + 31) * 11,
      delay: -rand(i + 41) * 20,
      opacity: 0.18 + rand(i + 51) * 0.34,
      background: palette[i % palette.length],
    }));
  }, []);

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {notes.map((note) => (
        <span
          key={note.id}
          className="nf-rain-note"
          style={{
            left: `${note.left}%`,
            width: note.width,
            height: note.height,
            opacity: note.opacity * 0.6,
            background: note.background,
            animationDuration: `${note.duration}s`,
            animationDelay: `${note.delay}s`,
          }}
        />
      ))}
    </div>
  );
}
