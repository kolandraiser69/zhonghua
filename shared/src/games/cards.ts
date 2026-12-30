import type { Card } from '../views.ts';
import type { Ctx } from './module.ts';

const RANKS = [...'23456789TJQKA'];
const SUITS = [...'shdc'];

export const newDeck = (): Card[] => SUITS.flatMap((suit) => RANKS.map((rank) => rank + suit));

/** Fisher-Yates, gleichverteilt, solange `random` es ist. */
export function shuffle(cards: Card[], random: Ctx['random']): Card[] {
  const out = [...cards];
  for (let i = out.length - 1; i > 0; i--) {
    const j = random(i + 1);
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}
