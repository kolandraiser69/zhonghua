import { pay, ROAD_LEVELS, roadFactor, ROADS, type RoadLevel } from '../odds.ts';
import type { ChickenMine } from '../views.ts';
import { soloGame } from './solo.ts';

type Move = { type: 'go'; level: RoadLevel } | { type: 'step' | 'cash' };

/** Spur für Spur über die Straße. Ob ein Auto kommt, entscheidet sich erst beim Schritt. */
export const chicken = soloGame<ChickenMine, Move, ChickenMine>({
  fresh: () => ({ level: 'easy', lane: 0, phase: 'ready' }),
  parse({ type, level }) {
    if (type === 'step' || type === 'cash') return { type };
    return type === 'go' && ROAD_LEVELS.includes(level as RoadLevel) ? { type, level: level as RoadLevel } : null;
  },
  play(table, move, stake, ctx) {
    if (move.type === 'cash') {
      if (table.phase !== 'run' || table.lane === 0) return null;
      table.phase = 'home';
      return { pay: pay(stake, roadFactor(table.level, table.lane)) };
    }
    if ((move.type === 'go') === (table.phase === 'run')) return null;
    if (move.type === 'go') Object.assign(table, { level: move.level, lane: 0, phase: 'run' });
    const bet = move.type === 'go';
    table.lane++;
    if (ctx.random(100) >= ROADS[table.level].safe) {
      table.phase = 'hit';
      return { bet, pay: 0 };
    }
    if (table.lane < ROADS[table.level].lanes) return { bet };
    table.phase = 'home';
    return { bet, pay: pay(stake, roadFactor(table.level, table.lane)) };
  },
  worth: ({ phase, level, lane }, stake) => (phase === 'run' ? pay(stake, roadFactor(level, lane)) : 0),
  running: ({ phase }) => phase === 'run',
  view: (table) => table,
});
