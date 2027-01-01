/** Nebelpfad: eigenes Rollenspiel. Rollen, Gegner, Orte und Werte sind selbst erfunden. */
export const MIST_MAX = 6;
export const MIST_SIZE = 8;
export const MIST_NAME = 16;
export const MIST_FOES_MAX = 10;
/** Punkte für die vier Werte, höchstens `STAT_MAX` pro Wert. */
export const STAT_POINTS = 5;
export const STAT_MAX = 3;
/** Fähigkeit pro Kampf. */
export const SKILL_USES = 2;

export const STATS = ['might', 'nimble', 'wit', 'heart'] as const;
export type Stat = (typeof STATS)[number];
export type StatValues = Record<Stat, number>;

/** Was zwei Würfel plus Wert mindestens zeigen müssen. */
export const CHECKS = [6, 8, 10, 12] as const;

export interface MistRole {
  /** Dieser Wert zählt beim Angriff. */
  stat: Stat;
  life: number;
  guard: number;
  speed: number;
  range: number;
  damage: number;
  /** Vorschlag für die Punkte. */
  start: StatValues;
}
const v = (might: number, nimble: number, wit: number, heart: number): StatValues => ({ might, nimble, wit, heart });
export const MIST_ROLES = {
  shield: { stat: 'might', life: 14, guard: 9, speed: 3, range: 1, damage: 4, start: v(3, 0, 0, 2) },
  tracker: { stat: 'nimble', life: 10, guard: 8, speed: 4, range: 5, damage: 3, start: v(0, 3, 1, 1) },
  sneak: { stat: 'nimble', life: 10, guard: 8, speed: 5, range: 1, damage: 4, start: v(1, 3, 1, 0) },
  weaver: { stat: 'wit', life: 8, guard: 7, speed: 4, range: 4, damage: 3, start: v(0, 1, 3, 1) },
  light: { stat: 'heart', life: 9, guard: 8, speed: 4, range: 3, damage: 3, start: v(0, 1, 1, 3) },
  ember: { stat: 'might', life: 12, guard: 8, speed: 4, range: 1, damage: 4, start: v(3, 1, 0, 1) },
} as const satisfies Record<string, MistRole>;
export type MistRoleId = keyof typeof MIST_ROLES;
export const MIST_ROLE_IDS = Object.keys(MIST_ROLES) as MistRoleId[];
export const isMistRole = (x: unknown): x is MistRoleId => typeof x === 'string' && Object.hasOwn(MIST_ROLES, x);

export interface MistFoe {
  attack: number;
  life: number;
  guard: number;
  speed: number;
  range: number;
  damage: number;
}
export const MIST_FOES = {
  rat: { attack: 1, life: 4, guard: 7, speed: 5, range: 1, damage: 2 },
  wisp: { attack: 1, life: 4, guard: 9, speed: 4, range: 4, damage: 2 },
  bandit: { attack: 2, life: 8, guard: 8, speed: 4, range: 1, damage: 3 },
  scout: { attack: 1, life: 6, guard: 8, speed: 4, range: 5, damage: 3 },
  wolf: { attack: 2, life: 9, guard: 8, speed: 5, range: 1, damage: 3 },
  root: { attack: 2, life: 12, guard: 8, speed: 2, range: 1, damage: 4 },
  grave: { attack: 2, life: 10, guard: 10, speed: 3, range: 1, damage: 3 },
  giant: { attack: 3, life: 26, guard: 9, speed: 3, range: 1, damage: 6 },
} as const satisfies Record<string, MistFoe>;
export type MistFoeId = keyof typeof MIST_FOES;
export const MIST_FOE_IDS = Object.keys(MIST_FOES) as MistFoeId[];
export const isMistFoe = (x: unknown): x is MistFoeId => typeof x === 'string' && Object.hasOwn(MIST_FOES, x);

/**
 * . Boden, # Mauer, T Baum, R Fels, W Wasser, F Möbel. Alles außer Boden versperrt den Weg,
 * Mauer, Baum und Fels auch die Sicht. `zones` sagt, was zusammen aufgedeckt wird, 1 ist von Anfang an offen.
 */
export type MistTile = '.' | '#' | 'T' | 'R' | 'W' | 'F';
interface Place {
  tiles: readonly string[];
  zones: readonly string[];
}
export const MIST_PLACES = {
  wood: {
    tiles: ['T..T..T.', '..T.....', '.....T..', 'T..T...T', '......W.', '.T...WW.', '....T...', '..T....T'],
    zones: ['33334444', '33334444', '33334444', '22222444', '22222224', '11222222', '11111222', '11111122'],
  },
  ruin: {
    tiles: ['########', '#...#..#', '#.R....#', '#...#..#', '##.###.#', '#......#', '##.#.###', 'R.......'],
    zones: ['33333444', '33333444', '33333444', '33333444', '22222222', '22222222', '11111111', '11111111'],
  },
  tavern: {
    tiles: ['########', '#..##..#', '#..#...#', '##.###.#', '#..F.F.#', '#......#', '###..###', '........'],
    zones: ['33334444', '33334444', '33334444', '22222222', '22222222', '22222222', '11111111', '11111111'],
  },
  cave: {
    tiles: ['###..###', '#......#', '#.R..R.#', '##..####', '#..WW..#', '#..WW..#', '##.W..##', '##....##'],
    zones: ['44444444', '44444444', '44444444', '33333333', '33333222', '33333222', '11111111', '11111111'],
  },
  bridge: {
    tiles: ['..T...T.', 'T....T..', '........', 'WWW..WWW', 'WWW..WWW', '...R....', 'T.....T.', 'T.......'],
    zones: ['44444444', '44444444', '44444444', '33333333', '33333333', '22222222', '22222222', '11111111'],
  },
  harbour: {
    tiles: ['##..####', '#....R.#', '##.###.#', '........', '.F...F..', '......F.', '..WWW...', '..WWWW..'],
    zones: ['33344444', '33334444', '33334444', '22222222', '22222222', '11111222', '11111222', '11111122'],
  },
} as const satisfies Record<string, Place>;
export type MistPlaceId = keyof typeof MIST_PLACES;
export const MIST_PLACE_IDS = Object.keys(MIST_PLACES) as MistPlaceId[];
export const isMistPlace = (x: unknown): x is MistPlaceId => typeof x === 'string' && Object.hasOwn(MIST_PLACES, x);

export const mistTile = (place: MistPlaceId, at: number) => MIST_PLACES[place].tiles[Math.floor(at / MIST_SIZE)]![at % MIST_SIZE] as MistTile;
export const mistZone = (place: MistPlaceId, at: number) => Number(MIST_PLACES[place].zones[Math.floor(at / MIST_SIZE)]![at % MIST_SIZE]);
export const MIST_ZONES = 4;

/** Fertige Abenteuer. Ihre Texte stehen in `games/misttales.ts` und gehen nur an die Leitung. */
export const MIST_TALE_IDS = ['bell', 'ferry', 'giant'] as const;
export type MistTaleId = (typeof MIST_TALE_IDS)[number];
export const isMistTale = (x: unknown): x is MistTaleId => MIST_TALE_IDS.includes(x as MistTaleId);

/** Ein Held, den gerade niemand spielt: aus einem Spielstand oder weil jemand gegangen ist. */
export interface MistSavedHero {
  name: string;
  role: MistRoleId;
  stats: StatValues;
  life: number;
  at: number;
}
/** Liegt auf dem Gerät der Leitung. Der Server prüft beim Laden jeden Wert. */
export interface MistSave {
  v: 1;
  place: MistPlaceId;
  open: number[];
  tale: { id: MistTaleId; at: number } | null;
  heroes: MistSavedHero[];
  foes: { foe: MistFoeId; at: number; life: number }[];
}
/** So viele Helden ohne Spieler hebt ein Spiel höchstens auf. */
export const MIST_WAITING = 8;

/** Königsschritte: Schräg zählt wie gerade. */
export const mistDistance = (a: number, b: number) =>
  Math.max(Math.abs((a % MIST_SIZE) - (b % MIST_SIZE)), Math.abs(Math.floor(a / MIST_SIZE) - Math.floor(b / MIST_SIZE)));

export const statsFit = (stats: StatValues): boolean =>
  STATS.every((s) => Number.isInteger(stats[s]) && stats[s] >= 0 && stats[s] <= STAT_MAX) && STATS.reduce((n, s) => n + stats[s], 0) === STAT_POINTS;
export const lifeOf = (role: MistRoleId, stats: StatValues) => MIST_ROLES[role].life + stats.heart;

/** Anteil der 36 Würfe, die gegen diese Deckung treffen. */
function chance(attack: number, guard: number): number {
  let hits = 0;
  for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) if (a + b === 12 || (a + b > 2 && a + b + attack >= guard)) hits++;
  return hits / 36;
}
interface Fighter {
  life: number;
  guard: number;
  attack: number;
  damage: number;
}
/** Wie viel eine Gruppe aushält, mal wie viel sie austeilt. */
const power = (group: readonly Fighter[]) =>
  group.reduce((n, f) => n + f.life / chance(2, f.guard), 0) * group.reduce((n, f) => n + f.damage * chance(f.attack, 8), 0);

export type MistDanger = 'easy' | 'fair' | 'hard' | 'deadly';
/** Grenzen aus rund 12.700 Computerkämpfen: Die Helden gewannen etwa 99, 92, 75 und 53 von 100. */
export function mistDanger(heroes: readonly Fighter[], foes: readonly Fighter[]): MistDanger | null {
  if (heroes.length === 0 || foes.length === 0) return null;
  const ratio = power(foes) / power(heroes);
  return ratio < 0.8 ? 'easy' : ratio < 1.6 ? 'fair' : ratio < 2.4 ? 'hard' : 'deadly';
}
