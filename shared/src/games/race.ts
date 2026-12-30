import type { BetView, RaceRun, RaceView } from '../views.ts';
import { betGame } from './bets.ts';

export const HORSES = 6;
/** Namen, die in allen sechs Sprachen funktionieren. */
const NAMES = [
  'Espresso', 'Domino', 'Safari', 'Karamel', 'Mikado', 'Tornado', 'Bamboo', 'Polka',
  'Samba', 'Nimbus', 'Paprika', 'Tango', 'Saturn', 'Mokka', 'Wasabi', 'Bora',
];
const START_DELAY = 2500;
const AFTER_FINISH = 1200;

export interface RaceTable {
  horses: { name: string; weight: number; odds: number }[];
  startsAt: number | null;
  runs: RaceRun[] | null;
  winner: number | null;
}

/** Quote mit einer Nachkommastelle. Fünf Prozent bleiben beim Haus. */
export const oddsFor = (weight: number, sum: number): number => Math.max(11, Math.floor((9.5 * sum) / weight)) / 10;

export const raceChange = (table: Pick<RaceTable, 'horses' | 'winner'>, bets: number[]): number => {
  const staked = bets.reduce((a, b) => a + b, 0);
  if (table.winner === null) return 0;
  return Math.round((bets[table.winner] ?? 0) * table.horses[table.winner]!.odds) - staked;
};

export const race = betGame<RaceTable, Omit<RaceView, keyof BetView>>({
  spots: HORSES,

  prepare(_table, ctx) {
    const names = [...NAMES];
    const picked = Array.from({ length: HORSES }, () => ({
      name: names.splice(ctx.random(names.length), 1)[0]!,
      weight: 2 + ctx.random(11),
    }));
    const sum = picked.reduce((n, h) => n + h.weight, 0);
    return {
      horses: picked.map((h) => ({ ...h, odds: oddsFor(h.weight, sum) })),
      startsAt: null,
      runs: null,
      winner: null,
    };
  },

  run(table, ctx) {
    // Platz für Platz nach Stärke ziehen, danach passende Zeiten vergeben.
    const open = table.horses.map((_, i) => i);
    const order: number[] = [];
    while (open.length > 0) {
      let ticket = ctx.random(open.reduce((n, i) => n + table.horses[i]!.weight, 0));
      const at = open.findIndex((i) => (ticket -= table.horses[i]!.weight) < 0);
      order.push(...open.splice(at, 1));
    }
    const runs: RaceRun[] = [];
    let finish = 11_000 + ctx.random(1500);
    for (const horse of order) {
      runs[horse] = { finish, sway: (15 + ctx.random(35)) / 1000, phase: ctx.random(628) / 100 };
      finish += 150 + ctx.random(650);
    }
    table.winner = order[0]!;
    table.runs = runs;
    table.startsAt = ctx.now + START_DELAY;
    return START_DELAY + Math.max(...runs.map((r) => r.finish)) + AFTER_FINISH;
  },

  change: raceChange,

  view: (table) => ({
    horses: table.horses.map(({ name, odds }) => ({ name, odds })),
    startsAt: table.startsAt,
    runs: table.runs,
  }),
});
