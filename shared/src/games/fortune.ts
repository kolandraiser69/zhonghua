import { FORTUNE_MAX, FORTUNE_MS, FORTUNE_TEXT } from '../party.ts';
import { cleanText } from '../protocol.ts';
import type { FortuneMove, FortuneView } from '../views.ts';
import { copy, isRecord, type Ctx, type GameModule } from './module.ts';

interface Options {
  entries: string[];
}
export interface FortuneState extends Options {
  spins: number;
  result: FortuneView['result'];
  before: FortuneView['before'];
  until: number;
  leader: string | null;
}

function readEntries(input: unknown): string[] | null {
  if (!isRecord(input) || !Array.isArray(input.entries) || input.entries.length > FORTUNE_MAX) return null;
  const entries = input.entries.map((e: unknown) => (typeof e === 'string' ? cleanText(e, FORTUNE_TEXT) : ''));
  return entries.length >= 2 && entries.every(Boolean) ? entries : null;
}
const leaderOf = (ctx: Ctx) => ctx.seats.find((s) => s.host)?.id ?? null;
/** Etwas Abstand zum Rand, damit immer klar ist, welches Feld gemeint ist. */
const shift = (ctx: Ctx) => (10 + ctx.random(81)) / 100;

export const fortune: GameModule<FortuneState, FortuneMove, Options, FortuneView> = {
  parseOptions(input) {
    const entries = readEntries(input);
    return entries && { entries };
  },
  start: ({ entries }, ctx) => ({ state: { entries, spins: 0, result: null, before: null, until: 0, leader: leaderOf(ctx) } }),
  parseMove(input) {
    if (!isRecord(input)) return null;
    if (input.type === 'spin' || input.type === 'drop') return { type: input.type };
    const entries = input.type === 'entries' ? readEntries(input) : null;
    return entries && { type: 'entries', entries };
  },
  move(old, id, move, ctx) {
    if (ctx.now < old.until) return null;
    const state = copy(old);
    if (move.type === 'spin') {
      if (ctx.seats.find((s) => s.id === id)?.role !== 'player') return null;
      state.before = old.result;
      state.result = { index: ctx.random(old.entries.length), shift: shift(ctx), by: id };
      state.spins++;
      state.until = ctx.now + FORTUNE_MS;
      return { state };
    }
    if (id !== old.leader) return null;
    if (move.type === 'drop') {
      if (!old.result || old.entries.length <= 2) return null;
      state.entries.splice(old.result.index, 1);
    } else state.entries = move.entries;
    state.result = null;
    state.before = null;
    state.spins++;
    return { state };
  },
  sync: (state, ctx) => ({ state: { ...state, leader: leaderOf(ctx) } }),
  key: (state) => String(state.spins),
  wakeAt: () => null,
  wake: (state) => ({ state }),
  view: (state) => state,
};
