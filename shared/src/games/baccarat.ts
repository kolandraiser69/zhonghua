import type { BaccaratOutcome, BaccaratView, BetView, Card } from '../views.ts';
import { betGame } from './bets.ts';
import { newDeck, shuffle } from './cards.ts';

const DECKS = 8;
/** Eine Runde braucht höchstens sechs Karten. */
const RESHUFFLE_BELOW = 52;

export interface BaccaratTable {
  shoe: Card[];
  player: Card[];
  bank: Card[];
}

const value = (card: Card): number => (card[0] === 'A' ? 1 : 'TJQK'.includes(card[0]!) ? 0 : Number(card[0]));
export const points = (cards: Card[]): number => cards.reduce((n, c) => n + value(c), 0) % 10;

/** Zieht die Bank eine dritte Karte? `third` ist die dritte Karte des Spielers, falls er eine nahm. */
export function bankDraws(bank: number, third: Card | undefined): boolean {
  if (!third) return bank <= 5;
  const t = value(third);
  if (bank <= 2) return true;
  if (bank === 3) return t !== 8;
  if (bank === 4) return t >= 2 && t <= 7;
  if (bank === 5) return t >= 4 && t <= 7;
  return bank === 6 && (t === 6 || t === 7);
}

export function outcomeOf({ player, bank }: Pick<BaccaratTable, 'player' | 'bank'>): BaccaratOutcome {
  const [p, b] = [points(player), points(bank)];
  return p === b ? 'tie' : p > b ? 'player' : 'bank';
}

/** Ohne Provision: Bank zahlt 1:1, bei einem Sieg mit 6 nur die Hälfte. Unentschieden zahlt 8:1. */
export function baccaratChange(table: Pick<BaccaratTable, 'player' | 'bank'>, bets: number[]): number {
  const [player = 0, bank = 0, tie = 0] = bets;
  const outcome = outcomeOf(table);
  if (outcome === 'tie') return tie * 8;
  if (outcome === 'player') return player - bank - tie;
  return (points(table.bank) === 6 ? bank / 2 : bank) - player - tie;
}

export const baccarat = betGame<BaccaratTable, Omit<BaccaratView, keyof BetView>>({
  spots: 3,

  prepare: (table, ctx) => ({
    shoe:
      table && table.shoe.length >= RESHUFFLE_BELOW
        ? table.shoe
        : shuffle(Array.from({ length: DECKS }, newDeck).flat(), ctx.random),
    player: [],
    bank: [],
  }),

  run(table) {
    const { shoe, player, bank } = table;
    for (let i = 0; i < 2; i++) {
      player.push(shoe.pop()!);
      bank.push(shoe.pop()!);
    }
    if (points(player) < 8 && points(bank) < 8) {
      if (points(player) <= 5) player.push(shoe.pop()!);
      if (bankDraws(points(bank), player[2])) bank.push(shoe.pop()!);
    }
    return 2500 + (player.length + bank.length - 4) * 700;
  },

  change: baccaratChange,

  view: (table, phase) => ({
    player: table.player,
    bank: table.bank,
    outcome: phase === 'done' ? outcomeOf(table) : null,
  }),
});
