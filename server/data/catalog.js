// Note: Simplified arrangements — note timing and pitches should be verified by ear.

export const CATALOG_SONGS = [
  {
    id: 'twinkle-twinkle',
    title: 'Twinkle Twinkle Little Star',
    composer: 'Traditional / Mozart',
    difficulty: 'beginner',
    mood: 'happy',
    tempoBpm: 100,
    durationSec: 29,
    notes: [
      // Phrase 1: C C G G A A G(2)
      { midi: 48, start: 0.0, duration: 2.3, velocity: 0.7 },
      { midi: 60, start: 0.0, duration: 0.55, velocity: 0.8 },
      { midi: 60, start: 0.6, duration: 0.55, velocity: 0.8 },
      { midi: 67, start: 1.2, duration: 0.55, velocity: 0.84 },
      { midi: 67, start: 1.8, duration: 0.55, velocity: 0.84 },
      { midi: 53, start: 2.4, duration: 1.1, velocity: 0.7 },
      { midi: 69, start: 2.4, duration: 0.55, velocity: 0.85 },
      { midi: 69, start: 3.0, duration: 0.55, velocity: 0.85 },
      { midi: 48, start: 3.6, duration: 1.1, velocity: 0.72 },
      { midi: 67, start: 3.6, duration: 1.1, velocity: 0.82 },

      // Phrase 2: F F E E D D C(2)
      { midi: 53, start: 4.8, duration: 1.1, velocity: 0.7 },
      { midi: 65, start: 4.8, duration: 0.55, velocity: 0.8 },
      { midi: 65, start: 5.4, duration: 0.55, velocity: 0.8 },
      { midi: 48, start: 6.0, duration: 1.1, velocity: 0.7 },
      { midi: 64, start: 6.0, duration: 0.55, velocity: 0.8 },
      { midi: 64, start: 6.6, duration: 0.55, velocity: 0.8 },
      { midi: 55, start: 7.2, duration: 1.1, velocity: 0.72 },
      { midi: 62, start: 7.2, duration: 0.55, velocity: 0.8 },
      { midi: 62, start: 7.8, duration: 0.55, velocity: 0.8 },
      { midi: 48, start: 8.4, duration: 1.1, velocity: 0.74 },
      { midi: 60, start: 8.4, duration: 1.1, velocity: 0.82 },

      // Phrase 3: G G F F E E D(2)
      { midi: 48, start: 9.6, duration: 1.1, velocity: 0.7 },
      { midi: 67, start: 9.6, duration: 0.55, velocity: 0.82 },
      { midi: 67, start: 10.2, duration: 0.55, velocity: 0.82 },
      { midi: 53, start: 10.8, duration: 1.1, velocity: 0.7 },
      { midi: 65, start: 10.8, duration: 0.55, velocity: 0.8 },
      { midi: 65, start: 11.4, duration: 0.55, velocity: 0.8 },
      { midi: 48, start: 12.0, duration: 1.1, velocity: 0.7 },
      { midi: 64, start: 12.0, duration: 0.55, velocity: 0.8 },
      { midi: 64, start: 12.6, duration: 0.55, velocity: 0.8 },
      { midi: 55, start: 13.2, duration: 1.1, velocity: 0.72 },
      { midi: 62, start: 13.2, duration: 1.1, velocity: 0.8 },

      // Phrase 4: G G F F E E D(2)
      { midi: 48, start: 14.4, duration: 1.1, velocity: 0.7 },
      { midi: 67, start: 14.4, duration: 0.55, velocity: 0.82 },
      { midi: 67, start: 15.0, duration: 0.55, velocity: 0.82 },
      { midi: 53, start: 15.6, duration: 1.1, velocity: 0.7 },
      { midi: 65, start: 15.6, duration: 0.55, velocity: 0.8 },
      { midi: 65, start: 16.2, duration: 0.55, velocity: 0.8 },
      { midi: 48, start: 16.8, duration: 1.1, velocity: 0.7 },
      { midi: 64, start: 16.8, duration: 0.55, velocity: 0.8 },
      { midi: 64, start: 17.4, duration: 0.55, velocity: 0.8 },
      { midi: 55, start: 18.0, duration: 1.1, velocity: 0.72 },
      { midi: 62, start: 18.0, duration: 1.1, velocity: 0.8 },

      // Phrase 5: C C G G A A G(2)
      { midi: 48, start: 19.2, duration: 2.3, velocity: 0.72 },
      { midi: 60, start: 19.2, duration: 0.55, velocity: 0.8 },
      { midi: 60, start: 19.8, duration: 0.55, velocity: 0.8 },
      { midi: 67, start: 20.4, duration: 0.55, velocity: 0.84 },
      { midi: 67, start: 21.0, duration: 0.55, velocity: 0.84 },
      { midi: 53, start: 21.6, duration: 1.1, velocity: 0.7 },
      { midi: 69, start: 21.6, duration: 0.55, velocity: 0.85 },
      { midi: 69, start: 22.2, duration: 0.55, velocity: 0.85 },
      { midi: 48, start: 22.8, duration: 1.1, velocity: 0.72 },
      { midi: 67, start: 22.8, duration: 1.1, velocity: 0.82 },

      // Phrase 6: F F E E D D C(2)
      { midi: 53, start: 24.0, duration: 1.1, velocity: 0.7 },
      { midi: 65, start: 24.0, duration: 0.55, velocity: 0.8 },
      { midi: 65, start: 24.6, duration: 0.55, velocity: 0.8 },
      { midi: 48, start: 25.2, duration: 1.1, velocity: 0.7 },
      { midi: 64, start: 25.2, duration: 0.55, velocity: 0.8 },
      { midi: 64, start: 25.8, duration: 0.55, velocity: 0.8 },
      { midi: 55, start: 26.4, duration: 1.1, velocity: 0.72 },
      { midi: 62, start: 26.4, duration: 0.55, velocity: 0.8 },
      { midi: 62, start: 27.0, duration: 0.55, velocity: 0.8 },
      { midi: 48, start: 27.6, duration: 1.3, velocity: 0.76 },
      { midi: 55, start: 27.6, duration: 1.3, velocity: 0.7 },
      { midi: 60, start: 27.6, duration: 1.3, velocity: 0.85 },
    ],
  },
  {
    id: 'ode-to-joy',
    title: 'Ode to Joy',
    composer: 'Ludwig van Beethoven',
    difficulty: 'beginner',
    mood: 'happy',
    tempoBpm: 112,
    durationSec: 34,
    notes: [
      // Section A (1 beat = 0.53s)
      { midi: 48, start: 0.0, duration: 2.0, velocity: 0.72 },
      { midi: 64, start: 0.0, duration: 0.5, velocity: 0.82 },
      { midi: 64, start: 0.53, duration: 0.5, velocity: 0.8 },
      { midi: 65, start: 1.06, duration: 0.5, velocity: 0.82 },
      { midi: 67, start: 1.59, duration: 0.5, velocity: 0.85 },
      { midi: 55, start: 2.12, duration: 2.0, velocity: 0.72 },
      { midi: 67, start: 2.12, duration: 0.5, velocity: 0.85 },
      { midi: 65, start: 2.65, duration: 0.5, velocity: 0.82 },
      { midi: 64, start: 3.18, duration: 0.5, velocity: 0.8 },
      { midi: 62, start: 3.71, duration: 0.5, velocity: 0.78 },
      { midi: 48, start: 4.24, duration: 2.0, velocity: 0.72 },
      { midi: 60, start: 4.24, duration: 0.5, velocity: 0.8 },
      { midi: 60, start: 4.77, duration: 0.5, velocity: 0.78 },
      { midi: 62, start: 5.3, duration: 0.5, velocity: 0.8 },
      { midi: 64, start: 5.83, duration: 0.5, velocity: 0.82 },
      { midi: 48, start: 6.36, duration: 1.0, velocity: 0.7 },
      { midi: 64, start: 6.36, duration: 0.75, velocity: 0.84 },
      { midi: 62, start: 7.16, duration: 0.25, velocity: 0.78 },
      { midi: 55, start: 7.42, duration: 1.0, velocity: 0.72 },
      { midi: 62, start: 7.42, duration: 1.0, velocity: 0.82 },

      // Section A'
      { midi: 48, start: 8.48, duration: 2.0, velocity: 0.72 },
      { midi: 64, start: 8.48, duration: 0.5, velocity: 0.82 },
      { midi: 64, start: 9.01, duration: 0.5, velocity: 0.8 },
      { midi: 65, start: 9.54, duration: 0.5, velocity: 0.82 },
      { midi: 67, start: 10.07, duration: 0.5, velocity: 0.85 },
      { midi: 55, start: 10.6, duration: 2.0, velocity: 0.72 },
      { midi: 67, start: 10.6, duration: 0.5, velocity: 0.85 },
      { midi: 65, start: 11.13, duration: 0.5, velocity: 0.82 },
      { midi: 64, start: 11.66, duration: 0.5, velocity: 0.8 },
      { midi: 62, start: 12.19, duration: 0.5, velocity: 0.78 },
      { midi: 48, start: 12.72, duration: 2.0, velocity: 0.72 },
      { midi: 60, start: 12.72, duration: 0.5, velocity: 0.8 },
      { midi: 60, start: 13.25, duration: 0.5, velocity: 0.78 },
      { midi: 62, start: 13.78, duration: 0.5, velocity: 0.8 },
      { midi: 64, start: 14.31, duration: 0.5, velocity: 0.82 },
      { midi: 55, start: 14.84, duration: 1.0, velocity: 0.72 },
      { midi: 62, start: 14.84, duration: 0.75, velocity: 0.82 },
      { midi: 60, start: 15.64, duration: 0.25, velocity: 0.78 },
      { midi: 48, start: 15.9, duration: 1.0, velocity: 0.74 },
      { midi: 60, start: 15.9, duration: 1.0, velocity: 0.84 },

      // Section B (Bridge)
      { midi: 55, start: 16.96, duration: 2.0, velocity: 0.72 },
      { midi: 62, start: 16.96, duration: 0.5, velocity: 0.82 },
      { midi: 62, start: 17.49, duration: 0.5, velocity: 0.8 },
      { midi: 64, start: 18.02, duration: 0.5, velocity: 0.82 },
      { midi: 60, start: 18.55, duration: 0.5, velocity: 0.8 },
      { midi: 55, start: 19.08, duration: 2.0, velocity: 0.72 },
      { midi: 62, start: 19.08, duration: 0.5, velocity: 0.82 },
      { midi: 64, start: 19.61, duration: 0.25, velocity: 0.8 },
      { midi: 65, start: 19.88, duration: 0.25, velocity: 0.82 },
      { midi: 64, start: 20.14, duration: 0.5, velocity: 0.82 },
      { midi: 60, start: 20.67, duration: 0.5, velocity: 0.8 },
      { midi: 55, start: 21.2, duration: 2.0, velocity: 0.72 },
      { midi: 62, start: 21.2, duration: 0.5, velocity: 0.82 },
      { midi: 64, start: 21.73, duration: 0.25, velocity: 0.8 },
      { midi: 65, start: 22.0, duration: 0.25, velocity: 0.82 },
      { midi: 64, start: 22.26, duration: 0.5, velocity: 0.82 },
      { midi: 62, start: 22.79, duration: 0.5, velocity: 0.8 },
      { midi: 48, start: 23.32, duration: 1.0, velocity: 0.7 },
      { midi: 60, start: 23.32, duration: 0.5, velocity: 0.8 },
      { midi: 62, start: 23.85, duration: 0.5, velocity: 0.8 },
      { midi: 43, start: 24.38, duration: 1.0, velocity: 0.72 },
      { midi: 55, start: 24.38, duration: 1.0, velocity: 0.78 },

      // Final A'
      { midi: 48, start: 25.44, duration: 2.0, velocity: 0.74 },
      { midi: 64, start: 25.44, duration: 0.5, velocity: 0.84 },
      { midi: 64, start: 25.97, duration: 0.5, velocity: 0.82 },
      { midi: 65, start: 26.5, duration: 0.5, velocity: 0.84 },
      { midi: 67, start: 27.03, duration: 0.5, velocity: 0.86 },
      { midi: 55, start: 27.56, duration: 2.0, velocity: 0.74 },
      { midi: 67, start: 27.56, duration: 0.5, velocity: 0.86 },
      { midi: 65, start: 28.09, duration: 0.5, velocity: 0.84 },
      { midi: 64, start: 28.62, duration: 0.5, velocity: 0.82 },
      { midi: 62, start: 29.15, duration: 0.5, velocity: 0.8 },
      { midi: 48, start: 29.68, duration: 2.0, velocity: 0.74 },
      { midi: 60, start: 29.68, duration: 0.5, velocity: 0.82 },
      { midi: 60, start: 30.21, duration: 0.5, velocity: 0.8 },
      { midi: 62, start: 30.74, duration: 0.5, velocity: 0.82 },
      { midi: 64, start: 31.27, duration: 0.5, velocity: 0.84 },
      { midi: 55, start: 31.8, duration: 1.0, velocity: 0.74 },
      { midi: 62, start: 31.8, duration: 0.75, velocity: 0.84 },
      { midi: 60, start: 32.6, duration: 0.25, velocity: 0.8 },
      { midi: 48, start: 32.86, duration: 1.2, velocity: 0.78 },
      { midi: 52, start: 32.86, duration: 1.2, velocity: 0.72 },
      { midi: 60, start: 32.86, duration: 1.2, velocity: 0.88 },
    ],
  },
  {
    id: 'happy-birthday',
    title: 'Happy Birthday',
    composer: 'Traditional',
    difficulty: 'beginner',
    mood: 'happy',
    tempoBpm: 96,
    durationSec: 21,
    notes: [
      // Pickup G4 G4 | A4 G4 C5 B4
      { midi: 67, start: 0.0, duration: 0.42, velocity: 0.8 },
      { midi: 67, start: 0.46, duration: 0.16, velocity: 0.78 },
      { midi: 48, start: 0.65, duration: 1.8, velocity: 0.72 },
      { midi: 55, start: 0.65, duration: 1.8, velocity: 0.66 },
      { midi: 69, start: 0.65, duration: 0.58, velocity: 0.84 },
      { midi: 67, start: 1.27, duration: 0.58, velocity: 0.82 },
      { midi: 72, start: 1.9, duration: 0.58, velocity: 0.86 },
      { midi: 43, start: 2.52, duration: 1.8, velocity: 0.72 },
      { midi: 55, start: 2.52, duration: 1.8, velocity: 0.66 },
      { midi: 71, start: 2.52, duration: 1.15, velocity: 0.84 },

      // G4 G4 | A4 G4 D5 C5
      { midi: 67, start: 3.77, duration: 0.42, velocity: 0.8 },
      { midi: 67, start: 4.23, duration: 0.16, velocity: 0.78 },
      { midi: 43, start: 4.42, duration: 1.8, velocity: 0.72 },
      { midi: 55, start: 4.42, duration: 1.8, velocity: 0.66 },
      { midi: 69, start: 4.42, duration: 0.58, velocity: 0.84 },
      { midi: 67, start: 5.04, duration: 0.58, velocity: 0.82 },
      { midi: 74, start: 5.67, duration: 0.58, velocity: 0.88 },
      { midi: 48, start: 6.29, duration: 1.8, velocity: 0.74 },
      { midi: 55, start: 6.29, duration: 1.8, velocity: 0.68 },
      { midi: 72, start: 6.29, duration: 1.15, velocity: 0.86 },

      // G4 G4 | G5 E5 C5 B4 A4
      { midi: 67, start: 7.54, duration: 0.42, velocity: 0.8 },
      { midi: 67, start: 8.0, duration: 0.16, velocity: 0.78 },
      { midi: 48, start: 8.19, duration: 1.8, velocity: 0.74 },
      { midi: 52, start: 8.19, duration: 1.8, velocity: 0.68 },
      { midi: 79, start: 8.19, duration: 0.58, velocity: 0.9 },
      { midi: 76, start: 8.81, duration: 0.58, velocity: 0.86 },
      { midi: 72, start: 9.44, duration: 0.58, velocity: 0.84 },
      { midi: 41, start: 10.06, duration: 1.8, velocity: 0.74 },
      { midi: 53, start: 10.06, duration: 1.8, velocity: 0.68 },
      { midi: 71, start: 10.06, duration: 0.58, velocity: 0.82 },
      { midi: 69, start: 10.69, duration: 0.9, velocity: 0.84 },

      // F5 F5 | E5 C5 D5 C5
      { midi: 77, start: 11.7, duration: 0.42, velocity: 0.86 },
      { midi: 77, start: 12.16, duration: 0.16, velocity: 0.84 },
      { midi: 48, start: 12.35, duration: 1.2, velocity: 0.74 },
      { midi: 76, start: 12.35, duration: 0.58, velocity: 0.85 },
      { midi: 72, start: 12.97, duration: 0.58, velocity: 0.84 },
      { midi: 55, start: 13.6, duration: 0.6, velocity: 0.74 },
      { midi: 74, start: 13.6, duration: 0.58, velocity: 0.86 },
      { midi: 48, start: 14.22, duration: 1.6, velocity: 0.76 },
      { midi: 55, start: 14.22, duration: 1.6, velocity: 0.7 },
      { midi: 72, start: 14.22, duration: 1.5, velocity: 0.88 },

      // Gentle repeat of final phrase for full ~21s practice flow
      { midi: 77, start: 16.1, duration: 0.42, velocity: 0.84 },
      { midi: 77, start: 16.56, duration: 0.16, velocity: 0.82 },
      { midi: 48, start: 16.75, duration: 1.2, velocity: 0.74 },
      { midi: 76, start: 16.75, duration: 0.58, velocity: 0.85 },
      { midi: 72, start: 17.37, duration: 0.58, velocity: 0.84 },
      { midi: 55, start: 18.0, duration: 0.6, velocity: 0.74 },
      { midi: 74, start: 18.0, duration: 0.58, velocity: 0.86 },
      { midi: 48, start: 18.62, duration: 2.0, velocity: 0.78 },
      { midi: 52, start: 18.62, duration: 2.0, velocity: 0.72 },
      { midi: 55, start: 18.62, duration: 2.0, velocity: 0.72 },
      { midi: 60, start: 18.62, duration: 2.0, velocity: 0.8 },
      { midi: 72, start: 18.62, duration: 2.0, velocity: 0.88 },
    ],
  },
  {
    id: 'prelude-in-c',
    title: 'Prelude in C Major (BWV 846)',
    composer: 'J.S. Bach',
    difficulty: 'easy',
    mood: 'calm',
    tempoBpm: 76,
    durationSec: 27,
    notes: (() => {
      // Iconic 8-note arpeggio figure repeated twice per measure
      const step = 0.2;
      const measures = [
        [60, 64, 67, 72, 76, 67, 72, 76], // C
        [60, 62, 69, 74, 77, 69, 74, 77], // Dm7/C
        [59, 62, 67, 74, 77, 67, 74, 77], // G7/B
        [60, 64, 67, 72, 76, 67, 72, 76], // C
        [60, 64, 69, 76, 81, 69, 76, 81], // Am/C
        [60, 62, 66, 69, 74, 66, 69, 74], // D7/C
        [59, 62, 67, 74, 79, 67, 74, 79], // G/B
        [59, 60, 64, 67, 72, 64, 67, 72], // Cmaj7/B
      ];
      const out = [];
      measures.forEach((pattern, mIdx) => {
        const mStart = mIdx * 3.2;
        for (let half = 0; half < 2; half++) {
          const hStart = mStart + half * 1.6;
          // Hold bass & second note like Bach's score
          out.push({ midi: pattern[0], start: hStart, duration: 1.55, velocity: 0.72 });
          out.push({ midi: pattern[1], start: hStart + step, duration: 1.35, velocity: 0.74 });
          for (let i = 2; i < pattern.length; i++) {
            out.push({
              midi: pattern[i],
              start: Number((hStart + i * step).toFixed(2)),
              duration: 0.35,
              velocity: 0.78 + (i % 3 === 0 ? 0.06 : 0),
            });
          }
        }
      });
      // Final resolving C major chord
      const endStart = measures.length * 3.2;
      [48, 60, 64, 67, 72].forEach((m) => {
        out.push({ midi: m, start: endStart, duration: 1.6, velocity: 0.8 });
      });
      return out;
    })(),
  },
  {
    id: 'fur-elise',
    title: 'Für Elise (Opening)',
    composer: 'Ludwig van Beethoven',
    difficulty: 'easy',
    mood: 'sad',
    tempoBpm: 118,
    durationSec: 24,
    notes: [
      // Motif 1
      { midi: 76, start: 0.0, duration: 0.25, velocity: 0.82 },
      { midi: 75, start: 0.28, duration: 0.25, velocity: 0.8 },
      { midi: 76, start: 0.56, duration: 0.25, velocity: 0.82 },
      { midi: 75, start: 0.84, duration: 0.25, velocity: 0.8 },
      { midi: 76, start: 1.12, duration: 0.25, velocity: 0.84 },
      { midi: 71, start: 1.4, duration: 0.25, velocity: 0.8 },
      { midi: 74, start: 1.68, duration: 0.25, velocity: 0.82 },
      { midi: 72, start: 1.96, duration: 0.25, velocity: 0.8 },
      { midi: 45, start: 2.24, duration: 0.9, velocity: 0.7 },
      { midi: 52, start: 2.52, duration: 0.65, velocity: 0.65 },
      { midi: 57, start: 2.8, duration: 0.4, velocity: 0.68 },
      { midi: 69, start: 2.24, duration: 0.55, velocity: 0.85 },

      // Pickup C4 E4 A4 -> B4
      { midi: 60, start: 3.08, duration: 0.25, velocity: 0.76 },
      { midi: 64, start: 3.36, duration: 0.25, velocity: 0.78 },
      { midi: 69, start: 3.64, duration: 0.25, velocity: 0.82 },
      { midi: 40, start: 3.92, duration: 0.9, velocity: 0.7 },
      { midi: 52, start: 4.2, duration: 0.65, velocity: 0.65 },
      { midi: 56, start: 4.48, duration: 0.4, velocity: 0.68 },
      { midi: 71, start: 3.92, duration: 0.55, velocity: 0.85 },

      // Pickup E4 G#4 B4 -> C5
      { midi: 64, start: 4.76, duration: 0.25, velocity: 0.76 },
      { midi: 68, start: 5.04, duration: 0.25, velocity: 0.78 },
      { midi: 71, start: 5.32, duration: 0.25, velocity: 0.82 },
      { midi: 45, start: 5.6, duration: 0.9, velocity: 0.7 },
      { midi: 52, start: 5.88, duration: 0.65, velocity: 0.65 },
      { midi: 57, start: 6.16, duration: 0.4, velocity: 0.68 },
      { midi: 72, start: 5.6, duration: 0.55, velocity: 0.86 },

      // Repeat Motif -> E4 C5 B4 -> A4
      { midi: 64, start: 6.44, duration: 0.25, velocity: 0.76 },
      { midi: 76, start: 6.72, duration: 0.25, velocity: 0.82 },
      { midi: 75, start: 7.0, duration: 0.25, velocity: 0.8 },
      { midi: 76, start: 7.28, duration: 0.25, velocity: 0.82 },
      { midi: 75, start: 7.56, duration: 0.25, velocity: 0.8 },
      { midi: 76, start: 7.84, duration: 0.25, velocity: 0.84 },
      { midi: 71, start: 8.12, duration: 0.25, velocity: 0.8 },
      { midi: 74, start: 8.4, duration: 0.25, velocity: 0.82 },
      { midi: 72, start: 8.68, duration: 0.25, velocity: 0.8 },
      { midi: 45, start: 8.96, duration: 0.9, velocity: 0.7 },
      { midi: 52, start: 9.24, duration: 0.65, velocity: 0.65 },
      { midi: 57, start: 9.52, duration: 0.4, velocity: 0.68 },
      { midi: 69, start: 8.96, duration: 0.55, velocity: 0.85 },

      { midi: 60, start: 9.8, duration: 0.25, velocity: 0.76 },
      { midi: 64, start: 10.08, duration: 0.25, velocity: 0.78 },
      { midi: 69, start: 10.36, duration: 0.25, velocity: 0.82 },
      { midi: 40, start: 10.64, duration: 0.9, velocity: 0.7 },
      { midi: 52, start: 10.92, duration: 0.65, velocity: 0.65 },
      { midi: 56, start: 11.2, duration: 0.4, velocity: 0.68 },
      { midi: 71, start: 10.64, duration: 0.55, velocity: 0.84 },

      { midi: 64, start: 11.48, duration: 0.25, velocity: 0.76 },
      { midi: 72, start: 11.76, duration: 0.25, velocity: 0.84 },
      { midi: 71, start: 12.04, duration: 0.25, velocity: 0.82 },
      { midi: 45, start: 12.32, duration: 0.9, velocity: 0.72 },
      { midi: 52, start: 12.6, duration: 0.65, velocity: 0.66 },
      { midi: 57, start: 12.88, duration: 0.4, velocity: 0.68 },
      { midi: 69, start: 12.32, duration: 0.55, velocity: 0.86 },

      // B Section (B4 C5 D5 -> E5)
      { midi: 71, start: 13.16, duration: 0.25, velocity: 0.78 },
      { midi: 72, start: 13.44, duration: 0.25, velocity: 0.8 },
      { midi: 74, start: 13.72, duration: 0.25, velocity: 0.82 },
      { midi: 48, start: 14.0, duration: 0.9, velocity: 0.7 },
      { midi: 55, start: 14.28, duration: 0.65, velocity: 0.65 },
      { midi: 76, start: 14.0, duration: 0.65, velocity: 0.86 },
      { midi: 67, start: 14.84, duration: 0.25, velocity: 0.76 },
      { midi: 77, start: 15.12, duration: 0.25, velocity: 0.84 },
      { midi: 76, start: 15.4, duration: 0.25, velocity: 0.82 },
      { midi: 43, start: 15.68, duration: 0.9, velocity: 0.7 },
      { midi: 55, start: 15.96, duration: 0.65, velocity: 0.65 },
      { midi: 74, start: 15.68, duration: 0.65, velocity: 0.84 },

      { midi: 65, start: 16.52, duration: 0.25, velocity: 0.76 },
      { midi: 76, start: 16.8, duration: 0.25, velocity: 0.84 },
      { midi: 74, start: 17.08, duration: 0.25, velocity: 0.82 },
      { midi: 45, start: 17.36, duration: 0.9, velocity: 0.7 },
      { midi: 52, start: 17.64, duration: 0.65, velocity: 0.65 },
      { midi: 72, start: 17.36, duration: 0.65, velocity: 0.84 },
      { midi: 64, start: 18.2, duration: 0.25, velocity: 0.76 },
      { midi: 74, start: 18.48, duration: 0.25, velocity: 0.82 },
      { midi: 72, start: 18.76, duration: 0.25, velocity: 0.8 },
      { midi: 40, start: 19.04, duration: 0.9, velocity: 0.7 },
      { midi: 52, start: 19.32, duration: 0.65, velocity: 0.65 },
      { midi: 71, start: 19.04, duration: 0.75, velocity: 0.82 },

      // Return to opening motif & resolve on A4
      { midi: 76, start: 20.16, duration: 0.25, velocity: 0.82 },
      { midi: 75, start: 20.44, duration: 0.25, velocity: 0.8 },
      { midi: 76, start: 20.72, duration: 0.25, velocity: 0.82 },
      { midi: 75, start: 21.0, duration: 0.25, velocity: 0.8 },
      { midi: 76, start: 21.28, duration: 0.25, velocity: 0.84 },
      { midi: 71, start: 21.56, duration: 0.25, velocity: 0.8 },
      { midi: 74, start: 21.84, duration: 0.25, velocity: 0.82 },
      { midi: 72, start: 22.12, duration: 0.25, velocity: 0.8 },
      { midi: 45, start: 22.4, duration: 1.5, velocity: 0.74 },
      { midi: 52, start: 22.4, duration: 1.5, velocity: 0.68 },
      { midi: 69, start: 22.4, duration: 1.5, velocity: 0.86 },
    ],
  },
  {
    id: 'canon-in-d',
    title: 'Canon in D (Simplified)',
    composer: 'Johann Pachelbel',
    difficulty: 'easy',
    mood: 'calm',
    tempoBpm: 72,
    durationSec: 27,
    notes: [
      // Progression: D - A - Bm - F#m - G - D - G - A (1 beat = 0.83s, 2 beats per chord)
      // Cycle 1: Quarter-note melody (F#5 E5 D5 C#5 B4 A4 B4 C#5)
      { midi: 50, start: 0.0, duration: 1.6, velocity: 0.72 },
      { midi: 57, start: 0.4, duration: 1.2, velocity: 0.66 },
      { midi: 78, start: 0.0, duration: 1.5, velocity: 0.82 },
      { midi: 45, start: 1.66, duration: 1.6, velocity: 0.72 },
      { midi: 52, start: 2.06, duration: 1.2, velocity: 0.66 },
      { midi: 76, start: 1.66, duration: 1.5, velocity: 0.8 },
      { midi: 47, start: 3.32, duration: 1.6, velocity: 0.72 },
      { midi: 54, start: 3.72, duration: 1.2, velocity: 0.66 },
      { midi: 74, start: 3.32, duration: 1.5, velocity: 0.82 },
      { midi: 42, start: 4.98, duration: 1.6, velocity: 0.72 },
      { midi: 49, start: 5.38, duration: 1.2, velocity: 0.66 },
      { midi: 73, start: 4.98, duration: 1.5, velocity: 0.8 },
      { midi: 43, start: 6.64, duration: 1.6, velocity: 0.72 },
      { midi: 50, start: 7.04, duration: 1.2, velocity: 0.66 },
      { midi: 71, start: 6.64, duration: 1.5, velocity: 0.8 },
      { midi: 38, start: 8.3, duration: 1.6, velocity: 0.72 },
      { midi: 45, start: 8.7, duration: 1.2, velocity: 0.66 },
      { midi: 69, start: 8.3, duration: 1.5, velocity: 0.78 },
      { midi: 43, start: 9.96, duration: 1.6, velocity: 0.72 },
      { midi: 50, start: 10.36, duration: 1.2, velocity: 0.66 },
      { midi: 71, start: 9.96, duration: 1.5, velocity: 0.8 },
      { midi: 45, start: 11.62, duration: 1.6, velocity: 0.72 },
      { midi: 52, start: 12.02, duration: 1.2, velocity: 0.66 },
      { midi: 73, start: 11.62, duration: 1.5, velocity: 0.82 },

      // Cycle 2: Classic flowing eighth-note melody
      { midi: 50, start: 13.28, duration: 1.6, velocity: 0.74 },
      { midi: 74, start: 13.28, duration: 0.38, velocity: 0.82 },
      { midi: 78, start: 13.7, duration: 0.38, velocity: 0.84 },
      { midi: 81, start: 14.11, duration: 0.38, velocity: 0.86 },
      { midi: 79, start: 14.53, duration: 0.38, velocity: 0.82 },
      { midi: 45, start: 14.94, duration: 1.6, velocity: 0.74 },
      { midi: 78, start: 14.94, duration: 0.38, velocity: 0.84 },
      { midi: 74, start: 15.36, duration: 0.38, velocity: 0.8 },
      { midi: 78, start: 15.77, duration: 0.38, velocity: 0.84 },
      { midi: 76, start: 16.19, duration: 0.38, velocity: 0.82 },
      { midi: 47, start: 16.6, duration: 1.6, velocity: 0.74 },
      { midi: 74, start: 16.6, duration: 0.38, velocity: 0.82 },
      { midi: 71, start: 17.02, duration: 0.38, velocity: 0.78 },
      { midi: 74, start: 17.43, duration: 0.38, velocity: 0.82 },
      { midi: 81, start: 17.85, duration: 0.38, velocity: 0.86 },
      { midi: 42, start: 18.26, duration: 1.6, velocity: 0.74 },
      { midi: 79, start: 18.26, duration: 0.38, velocity: 0.84 },
      { midi: 83, start: 18.68, duration: 0.38, velocity: 0.88 },
      { midi: 81, start: 19.09, duration: 0.38, velocity: 0.86 },
      { midi: 79, start: 19.51, duration: 0.38, velocity: 0.84 },
      { midi: 43, start: 19.92, duration: 1.6, velocity: 0.74 },
      { midi: 78, start: 19.92, duration: 0.38, velocity: 0.84 },
      { midi: 74, start: 20.34, duration: 0.38, velocity: 0.8 },
      { midi: 76, start: 20.75, duration: 0.38, velocity: 0.82 },
      { midi: 73, start: 21.17, duration: 0.38, velocity: 0.8 },
      { midi: 38, start: 21.58, duration: 1.6, velocity: 0.74 },
      { midi: 74, start: 21.58, duration: 0.78, velocity: 0.84 },
      { midi: 78, start: 22.41, duration: 0.78, velocity: 0.84 },
      { midi: 43, start: 23.24, duration: 1.6, velocity: 0.74 },
      { midi: 79, start: 23.24, duration: 0.78, velocity: 0.84 },
      { midi: 76, start: 24.07, duration: 0.78, velocity: 0.82 },
      { midi: 50, start: 24.9, duration: 2.0, velocity: 0.78 },
      { midi: 57, start: 24.9, duration: 2.0, velocity: 0.72 },
      { midi: 66, start: 24.9, duration: 2.0, velocity: 0.82 },
      { midi: 74, start: 24.9, duration: 2.0, velocity: 0.86 },
    ],
  },
  {
    id: 'gymnopedie-1',
    title: 'Gymnopédie No. 1 (Opening)',
    composer: 'Erik Satie',
    difficulty: 'easy',
    mood: 'calm',
    tempoBpm: 72,
    durationSec: 30,
    notes: (() => {
      // 3/4 waltz bars (1 beat = 0.83s, 1 bar = 2.49s)
      const beat = 0.83;
      const bar = beat * 3;
      const out = [];
      const addGmaj7Bar = (b) => {
        const t = b * bar;
        out.push({ midi: 43, start: t, duration: 2.35, velocity: 0.66 });
        out.push({ midi: 59, start: t + beat, duration: 1.5, velocity: 0.6 });
        out.push({ midi: 62, start: t + beat, duration: 1.5, velocity: 0.62 });
        out.push({ midi: 66, start: t + beat, duration: 1.5, velocity: 0.64 });
      };
      const addDmaj7Bar = (b) => {
        const t = b * bar;
        out.push({ midi: 38, start: t, duration: 2.35, velocity: 0.66 });
        out.push({ midi: 57, start: t + beat, duration: 1.5, velocity: 0.6 });
        out.push({ midi: 61, start: t + beat, duration: 1.5, velocity: 0.62 });
        out.push({ midi: 66, start: t + beat, duration: 1.5, velocity: 0.64 });
      };

      // Bars 0-3: Intro chords
      addGmaj7Bar(0);
      addDmaj7Bar(1);
      addGmaj7Bar(2);
      addDmaj7Bar(3);

      // Bar 4: F#5 A5
      addGmaj7Bar(4);
      out.push({ midi: 78, start: 4 * bar + beat, duration: 0.8, velocity: 0.8 });
      out.push({ midi: 81, start: 4 * bar + 2 * beat, duration: 0.8, velocity: 0.82 });

      // Bar 5: G5 F#5 C#5
      addDmaj7Bar(5);
      out.push({ midi: 79, start: 5 * bar, duration: 0.8, velocity: 0.82 });
      out.push({ midi: 78, start: 5 * bar + beat, duration: 0.8, velocity: 0.8 });
      out.push({ midi: 73, start: 5 * bar + 2 * beat, duration: 0.8, velocity: 0.78 });

      // Bar 6: B4 C#5 D5
      addGmaj7Bar(6);
      out.push({ midi: 71, start: 6 * bar, duration: 0.8, velocity: 0.78 });
      out.push({ midi: 73, start: 6 * bar + beat, duration: 0.8, velocity: 0.8 });
      out.push({ midi: 74, start: 6 * bar + 2 * beat, duration: 0.8, velocity: 0.82 });

      // Bar 7: A4(3)
      addDmaj7Bar(7);
      out.push({ midi: 69, start: 7 * bar, duration: 2.35, velocity: 0.8 });

      // Bar 8-9: F#4(6 beats)
      addGmaj7Bar(8);
      out.push({ midi: 66, start: 8 * bar, duration: 4.7, velocity: 0.78 });
      addDmaj7Bar(9);

      // Bar 10-11: Repeat F#5 A5 -> G5 F#5 C#5 -> resolve D
      addGmaj7Bar(10);
      out.push({ midi: 78, start: 10 * bar + beat, duration: 0.8, velocity: 0.8 });
      out.push({ midi: 81, start: 10 * bar + 2 * beat, duration: 0.8, velocity: 0.82 });
      addDmaj7Bar(11);
      out.push({ midi: 79, start: 11 * bar, duration: 0.8, velocity: 0.82 });
      out.push({ midi: 78, start: 11 * bar + beat, duration: 1.5, velocity: 0.8 });

      return out;
    })(),
  },
  {
    id: 'clair-de-lune',
    title: 'Clair de Lune (Opening)',
    composer: 'Claude Debussy',
    difficulty: 'intermediate',
    mood: 'calm',
    tempoBpm: 66,
    durationSec: 29,
    notes: [
      // Db major serene opening (F4+Ab4 -> F5 -> Db5 -> Eb5 Db5 Eb5 -> C5...)
      { midi: 49, start: 0.0, duration: 3.5, velocity: 0.64 }, // Db3
      { midi: 65, start: 0.3, duration: 3.0, velocity: 0.7 }, // F4
      { midi: 68, start: 0.3, duration: 3.0, velocity: 0.72 }, // Ab4
      { midi: 77, start: 1.2, duration: 1.4, velocity: 0.82 }, // F5
      { midi: 73, start: 2.6, duration: 1.0, velocity: 0.8 }, // Db5

      { midi: 56, start: 3.6, duration: 3.4, velocity: 0.64 }, // Ab3
      { midi: 63, start: 3.6, duration: 3.2, velocity: 0.68 }, // Eb4
      { midi: 66, start: 3.6, duration: 3.2, velocity: 0.68 }, // Gb4
      { midi: 75, start: 3.6, duration: 0.4, velocity: 0.8 }, // Eb5
      { midi: 73, start: 4.0, duration: 0.4, velocity: 0.78 }, // Db5
      { midi: 75, start: 4.4, duration: 0.45, velocity: 0.8 }, // Eb5
      { midi: 72, start: 4.9, duration: 2.1, velocity: 0.8 }, // C5

      { midi: 53, start: 7.2, duration: 3.4, velocity: 0.64 }, // F3
      { midi: 61, start: 7.2, duration: 3.2, velocity: 0.68 }, // Db4
      { midi: 65, start: 7.2, duration: 3.2, velocity: 0.68 }, // F4
      { midi: 73, start: 7.2, duration: 0.4, velocity: 0.8 }, // Db5
      { midi: 72, start: 7.6, duration: 0.4, velocity: 0.78 }, // C5
      { midi: 73, start: 8.0, duration: 0.45, velocity: 0.8 }, // Db5
      { midi: 70, start: 8.5, duration: 2.1, velocity: 0.78 }, // Bb4

      { midi: 51, start: 10.8, duration: 3.4, velocity: 0.64 }, // Eb3
      { midi: 60, start: 10.8, duration: 3.2, velocity: 0.68 }, // C4
      { midi: 63, start: 10.8, duration: 3.2, velocity: 0.68 }, // Eb4
      { midi: 72, start: 10.8, duration: 0.4, velocity: 0.78 }, // C5
      { midi: 70, start: 11.2, duration: 0.4, velocity: 0.76 }, // Bb4
      { midi: 72, start: 11.6, duration: 0.45, velocity: 0.78 }, // C5
      { midi: 68, start: 12.1, duration: 2.1, velocity: 0.78 }, // Ab4

      { midi: 49, start: 14.4, duration: 3.4, velocity: 0.64 }, // Db3
      { midi: 58, start: 14.4, duration: 3.2, velocity: 0.66 }, // Bb3
      { midi: 61, start: 14.4, duration: 3.2, velocity: 0.66 }, // Db4
      { midi: 70, start: 14.4, duration: 0.4, velocity: 0.78 }, // Bb4
      { midi: 68, start: 14.8, duration: 0.4, velocity: 0.76 }, // Ab4
      { midi: 70, start: 15.2, duration: 0.45, velocity: 0.78 }, // Bb4
      { midi: 66, start: 15.7, duration: 2.1, velocity: 0.78 }, // Gb4

      { midi: 44, start: 18.0, duration: 3.6, velocity: 0.64 }, // Ab2
      { midi: 56, start: 18.0, duration: 3.5, velocity: 0.66 }, // Ab3
      { midi: 60, start: 18.0, duration: 3.5, velocity: 0.66 }, // C4
      { midi: 68, start: 18.0, duration: 0.45, velocity: 0.78 }, // Ab4
      { midi: 66, start: 18.45, duration: 0.45, velocity: 0.76 }, // Gb4
      { midi: 68, start: 18.9, duration: 0.45, velocity: 0.78 }, // Ab4
      { midi: 65, start: 19.4, duration: 2.2, velocity: 0.78 }, // F4

      // Gentle return & Db resolution
      { midi: 49, start: 21.8, duration: 3.2, velocity: 0.66 },
      { midi: 65, start: 22.0, duration: 3.0, velocity: 0.72 },
      { midi: 68, start: 22.0, duration: 3.0, velocity: 0.72 },
      { midi: 77, start: 22.8, duration: 1.5, velocity: 0.84 },
      { midi: 73, start: 24.4, duration: 1.3, velocity: 0.8 },
      { midi: 49, start: 25.8, duration: 3.0, velocity: 0.72 },
      { midi: 56, start: 25.8, duration: 3.0, velocity: 0.68 },
      { midi: 61, start: 25.8, duration: 3.0, velocity: 0.74 },
      { midi: 65, start: 25.8, duration: 3.0, velocity: 0.76 },
      { midi: 73, start: 25.8, duration: 3.0, velocity: 0.82 },
    ],
  },
  {
    id: 'moonlight-sonata',
    title: 'Moonlight Sonata (1st Mvt Opening)',
    composer: 'Ludwig van Beethoven',
    difficulty: 'intermediate',
    mood: 'dramatic',
    tempoBpm: 60,
    durationSec: 28,
    notes: (() => {
      // C# minor triplets (3 notes per beat = 0.333s per triplet note, 1 bar = 4s)
      const tStep = 0.333;
      const out = [];
      const addTriplets = (startSec, patterns) => {
        patterns.forEach((triad, beatIdx) => {
          const bStart = startSec + beatIdx * 1.0;
          triad.forEach((midi, i) => {
            out.push({
              midi,
              start: Number((bStart + i * tStep).toFixed(3)),
              duration: 0.32,
              velocity: 0.64 + (i === 2 ? 0.06 : 0),
            });
          });
        });
      };

      // M1: C#m
      out.push({ midi: 37, start: 0.0, duration: 3.9, velocity: 0.72 });
      out.push({ midi: 49, start: 0.0, duration: 3.9, velocity: 0.74 });
      addTriplets(0.0, [
        [56, 61, 64],
        [56, 61, 64],
        [56, 61, 64],
        [56, 61, 64],
      ]);

      // M2: C#m/B
      out.push({ midi: 35, start: 4.0, duration: 3.9, velocity: 0.72 });
      out.push({ midi: 47, start: 4.0, duration: 3.9, velocity: 0.74 });
      addTriplets(4.0, [
        [56, 61, 64],
        [56, 61, 64],
        [56, 61, 64],
        [56, 61, 64],
      ]);

      // M3: A major -> D major/A (Neapolitan color)
      out.push({ midi: 33, start: 8.0, duration: 1.95, velocity: 0.72 });
      out.push({ midi: 45, start: 8.0, duration: 1.95, velocity: 0.74 });
      out.push({ midi: 30, start: 10.0, duration: 1.95, velocity: 0.72 });
      out.push({ midi: 42, start: 10.0, duration: 1.95, velocity: 0.74 });
      addTriplets(8.0, [
        [57, 61, 64],
        [57, 61, 64],
        [57, 62, 66],
        [57, 62, 66],
      ]);

      // M4: G#7 -> C#m cadence
      out.push({ midi: 32, start: 12.0, duration: 3.9, velocity: 0.72 });
      out.push({ midi: 44, start: 12.0, duration: 3.9, velocity: 0.74 });
      addTriplets(12.0, [
        [56, 60, 66],
        [56, 61, 64],
        [56, 61, 63],
        [54, 60, 63],
      ]);

      // M5: Melody enters (G#4 dotted + G#4)
      out.push({ midi: 37, start: 16.0, duration: 3.9, velocity: 0.74 });
      out.push({ midi: 49, start: 16.0, duration: 3.9, velocity: 0.76 });
      addTriplets(16.0, [
        [56, 61, 64],
        [56, 61, 64],
        [56, 61, 64],
        [56, 61, 64],
      ]);
      out.push({ midi: 68, start: 19.0, duration: 0.72, velocity: 0.86 });
      out.push({ midi: 68, start: 19.75, duration: 0.24, velocity: 0.82 });

      // M6: G#4 sustained over G# bass -> A4
      out.push({ midi: 32, start: 20.0, duration: 3.9, velocity: 0.74 });
      out.push({ midi: 44, start: 20.0, duration: 3.9, velocity: 0.76 });
      addTriplets(20.0, [
        [56, 60, 63],
        [56, 60, 63],
        [56, 60, 63],
        [56, 60, 63],
      ]);
      out.push({ midi: 68, start: 20.0, duration: 2.9, velocity: 0.88 });
      out.push({ midi: 68, start: 23.0, duration: 0.72, velocity: 0.84 });
      out.push({ midi: 68, start: 23.75, duration: 0.24, velocity: 0.82 });

      // M7: A4 -> G#4 -> F#4 -> E4 resolution
      out.push({ midi: 37, start: 24.0, duration: 3.9, velocity: 0.76 });
      out.push({ midi: 49, start: 24.0, duration: 3.9, velocity: 0.78 });
      addTriplets(24.0, [
        [57, 61, 64],
        [57, 61, 64],
        [56, 61, 64],
        [56, 61, 64],
      ]);
      out.push({ midi: 69, start: 24.0, duration: 1.9, velocity: 0.88 });
      out.push({ midi: 68, start: 26.0, duration: 1.9, velocity: 0.86 });

      return out;
    })(),
  },
  {
    id: 'gnossienne-1',
    title: 'Gnossienne No. 1 (Opening)',
    composer: 'Erik Satie',
    difficulty: 'intermediate',
    mood: 'sad',
    tempoBpm: 74,
    durationSec: 27,
    notes: (() => {
      // 4/4 hypnotic Fm ostinato (1 beat = 0.81s, 1 bar = 3.24s)
      const beat = 0.81;
      const bar = beat * 4;
      const out = [];
      const addFmBar = (b) => {
        const t = b * bar;
        out.push({ midi: 41, start: t, duration: 0.75, velocity: 0.72 });
        [beat, beat * 2, beat * 3].forEach((offset, idx) => {
          const vel = idx === 1 ? 0.64 : 0.62;
          out.push({ midi: 48, start: t + offset, duration: 0.65, velocity: vel });
          out.push({ midi: 53, start: t + offset, duration: 0.65, velocity: vel });
          out.push({ midi: 56, start: t + offset, duration: 0.65, velocity: vel });
        });
      };
      const addCBar = (b) => {
        const t = b * bar;
        out.push({ midi: 36, start: t, duration: 0.75, velocity: 0.72 });
        [beat, beat * 2, beat * 3].forEach((offset, idx) => {
          const vel = idx === 1 ? 0.64 : 0.62;
          out.push({ midi: 43, start: t + offset, duration: 0.65, velocity: vel });
          out.push({ midi: 48, start: t + offset, duration: 0.65, velocity: vel });
          out.push({ midi: 52, start: t + offset, duration: 0.65, velocity: vel });
        });
      };

      // Bar 0: C4 -> F4 Ab4 G4
      addFmBar(0);
      out.push({ midi: 60, start: 0.0, duration: 0.78, velocity: 0.82 });
      out.push({ midi: 65, start: beat, duration: 0.78, velocity: 0.84 });
      out.push({ midi: 68, start: beat * 2, duration: 0.78, velocity: 0.86 });
      out.push({ midi: 67, start: beat * 3, duration: 0.78, velocity: 0.82 });

      // Bar 1: F4 E4 F4 G4
      addFmBar(1);
      out.push({ midi: 65, start: bar, duration: 0.78, velocity: 0.82 });
      out.push({ midi: 64, start: bar + beat, duration: 0.78, velocity: 0.8 });
      out.push({ midi: 65, start: bar + beat * 2, duration: 0.78, velocity: 0.82 });
      out.push({ midi: 67, start: bar + beat * 3, duration: 0.78, velocity: 0.84 });

      // Bar 2: Ab4 G4 F4 E4
      addFmBar(2);
      out.push({ midi: 68, start: bar * 2, duration: 0.78, velocity: 0.85 });
      out.push({ midi: 67, start: bar * 2 + beat, duration: 0.78, velocity: 0.82 });
      out.push({ midi: 65, start: bar * 2 + beat * 2, duration: 0.78, velocity: 0.8 });
      out.push({ midi: 64, start: bar * 2 + beat * 3, duration: 0.78, velocity: 0.78 });

      // Bar 3: F4 held
      addFmBar(3);
      out.push({ midi: 65, start: bar * 3, duration: 2.9, velocity: 0.82 });

      // Bar 4: C4 F4 Ab4 G4
      addFmBar(4);
      out.push({ midi: 60, start: bar * 4, duration: 0.78, velocity: 0.82 });
      out.push({ midi: 65, start: bar * 4 + beat, duration: 0.78, velocity: 0.84 });
      out.push({ midi: 68, start: bar * 4 + beat * 2, duration: 0.78, velocity: 0.86 });
      out.push({ midi: 67, start: bar * 4 + beat * 3, duration: 0.78, velocity: 0.82 });

      // Bar 5: Ab4 B4 C5 B4
      addCBar(5);
      out.push({ midi: 68, start: bar * 5, duration: 0.78, velocity: 0.84 });
      out.push({ midi: 71, start: bar * 5 + beat, duration: 0.78, velocity: 0.86 });
      out.push({ midi: 72, start: bar * 5 + beat * 2, duration: 0.78, velocity: 0.88 });
      out.push({ midi: 71, start: bar * 5 + beat * 3, duration: 0.78, velocity: 0.84 });

      // Bar 6: Ab4 G4 F4 E4
      addCBar(6);
      out.push({ midi: 68, start: bar * 6, duration: 0.78, velocity: 0.84 });
      out.push({ midi: 67, start: bar * 6 + beat, duration: 0.78, velocity: 0.82 });
      out.push({ midi: 65, start: bar * 6 + beat * 2, duration: 0.78, velocity: 0.8 });
      out.push({ midi: 64, start: bar * 6 + beat * 3, duration: 0.78, velocity: 0.78 });

      // Bar 7: F4 resolved
      addFmBar(7);
      out.push({ midi: 65, start: bar * 7, duration: 2.9, velocity: 0.84 });

      return out;
    })(),
  },
];

export function getCatalogMetadata() {
  return CATALOG_SONGS.map(({ notes: _notes, ...meta }) => meta);
}

export function getSongById(id) {
  return CATALOG_SONGS.find((song) => song.id === id) || null;
}
