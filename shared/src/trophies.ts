import type { GameId } from './protocol.ts';

/** Reine Zier. Nichts davon ändert ein Spiel oder bringt Chips. */
export const FRAMES = ['beads', 'bamboo', 'waves', 'lantern', 'laurel'] as const;
export type Frame = (typeof FRAMES)[number];
export const FELTS = ['lattice', 'sea', 'reeds', 'clouds'] as const;
export type Felt = (typeof FELTS)[number];

interface Trophy {
  /** Wie viel davon es braucht. */
  need: number;
  frame?: Frame;
  felt?: Felt;
}
/** Jede Trophäe bringt den gleichnamigen Titel, manche dazu einen Rahmen oder Tischfilz. */
export const TROPHIES = {
  first: { need: 1 },
  winner: { need: 1, felt: 'lattice' },
  regular: { need: 25, frame: 'beads' },
  veteran: { need: 100, felt: 'clouds' },
  ten: { need: 10, frame: 'bamboo' },
  fifty: { need: 50 },
  curious: { need: 10, felt: 'sea' },
  allround: { need: 8, felt: 'reeds' },
  circle: { need: 5, frame: 'waves' },
  party: { need: 1, frame: 'lantern' },
  thinker: { need: 10 },
  shark: { need: 10 },
  detective: { need: 5 },
  nights: { need: 7 },
  champion: { need: 1, frame: 'laurel' },
} as const satisfies Record<string, Trophy>;
export type TrophyId = keyof typeof TROPHIES;
export const TROPHY_IDS = Object.keys(TROPHIES) as TrophyId[];
export const rewardOf = (id: TrophyId): Trophy => TROPHIES[id];

/** Erst mit so vielen anderen Personen mit Konto gibt es Trophäen. */
export const TROPHY_PEOPLE = 2;
/** So viele Partien am Tag zählen mit derselben Person. */
export const TROPHY_DAILY = 10;
/** Für „Volle Hütte“: Personen am Tisch und davon andere mit Konto. */
export const PARTY = { players: 6, accounts: 3 } as const;
/** Für „Champion“: Konten im Turnier und eigene Siege darin, gegen verschiedene Personen. */
export const CHAMPION = { accounts: 4, wins: 2 } as const;
/** So viele Siege gegen dieselbe Person zählen. Es braucht also immer mindestens drei Besiegte. */
export const winsEach = (need: number): number => Math.ceil(need / 3);

const set = (...games: GameId[]): ReadonlySet<GameId> => new Set(games);
export const TROPHY_GAMES = {
  thinker: set('chess', 'go', 'shogi', 'xiangqi', 'checkers', 'mill', 'backgammon', 'lantern', 'connect', 'tictactoe'),
  shark: set('poker', 'lastcard', 'beans', 'blanks', 'mahjong', 'watten', 'skat', 'canasta'),
  detective: set('jade', 'impostor', 'wolves', 'clues', 'whoami', 'code', 'lock', 'sudoku'),
};
/** Hier gewinnt man gegen das Haus. Das zählt als gespielt, nie als Sieg. */
export const HOUSE_GAMES = set('blackjack', 'baccarat', 'race', 'roulette', 'gems', 'rings', 'chicken');

/** Was jemand gerade trägt. */
export interface Look {
  title: TrophyId | null;
  frame: Frame | null;
  felt: Felt | null;
}
export const PLAIN: Look = { title: null, frame: null, felt: null };

/** Darf man das mit diesen Trophäen tragen? */
export function mayWear(look: Look, won: readonly TrophyId[]): boolean {
  return (
    (look.title === null || won.includes(look.title)) &&
    (look.frame === null || won.some((id) => rewardOf(id).frame === look.frame)) &&
    (look.felt === null || won.some((id) => rewardOf(id).felt === look.felt))
  );
}

export interface TrophyState {
  /** Trophäe zu Zeitpunkt. */
  won: Partial<Record<TrophyId, number>>;
  have: Record<TrophyId, number>;
  /** Mit wie vielen anderen Konten schon gespielt wurde. */
  people: number;
  look: Look;
  /** Admins dürfen alles tragen, auch was sie nicht verdient haben. */
  all: boolean;
}
