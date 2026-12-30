import { freeAfter, SLOT_BONUS, SLOT_PAYS, SLOT_SIZE, SLOT_SIZES, slotFrames, tumble, type SlotRound, type SlotStep } from '../slots.ts';
import type { GemsMine } from '../views.ts';
import type { Ctx } from './module.ts';
import { soloGame } from './solo.ts';

/** Häufigkeit der sechs Steine und des Bonus, von 1000. */
const WEIGHTS = [100, 130, 160, 190, 204, 206, 10];
const SIGNS = `012345${SLOT_BONUS}`;
/** Höchstgewinn als Vielfaches des Einsatzes. */
export const SLOT_MAX = 1000;

const bucket = (n: number): number => SLOT_SIZES.findLastIndex((size) => n >= size);

/** Zusammenhängende gleiche Steine, waagrecht und senkrecht. */
export function clusters(grid: string): number[][] {
  const seen = new Set<number>();
  const found: number[][] = [];
  for (let start = 0; start < grid.length; start++) {
    if (seen.has(start) || grid[start] === SLOT_BONUS) continue;
    const group = [start];
    seen.add(start);
    for (const at of group) {
      const col = at % SLOT_SIZE;
      for (const next of [at - SLOT_SIZE, at + SLOT_SIZE, col > 0 ? at - 1 : -1, col < SLOT_SIZE - 1 ? at + 1 : -1]) {
        if (grid[next] === grid[start] && !seen.has(next)) {
          seen.add(next);
          group.push(next);
        }
      }
    }
    if (group.length >= SLOT_SIZES[0]) found.push(group);
  }
  return found;
}

/** Würfelt eine ganze Runde samt Freispielen aus. */
export function slotRound(stake: number, random: Ctx['random']): SlotRound {
  const draw = (): string => {
    let ticket = random(1000);
    return SIGNS[WEIGHTS.findIndex((w) => (ticket -= w) < 0)]!;
  };
  const limit = stake * SLOT_MAX;
  const spins: SlotStep[][] = [];
  let total = 0;
  let free = 0;
  let factor = 1;
  for (let spin = 0; spin <= free && total < limit; spin++) {
    // In Freispielen wächst der Faktor weiter, sonst beginnt er bei jeder Drehung neu.
    let grid = Array.from({ length: SLOT_SIZE ** 2 }, draw).join('');
    const steps: SlotStep[] = [];
    for (;;) {
      const wins = clusters(grid).map((cells) => {
        const amount = Math.min(limit - total, (stake * SLOT_PAYS[Number(grid[cells[0]!])]![bucket(cells.length)]! * factor) / 10);
        total += amount;
        return { cells, amount };
      });
      steps.push({ grid, wins, factor });
      if (wins.length === 0 || total >= limit) break;
      factor++;
      grid = tumble(grid, new Set(wins.flatMap((w) => w.cells)), draw).grid;
    }
    spins.push(steps);
    free = freeAfter(free, spin, grid);
    if (spin === 0) factor = 1;
  }
  return { spins, total };
}

export const gems = soloGame<GemsMine, 'spin', GemsMine>({
  fresh: () => ({ round: null }),
  parse: ({ type }) => (type === 'spin' ? type : null),
  play(table, _move, stake, ctx) {
    table.round = slotRound(stake, ctx.random);
    return { bet: true, pay: table.round.total, wait: slotFrames(table.round).reduce((n, f) => n + f.ms, 0) };
  },
  worth: () => 0,
  running: () => false,
  view: (table) => table,
});
