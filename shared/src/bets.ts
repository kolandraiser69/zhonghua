/** Wetten auf echte Spiele, nur mit Spielmünzen. Das Konto dafür ist von den Chips der Lobby getrennt. */
export const LEAGUES = ['bundesliga', 'bundesliga2', 'champions', 'premier', 'nfl'] as const;
export type League = (typeof LEAGUES)[number];
/** In der NFL gibt es keine Wette auf Unentschieden. */
export const hasDraw = (league: League): boolean => league !== 'nfl';

export const START_COINS = 1_000;
/** Jede Woche beim ersten Besuch. Verpasste Wochen kommen nicht nach. */
export const WEEKLY_COINS = 200;
export const MIN_STAKE = 10;
export const MAX_STAKE = 1_000;
export const BET_STAKES = [10, 50, 100, 250, 500] as const;
export const MAX_LEGS = 8;
export const MAX_PAYOUT = 100_000;
export const MAX_OPEN_SLIPS = 30;

export const SIDES = ['home', 'draw', 'away'] as const;
export type Side = (typeof SIDES)[number];
/** Quoten in Hundertsteln, 185 steht für 1,85. */
export type Odds = { home: number; draw: number | null; away: number };

export interface Fixture {
  id: string;
  league: League;
  home: string;
  away: string;
  startsAt: number;
  odds: Odds;
}
export interface Pick {
  fixture: string;
  side: Side;
  odds: number;
}
export type LegResult = 'open' | 'won' | 'lost' | 'void';
export interface Leg extends Pick {
  league: League;
  home: string;
  away: string;
  startsAt: number;
  result: LegResult;
  score: [number, number] | null;
}
export interface Slip {
  id: string;
  placedAt: number;
  stake: number;
  odds: number;
  legs: Leg[];
  status: LegResult;
  paid: number;
}
export interface Rank {
  id: string;
  name: string;
  avatar: string;
  /** Münzen samt Einsätzen, die noch laufen. */
  coins: number;
  you: boolean;
}

export interface BetAnswers {
  /** `topUp`: gerade gutgeschrieben, sonst 0. */
  mine: { coins: number; topUp: number; slips: Slip[] };
  board: { fixtures: Fixture[]; updatedAt: number | null };
  ranks: { ranks: Rank[] };
  place: { coins: number };
}
export type BetAction = keyof BetAnswers;
export type BetError = 'invalid' | 'signedOut' | 'offline' | 'switchedOff' | 'tooFast' | 'noKey' | 'oddsChanged' | 'started' | 'poor' | 'tooMany';

/** Gesamtquote, abgerundet. Eine gestrichene Wette zählt als 1,00. */
export const combined = (odds: readonly number[]): number => Math.floor(odds.reduce((all, o) => (all * o) / 100, 100) + 1e-6);
export const payoutOf = (stake: number, odds: number): number => Math.min(MAX_PAYOUT, Math.floor((stake * odds) / 100));
