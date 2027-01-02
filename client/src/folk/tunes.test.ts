import { describe, expect, it } from 'vitest';
import { chordsOf, midiOf, notesOf, TUNES } from './tunes.ts';

describe('Volksmusik', () => {
  it.each(Object.entries(TUNES).flatMap(([folk, tunes]) => tunes.map((tune, i) => [folk, i, tune] as const)))('%s, Stück %i: Takte, Akkorde und Lage stimmen', (_folk, _i, tune) => {
    const bars = chordsOf(tune.chords).length;
    for (const part of tune.parts) {
      const notes = notesOf(part.notes, tune.bar);
      expect(part.notes.split('|')).toHaveLength(bars);
      for (const { midi, long } of notes) {
        expect(midi).toBeGreaterThanOrEqual(midiOf('e4'));
        expect(midi).toBeLessThanOrEqual(midiOf('g6'));
        expect(long).toBeGreaterThan(0);
      }
    }
  });
  it('spielt auf den Schwerpunkten nichts, was sich mit dem Akkord reibt', () => {
    for (const tune of Object.values(TUNES).flat()) {
      const chords = chordsOf(tune.chords);
      const rubs = tune.parts.flatMap((part) =>
        notesOf(part.notes, tune.bar).filter(({ at, long, midi }) => {
          if (at % tune.bar !== 0 || long < 4) return false;
          const { tones } = chords[at / tune.bar]!;
          // Ein Halbton neben einem Akkordton klänge falsch, wenn er lange steht.
          return !tones.some((t) => (t - midi) % 12 === 0) && tones.some((t) => [1, 11].includes((((t - midi) % 12) + 12) % 12));
        }),
      );
      expect(rubs, tune.feel).toEqual([]);
    }
  });
  it('kennt Töne und weist falsche Takte ab', () => {
    expect(midiOf('a4')).toBe(69);
    expect(midiOf('bb4')).toBe(70);
    expect(() => notesOf('c5:3', 4)).toThrow('Takt 1');
  });
});
