/** Noten als Text: Ton, Oktave und Länge in Sechzehnteln, `-` ist eine Pause. Takte trennt `|`. */
export interface Part {
  voice: 'lead' | 'second';
  notes: string;
}
export interface Tune {
  /** Viertel pro Minute. */
  tempo: number;
  /** Sechzehntel pro Takt. */
  bar: number;
  /** Ein Akkord pro Takt: Grundton, dann Stufen in Halbtönen. */
  chords: string;
  /** Womit begleitet wird. */
  feel: 'waltz' | 'polka' | 'kolo' | 'sevdah';
  parts: Part[];
}
export interface Note {
  /** Beginn und Länge in Sechzehnteln ab dem ersten Takt. */
  at: number;
  long: number;
  midi: number;
}

const STEPS: Record<string, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
export function midiOf(name: string): number {
  const match = /^([a-g])([#b]?)(\d)$/.exec(name);
  if (!match) throw new Error(`Kein Ton: ${name}`);
  return STEPS[match[1]!]! + (match[2] === '#' ? 1 : match[2] === 'b' ? -1 : 0) + (Number(match[3]) + 1) * 12;
}

/** Jeder Takt muss genau voll sein, sonst liefe die Begleitung davon. */
export function notesOf(text: string, bar: number): Note[] {
  const notes: Note[] = [];
  let at = 0;
  text.split('|').forEach((takt, i) => {
    for (const word of takt.trim().split(/\s+/).filter(Boolean)) {
      const [name = '', length = '4'] = word.split(':');
      const long = Number(length);
      if (name !== '-') notes.push({ at, long, midi: midiOf(name) });
      at += long;
    }
    if (at !== (i + 1) * bar) throw new Error(`Takt ${i + 1} hat ${at - i * bar} statt ${bar}`);
  });
  return notes;
}

/** `C` ist Dur, `Cm` Moll, `C7` ein Septakkord. */
export function chordsOf(text: string): { root: number; tones: number[] }[] {
  return text.trim().split(/\s+/).map((name) => {
    const [, root = '', kind] = /^([A-G][#b]?)(m|7)?$/.exec(name) ?? [];
    if (!root) throw new Error(`Kein Akkord: ${name}`);
    const low = midiOf(`${root.toLowerCase()}3`);
    return { root: low, tones: [0, kind === 'm' ? 3 : 4, kind === '7' ? 10 : 7].map((n) => low + 12 + n) };
  });
}

/** „O du lieber Augustin“, überliefert aus dem 17. oder 18. Jahrhundert. */
const AUGUSTIN: Tune = {
  tempo: 176,
  bar: 12,
  feel: 'waltz',
  chords: 'C C G7 C C C G7 C G7 C G7 C C C G7 C',
  parts: [
    {
      voice: 'lead',
      notes: `g5:6 a5:2 g5:2 f5:2 | e5:4 c5:4 c5:4 | d5:4 g4:4 g4:4 | e5:4 c5:4 c5:4 | g5:6 a5:2 g5:2 f5:2 | e5:4 c5:4 c5:4 | d5:4 d5:4 g4:4 | c5:8 -:4
        | d5:4 g4:4 g4:4 | e5:4 c5:4 c5:4 | d5:4 g4:4 g4:4 | e5:4 c5:4 c5:4 | g5:6 a5:2 g5:2 f5:2 | e5:4 c5:4 c5:4 | d5:4 d5:4 g4:4 | c5:8 -:4`,
    },
    {
      voice: 'second',
      notes: `e5:6 f5:2 e5:2 d5:2 | c5:4 g4:4 g4:4 | b4:4 f4:4 f4:4 | c5:4 g4:4 g4:4 | e5:6 f5:2 e5:2 d5:2 | c5:4 g4:4 g4:4 | b4:4 b4:4 f4:4 | e4:8 -:4
        | b4:4 f4:4 f4:4 | c5:4 g4:4 g4:4 | b4:4 f4:4 f4:4 | c5:4 g4:4 g4:4 | e5:6 f5:2 e5:2 d5:2 | c5:4 g4:4 g4:4 | b4:4 b4:4 f4:4 | e4:8 -:4`,
    },
  ],
};

/** Eigene Polka fürs Bierzelt. */
const POLKA: Tune = {
  tempo: 118,
  bar: 8,
  feel: 'polka',
  chords: 'F F C7 C7 C7 C7 F F F F Bb Bb C7 C7 F F Bb Bb F F C7 C7 F F Bb Bb F F C7 C7 F F',
  parts: [
    {
      voice: 'lead',
      notes: `c5:2 f5:2 a5:2 f5:2 | c6:3 a5:1 f5:4 | e5:2 g5:2 bb5:2 g5:2 | e5:4 c5:4 | d5:1 e5:1 g5:2 bb5:2 a5:2 | g5:2 e5:2 c5:4 | a5:2 g5:1 a5:1 f5:2 c5:2 | f5:4 -:4
        | c5:2 f5:2 a5:2 f5:2 | c6:3 a5:1 f5:4 | d6:2 bb5:2 f5:2 d5:2 | bb5:6 a5:2 | g5:1 a5:1 bb5:2 g5:2 e5:2 | c6:2 bb5:2 g5:2 e5:2 | f5:2 a5:2 g5:1 f5:1 e5:2 | f5:4 -:4
        | d6:4 bb5:4 | f5:2 bb5:2 d6:4 | c6:4 a5:4 | f5:2 a5:2 c6:4 | bb5:2 g5:2 e5:2 g5:2 | c6:2 bb5:2 g5:2 bb5:2 | a5:2 c6:2 f6:2 c6:2 | a5:4 -:4
        | d6:4 bb5:4 | f5:2 bb5:2 d6:4 | c6:4 a5:4 | f5:2 a5:2 c6:4 | bb5:1 a5:1 g5:1 f5:1 e5:2 g5:2 | c5:2 d5:2 e5:2 g5:2 | f5:2 c5:2 a4:2 c5:2 | f5:4 -:4`,
    },
  ],
};

/** Eigenes Kolo auf A, mit der übermäßigen Sekunde zwischen B und Cis. */
const KOLO: Tune = {
  tempo: 126,
  bar: 8,
  feel: 'kolo',
  chords: 'A A Gm A A A Bb A Dm Dm Gm A Dm Gm A A A A Gm A A A Bb A Dm Dm Gm Dm Gm Bb A A',
  parts: [
    {
      voice: 'lead',
      notes: `a5:1 bb5:1 a5:1 g5:1 a5:2 e5:2 | c#5:1 d5:1 e5:1 f5:1 e5:2 e5:2 | d5:1 e5:1 f5:1 g5:1 f5:1 e5:1 d5:1 bb4:1 | c#5:2 e5:2 a5:4
        | a5:1 bb5:1 a5:1 g5:1 a5:2 e5:2 | c#5:1 d5:1 e5:1 f5:1 g5:1 f5:1 e5:1 d5:1 | d5:1 f5:1 e5:1 d5:1 c#5:1 d5:1 bb4:2 | a4:4 -:4
        | d5:2 f5:1 e5:1 d5:2 a5:2 | g5:1 f5:1 e5:1 f5:1 d5:4 | bb5:2 a5:1 g5:1 f5:1 e5:1 d5:2 | e5:1 f5:1 e5:1 d5:1 c#5:4
        | d5:2 f5:1 e5:1 d5:2 a5:2 | bb5:1 a5:1 g5:1 f5:1 g5:2 d5:2 | c#5:1 d5:1 e5:1 f5:1 e5:1 d5:1 c#5:1 bb4:1 | a4:4 -:4
        | a5:1 bb5:1 a5:1 g5:1 a5:2 e5:2 | c#5:1 d5:1 e5:1 f5:1 e5:2 e5:2 | d5:1 e5:1 f5:1 g5:1 f5:1 e5:1 d5:1 bb4:1 | c#5:2 e5:2 a5:4
        | c#6:1 bb5:1 a5:1 g5:1 a5:2 e5:2 | c#5:1 d5:1 e5:1 f5:1 g5:1 f5:1 e5:1 d5:1 | d5:1 f5:1 e5:1 d5:1 c#5:1 d5:1 bb4:2 | a4:4 -:4
        | f5:3 e5:1 d5:2 d5:2 | a5:3 g5:1 f5:2 d5:2 | bb5:1 a5:1 g5:1 a5:1 bb5:2 g5:2 | a5:1 g5:1 f5:1 e5:1 f5:4
        | g5:2 bb5:1 a5:1 g5:2 d5:2 | f5:2 d5:1 e5:1 f5:2 bb4:2 | c#5:1 e5:1 d5:1 c#5:1 bb4:1 c#5:1 bb4:1 g4:1 | a4:4 -:4`,
    },
  ],
};

/** Eigene langsame Weise im Stil einer Sevdalinka. */
const SEVDAH: Tune = {
  tempo: 74,
  bar: 12,
  feel: 'sevdah',
  chords: 'Dm Dm Gm Dm A A Dm Dm Gm Gm Dm Dm A A Dm Dm',
  parts: [
    {
      voice: 'lead',
      notes: `a4:4 d5:6 e5:2 | f5:6 e5:1 f5:1 d5:4 | g5:4 f5:2 e5:2 f5:2 g5:2 | a5:8 -:4 | bb5:3 a5:1 g5:4 f5:4 | e5:3 f5:1 e5:2 d5:2 c#5:4 | d5:2 e5:1 f5:1 e5:4 d5:4 | d5:8 -:4
        | d5:4 g5:6 a5:2 | bb5:6 a5:1 bb5:1 g5:4 | a5:4 g5:2 f5:2 e5:2 f5:2 | d5:8 -:4 | c#5:3 d5:1 e5:4 g5:4 | f5:2 e5:2 d5:2 c#5:2 bb4:4 | a4:3 c#5:1 d5:4 e5:4 | d5:8 -:4`,
    },
  ],
};

export const TUNES = { bar: [AUGUSTIN, POLKA], bs: [KOLO, SEVDAH] } as const;
export type Folk = keyof typeof TUNES;
