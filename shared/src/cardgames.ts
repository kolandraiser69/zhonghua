/** Karten und Grenzen für Watten, Skat und Canasta, für Server und Client. */

/** Deutsches Blatt: Eichel, Laub, Herz, Schelln. Die Karte ist Farbe plus Wert, X ist die Zehn. */
export const WATTEN_SUITS = ['E', 'L', 'H', 'S'] as const;
export type WattenSuit = (typeof WATTEN_SUITS)[number];
/** Von oben nach unten. */
export const WATTEN_RANKS = ['A', 'K', 'O', 'U', 'X', '9', '8', '7'] as const;
export type WattenRank = (typeof WATTEN_RANKS)[number];
export type WattenCard = `${WattenSuit}${WattenRank}`;
export const WATTEN_GOALS = [11, 15] as const;
/** Die drei Kritischen: Maxi, Belli, Spitz. */
export const WATTEN_CRITICAL: readonly string[] = ['HK', 'S7', 'E7'];

/** Skat spielt mit dem französischen Blatt, wie `PlayingCard`: Wert plus Farbe. */
export const SKAT_SUITS = ['c', 's', 'h', 'd'] as const;
export type SkatSuit = (typeof SKAT_SUITS)[number];
export const SKAT_RANKS = ['A', 'T', 'K', 'Q', 'J', '9', '8', '7'] as const;
export const SKAT_GAMES = ['d', 'h', 's', 'c', 'grand', 'null'] as const;
export type SkatGame = (typeof SKAT_GAMES)[number];
export const SKAT_BASE: Record<Exclude<SkatGame, 'null'>, number> = { d: 9, h: 10, s: 11, c: 12, grand: 24 };
export const SKAT_ROUNDS = [1, 2, 4] as const;
export const SKAT_BIDS = [
  18, 20, 22, 23, 24, 27, 30, 33, 35, 36, 40, 44, 45, 46, 48, 50, 54, 55, 59, 60, 63, 66, 70, 72, 77, 80, 81, 84, 88, 90, 96, 99, 100, 108, 110, 117, 120, 121, 126,
  130, 132, 135, 140, 143, 144, 150, 153, 154, 156, 160, 162, 165, 168, 170, 176, 180, 187, 192, 198, 204, 216, 240, 264,
] as const;

export interface SkatCall {
  game: SkatGame;
  hand: boolean;
  /** Angesagt, nur aus der Hand. */
  schneider: boolean;
  schwarz: boolean;
  ouvert: boolean;
}

export const skatTrumps = (game: Exclude<SkatGame, 'null'>): string[] => [
  ...SKAT_SUITS.map((s) => `J${s}`),
  ...(game === 'grand' ? [] : SKAT_RANKS.filter((r) => r !== 'J').map((r) => `${r}${game}`)),
];

/** Mit oder ohne wie viele Spitzen. */
export function skatMatadors(cards: readonly string[], game: Exclude<SkatGame, 'null'>): number {
  const trumps = skatTrumps(game);
  const has = cards.includes(trumps[0]!);
  const end = trumps.findIndex((c) => cards.includes(c) !== has);
  return end < 0 ? trumps.length : end;
}

export const nullWorth = (call: Pick<SkatCall, 'hand' | 'ouvert'>): number => (call.ouvert ? (call.hand ? 59 : 46) : call.hand ? 35 : 23);

/** Der Spielwert. `schneider` und `schwarz` in `made`: im Spiel erreicht, egal von welcher Seite. */
export function skatWorth(cards: readonly string[], call: SkatCall, made = { schneider: false, schwarz: false }): number {
  if (call.game === 'null') return nullWorth(call);
  const schneider = call.schneider || made.schneider || made.schwarz;
  const steps = [true, call.hand, schneider, call.schneider, call.schwarz || made.schwarz, call.schwarz, call.ouvert].filter(Boolean).length;
  return SKAT_BASE[call.game] * (skatMatadors(cards, call.game) + steps);
}

/** Canasta: zwei Blätter und vier Joker. Jede Karte hat eine Nummer, damit gleiche Karten unterscheidbar bleiben. */
export const CANASTA_CARDS = 108;
export const CANASTA_GOALS = [1500, 3000, 5000] as const;
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', 'T', 'J', 'Q', 'K'] as const;
export const canastaRank = (id: number): string => (id >= 104 ? '*' : RANKS[(id % 52) % 13]!);
export const canastaSuit = (id: number): SkatSuit => SKAT_SUITS[Math.floor((id % 52) / 13)]!;
export const isWild = (id: number): boolean => id >= 104 || canastaRank(id) === '2';
export const isRedThree = (id: number): boolean => canastaRank(id) === '3' && 'hd'.includes(canastaSuit(id));
export const isBlackThree = (id: number): boolean => canastaRank(id) === '3' && !isRedThree(id);
export function canastaValue(id: number): number {
  const rank = canastaRank(id);
  if (rank === '*') return 50;
  if (rank === 'A' || rank === '2') return 20;
  return 'KQJT98'.includes(rank) ? 10 : 5;
}
/** So viel muss die erste Meldung einer Seite zählen. */
export const openingFor = (points: number): number => (points < 0 ? 15 : points < 1500 ? 50 : points < 3000 ? 90 : 120);
/** So viele Canastas braucht eine Seite zum Ausmachen. Zu zweit sind es zwei. */
export const canastasNeeded = (people: number): number => (people === 2 ? 2 : 1);
