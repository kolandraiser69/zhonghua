/** Wortschloss: ein Wort mit fünf Buchstaben, sechs Versuche. */
export const LOCK_LETTERS = 5;
export const LOCK_TRIES = 6;
/** So lange dürfen die anderen noch raten, wenn im Wettrennen jemand das Schloss geöffnet hat. */
export const LOCK_REST_MS = 90_000;
export const LOCK_LANGUAGES = ['de', 'en'] as const;
export type LockLanguage = (typeof LOCK_LANGUAGES)[number];
export const LOCK_MODES = ['race', 'daily'] as const;
export type LockMode = (typeof LOCK_MODES)[number];
/** 2: richtig am Platz, 1: kommt woanders vor, 0: kommt nicht (mehr) vor. */
export type LockMark = 0 | 1 | 2;

export type LockMove = { type: 'guess'; word: string } | { type: 'next' };
export interface LockView {
  phase: 'play' | 'done';
  mode: LockMode;
  language: LockLanguage;
  round: number;
  /** Nur beim Tageswort, als JJJJ-MM-TT. */
  day: string | null;
  /** Beim Tageswort: ab wann es ein neues Wort gibt. */
  nextAt: number | null;
  /** Im Wettrennen: bis wann die anderen noch raten dürfen. */
  until: number | null;
  /** Erst, wenn diese Person es wissen darf. */
  word: string | null;
  winners: string[];
  seats: {
    id: string;
    /** Fremde Wörter erst, wenn sie nichts mehr verraten. */
    tries: string[] | null;
    marks: LockMark[][];
    finished: boolean;
    solved: boolean;
    wins: number;
  }[];
}

/** Vergleicht zwei Wörter. Doppelte Buchstaben zählen nur so oft, wie sie vorkommen. */
export function markWord(word: string, guess: string): LockMark[] {
  const left = [...word];
  const marks: LockMark[] = [...guess].map((c, i) => {
    if (word[i] !== c) return 0;
    left[i] = '';
    return 2;
  });
  [...guess].forEach((c, i) => {
    const at = marks[i] === 2 ? -1 : left.indexOf(c);
    if (at < 0) return;
    left[at] = '';
    marks[i] = 1;
  });
  return marks;
}
