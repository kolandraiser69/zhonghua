import { ROULETTE_NUMBERS, ROULETTE_OUTSIDE, rouletteHits, rouletteOdds } from '../odds.ts';
import type { BetView, RouletteView } from '../views.ts';
import { betGame } from './bets.ts';

const SPIN_MS = 7000;
const HISTORY = 12;

export interface RouletteTable {
  number: number | null;
  history: number[];
}

export const rouletteChange = (n: number, bets: number[]): number =>
  bets.reduce((sum, bet, spot) => sum + (rouletteHits(spot, n) ? bet * rouletteOdds(spot) : -bet), 0);

export const roulette = betGame<RouletteTable, Omit<RouletteView, keyof BetView>>({
  spots: ROULETTE_NUMBERS + ROULETTE_OUTSIDE.length,

  prepare: (table) => ({
    number: null,
    history: table && table.number !== null ? [table.number, ...table.history].slice(0, HISTORY) : [],
  }),

  run(table, ctx) {
    table.number = ctx.random(ROULETTE_NUMBERS);
    return SPIN_MS;
  },

  change: (table, bets) => (table.number === null ? 0 : rouletteChange(table.number, bets)),

  // Erst sichtbar, wenn niemand mehr setzen kann: Das Rad braucht das Ziel.
  view: ({ number, history }) => ({ number, history }),
});
