export const MIDI_MIN = 21; // A0
export const MIDI_MAX = 108; // C8
export const MIDDLE_C_MIDI = 60; // C4
export const TOTAL_WHITE_KEYS = 52;

const PITCH_CLASSES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;
const BLACK_KEY_PCS = new Set([1, 3, 6, 8, 10]);

// Realistic black key horizontal offset relative to the white key directly to its left
const BLACK_KEY_OFFSETS: Record<number, number> = {
  1: 0.66, // C#
  3: 0.76, // D#
  6: 0.63, // F#
  8: 0.71, // G#
  10: 0.79, // A#
};

export function isBlackKey(midi: number): boolean {
  return BLACK_KEY_PCS.has(((midi % 12) + 12) % 12);
}

export function midiToPitchClass(midi: number): string {
  return PITCH_CLASSES[((midi % 12) + 12) % 12];
}

export function midiToNoteName(midi: number): string {
  const octave = Math.floor(midi / 12) - 1;
  return `${midiToPitchClass(midi)}${octave}`;
}

export function isLeftHandMidi(midi: number): boolean {
  return midi < MIDDLE_C_MIDI;
}

export interface PianoKeyRect {
  midi: number;
  x: number;
  width: number;
  height: number;
  isBlack: boolean;
  pitchClass: string;
  octave: number;
  isC: boolean;
}

export interface KeyboardLayout {
  keysByMidi: Map<number, PianoKeyRect>;
  whiteKeys: PianoKeyRect[];
  blackKeys: PianoKeyRect[];
  cLinePositions: number[];
  whiteKeyWidth: number;
  blackKeyWidth: number;
}

export function computeKeyboardLayout(
  canvasWidth: number,
  keyboardHeight: number
): KeyboardLayout {
  const whiteKeyWidth = canvasWidth / TOTAL_WHITE_KEYS;
  const blackKeyWidth = whiteKeyWidth * 0.58;
  const blackKeyHeight = keyboardHeight * 0.62;

  const keysByMidi = new Map<number, PianoKeyRect>();
  const whiteKeys: PianoKeyRect[] = [];
  const blackKeys: PianoKeyRect[] = [];
  const cLinePositions: number[] = [];

  let whiteIndex = 0;
  let lastWhiteX = 0;

  for (let midi = MIDI_MIN; midi <= MIDI_MAX; midi++) {
    const pc = ((midi % 12) + 12) % 12;
    const octave = Math.floor(midi / 12) - 1;
    const pitchClass = PITCH_CLASSES[pc];
    const black = isBlackKey(midi);

    if (!black) {
      const x = whiteIndex * whiteKeyWidth;
      const rect: PianoKeyRect = {
        midi,
        x,
        width: whiteKeyWidth,
        height: keyboardHeight,
        isBlack: false,
        pitchClass,
        octave,
        isC: pc === 0,
      };
      keysByMidi.set(midi, rect);
      whiteKeys.push(rect);
      if (pc === 0) {
        cLinePositions.push(x);
      }
      lastWhiteX = x;
      whiteIndex++;
    } else {
      const offsetFactor = BLACK_KEY_OFFSETS[pc] ?? 0.71;
      const x = lastWhiteX + whiteKeyWidth * offsetFactor;
      const rect: PianoKeyRect = {
        midi,
        x,
        width: blackKeyWidth,
        height: blackKeyHeight,
        isBlack: true,
        pitchClass,
        octave,
        isC: false,
      };
      keysByMidi.set(midi, rect);
      blackKeys.push(rect);
    }
  }

  return {
    keysByMidi,
    whiteKeys,
    blackKeys,
    cLinePositions,
    whiteKeyWidth,
    blackKeyWidth,
  };
}

export function formatTime(seconds: number, showTenths = true): string {
  const clamped = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  if (showTenths) {
    const whole = Math.floor(secs);
    const tenths = Math.floor((secs - whole) * 10);
    return `${mins}:${String(whole).padStart(2, '0')}.${tenths}`;
  }
  return `${mins}:${String(Math.floor(secs)).padStart(2, '0')}`;
}
