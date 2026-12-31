import { PAIR_COUNTS } from '../boards.ts';
import type { PairsMove, PairsView } from '../views.ts';
import { cell } from './duel.ts';
import { copy, isRecord, type Ctx, type GameModule } from './module.ts';

interface Options {
  /** Zahl der Paare. */
  count: number;
}
export interface PairsState extends Options {
  round: number;
  step: number;
  phase: 'play' | 'done';
  cards: { motif: number; owner: string | null }[];
  open: number[];
  /** Zwei verschiedene liegen offen, bis zu diesem Zeitpunkt. */
  until: number | null;
  seats: { id: string; pairs: number }[];
  turn: number;
  found: PairsView['found'];
}

/** So lange bleiben zwei verschiedene Karten offen. */
export const LOOK_MS = 1_800;
const players = (ctx: Ctx) => ctx.seats.filter((s) => s.role === 'player');

function begin({ count }: Options, round: number, order: string[], ctx: Ctx): PairsState | null {
  const here = players(ctx).filter((p) => p.connected).map((p) => p.id);
  const known = order.filter((id) => here.includes(id));
  const ids = [...known.slice(1), ...here.filter((id) => !known.includes(id)), ...known.slice(0, 1)];
  if (ids.length < 2) return null;
  // Aus dem größten Satz werden so viele Motive gezogen wie nötig.
  const draw = <T>(from: T[]): T => from.splice(ctx.random(from.length), 1)[0]!;
  const all = Array.from({ length: Math.max(...PAIR_COUNTS) }, (_, i) => i);
  const motifs = Array.from({ length: count }, () => draw(all));
  const deck = [...motifs, ...motifs];
  return {
    count,
    round,
    step: 0,
    phase: 'play',
    cards: Array.from({ length: count * 2 }, () => ({ motif: draw(deck), owner: null })),
    open: [],
    until: null,
    seats: ids.map((id) => ({ id, pairs: 0 })),
    turn: 0,
    found: null,
  };
}

/** Deckt zwei verschiedene Karten wieder zu, die nächste Person ist dran. */
function cover(state: PairsState): void {
  if (state.until === null) return;
  state.open = [];
  state.until = null;
  state.step++;
  state.turn = (state.turn + 1) % state.seats.length;
}

export const pairs: GameModule<PairsState, PairsMove, Options, PairsView> = {
  parseOptions(input) {
    const count = isRecord(input) && PAIR_COUNTS.find((n) => n === input.count);
    return count ? { count } : null;
  },
  start(options, ctx) {
    const state = begin(options, 1, [], ctx);
    return state && { state };
  },
  parseMove(input) {
    if (!isRecord(input)) return null;
    if (input.type === 'next') return { type: 'next' };
    const at = cell(input.at, Math.max(...PAIR_COUNTS) * 2);
    return input.type === 'flip' && at !== null ? { type: 'flip', at } : null;
  },
  move(old, id, move, ctx) {
    if (move.type === 'next') {
      if (old.phase !== 'done' || !players(ctx).some((p) => p.id === id)) return null;
      const state = begin(old, old.round + 1, old.seats.map((s) => s.id), ctx);
      return state && { state };
    }
    const state = copy(old);
    const seat = state.seats[state.turn];
    const card = state.cards[move.at];
    if (state.phase === 'done' || state.until !== null || seat?.id !== id) return null;
    if (!card || card.owner || state.open.includes(move.at)) return null;
    state.step++;
    state.found = null;
    state.open.push(move.at);
    if (state.open.length < 2) return { state };
    const [first, second] = state.open.map((at) => state.cards[at]!) as [PairsState['cards'][number], PairsState['cards'][number]];
    if (first.motif !== second.motif) {
      state.until = ctx.now + LOOK_MS;
      return { state };
    }
    first.owner = second.owner = id;
    seat.pairs++;
    state.open = [];
    state.found = { id, count: seat.pairs };
    if (state.cards.every((c) => c.owner)) state.phase = 'done';
    return { state };
  },
  sync(old, ctx) {
    const here = new Set(players(ctx).map((p) => p.id));
    if (old.phase === 'done' || old.seats.every((s) => here.has(s.id))) return { state: old };
    const state = copy(old);
    state.step++;
    const current = state.seats[state.turn]!.id;
    const following = [...state.seats.slice(state.turn), ...state.seats.slice(0, state.turn)].find((s) => here.has(s.id));
    state.seats = state.seats.filter((s) => here.has(s.id));
    state.turn = Math.max(0, state.seats.findIndex((s) => s.id === following?.id));
    if (following?.id !== current) {
      state.open = [];
      state.until = null;
    }
    if (state.seats.length < 2) state.phase = 'done';
    return { state };
  },
  key: (state) => `${state.round}:${state.step}`,
  wakeAt: (state) => (state.phase === 'play' ? state.until : null),
  wake(old, ctx) {
    if (old.until === null || ctx.now < old.until) return { state: old };
    const state = copy(old);
    cover(state);
    return { state };
  },
  view(state) {
    const best = Math.max(...state.seats.map((s) => s.pairs), 0);
    const done = state.phase === 'done';
    return {
      phase: state.phase,
      round: state.round,
      cards: state.cards.map(({ motif, owner }, i) => ({ motif: owner || state.open.includes(i) ? motif : null, owner })),
      open: state.open,
      seats: state.seats,
      turn: done ? null : (state.seats[state.turn]?.id ?? null),
      found: state.found,
      winners: done ? state.seats.filter((s) => s.pairs === best).map((s) => s.id) : [],
    };
  },
};
