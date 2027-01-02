import { LUCKY_RING_CHANCES, pay, RING_CHANCES, RINGS, type RingSign } from '../odds.ts';
import type { RingsMine } from '../views.ts';
import { soloGame } from './solo.ts';

const signs = (chances: Record<RingSign, number>) => Object.entries(chances) as [RingSign, number][];
const ORDER: RingSign[] = ['water', 'earth', 'fire'];

/** Volle Ringe zahlen von selbst aus und gehen dann nur ein Feld zurück. Der Totenkopf nimmt jedem Ring ein Feld. */
export const rings = soloGame<RingsMine, 'spin' | 'lucky' | 'cash', RingsMine>({
  fresh: () => ({ filled: [0, 0, 0], sign: null, full: null }),
  parse: ({ type, lucky }) => (type === 'spin' ? (lucky === true ? 'lucky' : 'spin') : type === 'cash' ? type : null),
  play(table, move, stake, ctx) {
    table.full = null;
    if (move === 'cash') {
      const amount = worth(table, stake);
      if (amount === 0) return null;
      table.filled = [0, 0, 0];
      table.sign = null;
      return { pay: amount };
    }
    let ticket = ctx.random(100);
    const sign = signs(move === 'lucky' ? LUCKY_RING_CHANCES : RING_CHANCES).find(([, chance]) => (ticket -= chance) < 0)![0];
    table.sign = sign;
    if (sign === 'skull') table.filled = table.filled.map((f) => Math.max(0, f - 1));
    const ring = ORDER.indexOf(sign);
    if (ring < 0) return { bet: true };
    if (++table.filled[ring]! < RINGS[ring]!.length) return { bet: true };
    table.filled[ring]!--;
    table.full = ring;
    return { bet: true, pay: pay(stake, RINGS[ring]!.at(-1)!) };
  },
  worth,
  running: () => false,
  view: (table) => table,
});

function worth({ filled }: RingsMine, stake: number): number {
  return filled.reduce((sum, f, ring) => sum + (f > 0 ? pay(stake, RINGS[ring]![f - 1]!) : 0), 0);
}
