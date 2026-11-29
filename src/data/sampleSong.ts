import { NoteEvent, SongData } from '../types/note';

// Simple C Major Prelude & Melody (~20.5 seconds)
// Left hand accompaniment sits below middle C (MIDI < 60, blue)
// Right hand melody sits at or above middle C (MIDI >= 60, green)
export const SAMPLE_NOTES: NoteEvent[] = [
  // Measure 1 (0.0s - 2.4s): C major (C3-G3-C4-E4 arpeggio + melody)
  { midi: 48, start: 0.0, duration: 2.3, velocity: 0.72 }, // C3
  { midi: 55, start: 0.3, duration: 2.0, velocity: 0.65 }, // G3
  { midi: 60, start: 0.6, duration: 0.55, velocity: 0.78 }, // C4
  { midi: 64, start: 0.9, duration: 0.55, velocity: 0.82 }, // E4
  { midi: 67, start: 1.2, duration: 0.6, velocity: 0.85 }, // G4
  { midi: 64, start: 1.8, duration: 0.55, velocity: 0.76 }, // E4

  // Measure 2 (2.4s - 4.8s): G/B (B2-G3 + melody D4-G4-B4-G4)
  { midi: 47, start: 2.4, duration: 2.3, velocity: 0.7 }, // B2
  { midi: 55, start: 2.7, duration: 2.0, velocity: 0.64 }, // G3
  { midi: 62, start: 3.0, duration: 0.55, velocity: 0.78 }, // D4
  { midi: 67, start: 3.3, duration: 0.55, velocity: 0.82 }, // G4
  { midi: 71, start: 3.6, duration: 0.6, velocity: 0.86 }, // B4
  { midi: 67, start: 4.2, duration: 0.55, velocity: 0.75 }, // G4

  // Measure 3 (4.8s - 7.2s): A minor (A2-E3-A3 + melody C5-B4-A4-E4)
  { midi: 45, start: 4.8, duration: 2.3, velocity: 0.74 }, // A2
  { midi: 52, start: 5.1, duration: 2.0, velocity: 0.66 }, // E3
  { midi: 57, start: 5.4, duration: 1.7, velocity: 0.68 }, // A3
  { midi: 72, start: 4.8, duration: 0.85, velocity: 0.88 }, // C5
  { midi: 71, start: 5.7, duration: 0.45, velocity: 0.8 }, // B4
  { midi: 69, start: 6.15, duration: 0.5, velocity: 0.82 }, // A4
  { midi: 64, start: 6.65, duration: 0.5, velocity: 0.74 }, // E4

  // Measure 4 (7.2s - 9.6s): F major (F2-C3-F3 + chord/melody A4-C5-A4-F4)
  { midi: 41, start: 7.2, duration: 2.3, velocity: 0.75 }, // F2
  { midi: 48, start: 7.5, duration: 2.0, velocity: 0.66 }, // C3
  { midi: 53, start: 7.8, duration: 1.7, velocity: 0.68 }, // F3
  { midi: 69, start: 7.2, duration: 0.85, velocity: 0.84 }, // A4
  { midi: 72, start: 8.1, duration: 0.55, velocity: 0.88 }, // C5
  { midi: 69, start: 8.7, duration: 0.4, velocity: 0.78 }, // A4
  { midi: 65, start: 9.1, duration: 0.45, velocity: 0.76 }, // F4

  // Measure 5 (9.6s - 12.0s): C major (C3-E3-G3 + melody G4-E4-C5-G4)
  { midi: 48, start: 9.6, duration: 1.15, velocity: 0.74 }, // C3
  { midi: 52, start: 9.6, duration: 1.15, velocity: 0.68 }, // E3
  { midi: 55, start: 9.6, duration: 1.15, velocity: 0.68 }, // G3
  { midi: 67, start: 9.6, duration: 0.55, velocity: 0.86 }, // G4
  { midi: 64, start: 10.2, duration: 0.55, velocity: 0.8 }, // E4
  { midi: 48, start: 10.8, duration: 1.15, velocity: 0.7 }, // C3
  { midi: 55, start: 10.8, duration: 1.15, velocity: 0.64 }, // G3
  { midi: 72, start: 10.8, duration: 0.55, velocity: 0.88 }, // C5
  { midi: 67, start: 11.4, duration: 0.55, velocity: 0.8 }, // G4

  // Measure 6 (12.0s - 14.4s): Dm7 -> G7 (D3-A3-C4 / G2-D3-F3 + F4-E4-D4)
  { midi: 50, start: 12.0, duration: 1.15, velocity: 0.72 }, // D3
  { midi: 57, start: 12.0, duration: 1.15, velocity: 0.66 }, // A3
  { midi: 65, start: 12.0, duration: 0.55, velocity: 0.84 }, // F4
  { midi: 64, start: 12.6, duration: 0.55, velocity: 0.8 }, // E4
  { midi: 43, start: 13.2, duration: 1.15, velocity: 0.76 }, // G2
  { midi: 50, start: 13.2, duration: 1.15, velocity: 0.66 }, // D3
  { midi: 53, start: 13.2, duration: 1.15, velocity: 0.65 }, // F3
  { midi: 62, start: 13.2, duration: 0.85, velocity: 0.84 }, // D4
  { midi: 67, start: 14.05, duration: 0.35, velocity: 0.78 }, // G4

  // Measure 7 (14.4s - 16.8s): Am -> F rising climax (A4-B4-C5-D5-E5)
  { midi: 45, start: 14.4, duration: 1.15, velocity: 0.75 }, // A2
  { midi: 52, start: 14.4, duration: 1.15, velocity: 0.66 }, // E3
  { midi: 69, start: 14.4, duration: 0.38, velocity: 0.82 }, // A4
  { midi: 71, start: 14.8, duration: 0.38, velocity: 0.84 }, // B4
  { midi: 72, start: 15.2, duration: 0.38, velocity: 0.86 }, // C5
  { midi: 41, start: 15.6, duration: 1.15, velocity: 0.76 }, // F2
  { midi: 48, start: 15.6, duration: 1.15, velocity: 0.68 }, // C3
  { midi: 74, start: 15.6, duration: 0.55, velocity: 0.88 }, // D5
  { midi: 76, start: 16.2, duration: 0.55, velocity: 0.9 }, // E5

  // Measure 8 (16.8s - 20.4s): C/G -> G7 -> final C major resolution chord
  { midi: 43, start: 16.8, duration: 1.4, velocity: 0.74 }, // G2
  { midi: 55, start: 16.8, duration: 1.4, velocity: 0.68 }, // G3
  { midi: 72, start: 16.8, duration: 0.65, velocity: 0.86 }, // C5
  { midi: 67, start: 17.5, duration: 0.65, velocity: 0.82 }, // G4
  { midi: 43, start: 18.2, duration: 0.75, velocity: 0.72 }, // G2
  { midi: 53, start: 18.2, duration: 0.75, velocity: 0.66 }, // F3
  { midi: 62, start: 18.2, duration: 0.38, velocity: 0.8 }, // D4
  { midi: 64, start: 18.6, duration: 0.38, velocity: 0.82 }, // E4
  // Final warm C major chord (19.0s - 20.5s)
  { midi: 36, start: 19.0, duration: 1.5, velocity: 0.76 }, // C2
  { midi: 48, start: 19.0, duration: 1.5, velocity: 0.78 }, // C3
  { midi: 55, start: 19.0, duration: 1.5, velocity: 0.72 }, // G3
  { midi: 60, start: 19.0, duration: 1.5, velocity: 0.82 }, // C4
  { midi: 64, start: 19.0, duration: 1.5, velocity: 0.84 }, // E4
  { midi: 67, start: 19.0, duration: 1.5, velocity: 0.85 }, // G4
  { midi: 72, start: 19.0, duration: 1.5, velocity: 0.88 }, // C5
];

export const SAMPLE_SONG: SongData = {
  id: 'sample-c-major-prelude',
  title: 'C Major Prelude (Sample)',
  notes: SAMPLE_NOTES,
  duration: 20.5,
};
