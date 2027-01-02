/** Sprachen der Wortspiele, in der Reihenfolge der Wortliste. Gleiche Kürzel wie in der Oberfläche. */
export const WORD_LANGUAGES = ['de', 'gsw', 'zh-Hans', 'ja', 'it', 'bs', 'hr-x-kaj', 'en-x-atl'] as const;
export type WordLanguage = (typeof WORD_LANGUAGES)[number];
export const WORD_CATEGORIES = [
  'animals', 'food', 'home', 'places', 'nature', 'jobs', 'leisure', 'travel', 'body', 'things',
] as const;
export type WordCategory = (typeof WORD_CATEGORIES)[number];
export const isWordLanguage = (v: unknown): v is WordLanguage => WORD_LANGUAGES.includes(v as WordLanguage);

export const HINT_MAX = 24;
/** Impostor: nach so vielen Runden mit Hinweisen wird auf jeden Fall abgestimmt. */
export const IMPOSTOR_LAPS = 4;
/** Zum Vergleichen: Großschreibung, Zeichen und Abstände zählen nicht. */
export const plainWord = (text: string): string => text.toLocaleLowerCase('de').normalize('NFKC').replace(/[^\p{L}\p{N}]/gu, '');

/** Werwölfe: Rollen, die der Host zuschalten kann. */
export const WOLF_EXTRAS = ['seer', 'witch', 'hunter', 'amor', 'girl', 'guard'] as const;
export type WolfExtra = (typeof WOLF_EXTRAS)[number];
export type WolfRole = WolfExtra | 'wolf' | 'villager';
export const WOLVES_MIN = 5;
/** Bei 5 und 6 Personen ein Werwolf, ab 7 zwei. */
export const wolvesFor = (players: number): number => (players < 7 ? 1 : 2);

/** Lückenfüller */
export const BLANK_GOALS = [3, 5, 8] as const;
export const BLANK_OWN = 5;
export const BLANK_ANSWER_MAX = 60;
export const BLANK_QUESTION_MAX = 100;
export const gapsIn = (question: string): number => question.split('_').length - 1;
