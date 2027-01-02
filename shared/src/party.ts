/** Grenzen der Partyspiele, für Server und Eingabefelder gleich. */
/** Songbattle: So viele Songs darf jede Person einreichen. */
export const SONGS_EACH = [1, 2, 3, 4, 6, 8, 12, 16] as const;
export const FORTUNE_MAX = 24;
export const FORTUNE_TEXT = 28;
/** So lange dreht das Glücksrad. */
export const FORTUNE_MS = 5_600;

export const CITY_ROUNDS = [3, 5, 8] as const;
export const CITY_SECONDS = [60, 90, 150] as const;
export const CITY_MIN = 3;
export const CITY_MAX = 8;
export const CITY_CATEGORY = 24;
export const CITY_ANSWER = 30;

export const WHOAMI_TEXT = 40;
export const WHOAMI_QUESTION = 80;

export const SKETCH_ROUNDS = [1, 2, 3] as const;
export const SKETCH_SECONDS = [60, 80, 120] as const;
export const SKETCH_WIDTH = 1000;
export const SKETCH_HEIGHT = 750;
export const SKETCH_COLORS = 7;
/** Eigene Farben stehen als Zahl im Strich: diese Marke plus 0xRRGGBB. */
export const SKETCH_OWN = 0x1000000;
/** So viele gefüllte Flächen darf ein Bild haben. Jede rechnet das Gerät der anderen nach. */
export const SKETCH_FILLS = 60;
export const SKETCH_WIDTHS = [8, 18, 44] as const;
/** So viele Zahlen darf ein einzelner Nachtrag und das ganze Bild haben. */
export const SKETCH_CHUNK = 400;
export const SKETCH_LIMIT = 16_000;

/** Kritzelpost: Zeit zum Zeichnen. Für Sätze gibt es immer gleich viel. */
export const DOODLE_SECONDS = [60, 90, 150] as const;
export const DOODLE_TEXT_SECONDS = 60;
export const DOODLE_TEXT = 90;
/** So viele Zahlen darf eine Zeichnung haben. Am Ende gehen mehrere auf einmal raus. */
export const DOODLE_LIMIT = 8_000;
export const TALE_PARTS = [3, 5, 8, 12] as const;
export const TALE_SECONDS = [60, 120, 180, 300] as const;
export const TALE_TEXT = 300;

export const QUIZ_ROUNDS = [5, 8, 12] as const;
export const QUIZ_SECONDS = [45, 75, 120] as const;
export const QUIZ_LIE = 48;

/** Flaggenquiz und Runeterra-Quiz. */
export const GUESS_ROUNDS = [10, 20, 30] as const;
export const GUESS_SECONDS = [10, 20, 30] as const;

export const MEME_ROUNDS = [1, 2, 3] as const;
export const MEME_SECONDS = [60, 90, 150] as const;
export const MEME_TEXT = 100;
export const MEME_SOURCES = ['known', 'own'] as const;
export type MemeSource = (typeof MEME_SOURCES)[number];
/** So beginnen die Kennungen der Vorlagen aus dem Netz. */
export const MEME_MARK = 'm-';
/** Bilder pro Person. Mindestens so viele wie Personen müssen zusammenkommen. */
export const PHOTO_EACH = 5;
export const PHOTO_BYTES = 300_000;
export const PHOTO_SIDE = 900;
