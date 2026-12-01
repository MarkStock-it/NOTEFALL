import { NoteEvent } from '../types/note';
import { getSongById } from '../../server/data/catalog.js';

/**
 * The nav bar is a little keyboard: every press plays the next note of a real
 * piece. This is the melody line (the top voice of each struck moment), so it
 * reads as the tune rather than the accompaniment.
 */

export const NAV_SONG_ID = 'clair-de-lune';
export const ONSET_GROUP_SEC = 0.12;
/** Below this the piece is pedal bass and inner voices, not the tune. */
export const MELODY_FLOOR_MIDI = 64; // E4

export function buildTopLine(
  notes: NoteEvent[],
  groupSec = ONSET_GROUP_SEC,
  floorMidi = MELODY_FLOOR_MIDI
): number[] {
  const ordered = [...notes]
    .filter((note) => note.midi >= floorMidi)
    .sort((a, b) => a.start - b.start);
  const line: number[] = [];
  let groupStart = Number.NEGATIVE_INFINITY;

  for (const note of ordered) {
    if (note.start - groupStart > groupSec) {
      line.push(note.midi);
      groupStart = note.start;
    } else if (note.midi > line[line.length - 1]) {
      // Same struck moment: keep the melody voice, drop the bass under it.
      line[line.length - 1] = note.midi;
    }
  }

  return line;
}

function loadCatalogNotes(): NoteEvent[] {
  const song = getSongById(NAV_SONG_ID) as { notes?: NoteEvent[] } | null;
  return song?.notes ?? [];
}

export class NavMelodyCursor {
  private line: number[];
  private index = 0;

  constructor(line?: number[]) {
    this.line = line ?? buildTopLine(loadCatalogNotes());
  }

  get length(): number {
    return this.line.length;
  }

  /** The next note of the tune, wrapping around at the end. */
  next(): number | null {
    if (this.line.length === 0) return null;
    const midi = this.line[this.index];
    this.index = (this.index + 1) % this.line.length;
    return midi;
  }
}
