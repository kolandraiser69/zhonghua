import type { GameId } from './protocol.ts';

/** Reine Zier. Nichts davon ändert ein Spiel oder bringt Chips. */
export const FRAMES = ['beads', 'bamboo', 'waves', 'lantern', 'laurel', 'gilt', 'scales', 'rope', 'stars', 'sun', 'coins', 'cards', 'pips', 'plum', 'thorns', 'meander', 'brush'] as const;
export type Frame = (typeof FRAMES)[number];
export const FELTS = ['lattice', 'sea', 'reeds', 'clouds', 'honeycomb', 'blossoms', 'night', 'cash'] as const;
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
  hundred: { need: 100, frame: 'gilt' },
  marathon: { need: 250 },
  eternal: { need: 500, felt: 'night' },
  tourist: { need: 25, felt: 'honeycomb' },
  master: { need: 20, frame: 'meander' },
  crowd: { need: 15 },
  rival: { need: 20 },
  weekend: { need: 10 },
  faithful: { need: 5, felt: 'blossoms' },
  early: { need: 3, frame: 'sun' },
  midnight: { need: 5, frame: 'stars' },
  evening: { need: 3 },
  streak: { need: 5, frame: 'plum' },
  comeback: { need: 1 },
  brave: { need: 25, frame: 'thorns' },
  peace: { need: 3 },
  duel: { need: 20 },
  king: { need: 1 },
  general: { need: 10 },
  puzzler: { need: 5 },
  dragon: { need: 5, frame: 'scales' },
  stammtisch: { need: 10, frame: 'cards' },
  dice: { need: 10, frame: 'pips' },
  liar: { need: 5 },
  artist: { need: 5, frame: 'brush' },
  sailor: { need: 5, frame: 'rope' },
  tycoon: { need: 5 },
  gambler: { need: 25, felt: 'cash' },
  jackpot: { need: 1, frame: 'coins' },
  tipster: { need: 10 },
  oracle: { need: 1 },
} as const satisfies Record<string, Trophy>;
export type TrophyId = keyof typeof TROPHIES;
export const TROPHY_IDS = Object.keys(TROPHIES) as TrophyId[];
/** Diesen Titel verdient niemand, ihn trägt nur ein Konto mit der Rolle Admin. */
export const ADMIN_TITLE = 'developer';
/** Den Titel „Freund“ tragen nur Konten, die ein Admin markiert hat, und Admins. */
export const FRIEND_TITLE = 'friend';
export type Title = TrophyId | typeof ADMIN_TITLE | typeof FRIEND_TITLE;
export const rewardOf = (id: TrophyId): Trophy => TROPHIES[id];

/** Erst mit so vielen anderen Personen mit Konto gibt es Trophäen. */
export const TROPHY_PEOPLE = 2;
/** So viele Partien am Tag zählen mit derselben Person. */
export const TROPHY_DAILY = 10;
/** Für „Volle Hütte“: Personen am Tisch und davon andere mit Konto. */
export const PARTY = { players: 6, accounts: 3 } as const;
/** Für „Champion“: Konten im Turnier und eigene Siege darin, gegen verschiedene Personen. */
export const CHAMPION = { accounts: 4, wins: 2 } as const;
/** Für „Aufgestanden“: So viele Niederlagen am Stück, dann ein Sieg. */
export const COMEBACK_LOSSES = 3;
/** Für „Jackpot“: So viele Chips Gewinn an einem einzigen Tisch. */
export const JACKPOT_CHIPS = 1000;
/** Für „Orakel“: eine gewonnene Wette ab dieser Quote, in Hundertsteln. */
export const ORACLE_ODDS = 500;
/** So viele Siege gegen dieselbe Person zählen. Es braucht also immer mindestens drei Besiegte. */
export const winsEach = (need: number): number => Math.ceil(need / 3);

const set = (...games: GameId[]): ReadonlySet<GameId> => new Set(games);
export const TROPHY_GAMES = {
  thinker: set('chess', 'go', 'shogi', 'xiangqi', 'checkers', 'mill', 'backgammon', 'lantern', 'connect', 'tictactoe'),
  shark: set('poker', 'lastcard', 'beans', 'blanks', 'mahjong', 'watten', 'skat', 'canasta', 'drakes', 'fever'),
  detective: set('jade', 'impostor', 'songspy', 'wolves', 'clues', 'whoami', 'code', 'lock', 'sudoku', 'wires', 'chase'),
  general: set('chess', 'shogi', 'xiangqi'),
  puzzler: set('code', 'lock', 'sudoku'),
  dragon: set('mahjong'),
  stammtisch: set('watten', 'skat', 'canasta', 'drakes'),
  dice: set('fives', 'backgammon', 'ludo'),
  liar: set('bluff', 'impostor', 'songspy', 'wolves'),
  artist: set('sketch', 'memes'),
  sailor: set('ships'),
  tycoon: set('streets', 'beans', 'pablo', 'thread'),
};
export const TROPHY_GROUPS = Object.keys(TROPHY_GAMES) as (keyof typeof TROPHY_GAMES)[];
/** Hier gewinnt man gegen das Haus. Das zählt als gespielt, nie als Sieg. */
export const HOUSE_GAMES = set('blackjack', 'baccarat', 'race', 'roulette', 'gems', 'rings', 'chicken', 'pegs');

/** Was jemand gerade trägt. */
export interface Look {
  title: Title | null;
  frame: Frame | null;
  felt: Felt | null;
}
export const PLAIN: Look = { title: null, frame: null, felt: null };

/** Darf man das mit diesen Trophäen tragen? */
export function mayWear(look: Look, won: readonly TrophyId[]): boolean {
  return (
    (look.title === null || (won as readonly string[]).includes(look.title)) &&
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
  friend: boolean;
}
