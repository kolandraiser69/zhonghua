import { HALMA_CELLS, HALMA_MAX, HALMA_SEATS, halmaCorner, type Hex } from '../boards.ts';
import type { HalmaMove, HalmaView } from '../views.ts';
import { cell } from './duel.ts';
import { copy, isRecord, type Ctx, type GameModule } from './module.ts';

export interface HalmaState {
  round: number;
  step: number;
  phase: 'play' | 'done';
  seats: { id: string; corner: number }[];
  /** Ecke der Person, der der Stein gehört. */
  cells: (number | null)[];
  turn: number;
  path: number[];
  winner: string | null;
}

const name = ({ q, r }: Hex): string => `${q},${r}`;
const INDEX = new Map(HALMA_CELLS.map((h, i) => [name(h), i]));
const CORNERS = HALMA_CELLS.map(halmaCorner);
const WAYS = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]] as const;
const step = (from: number, [dq, dr]: readonly [number, number], n = 1): number | undefined => {
  const { q, r } = HALMA_CELLS[from]!;
  return INDEX.get(name({ q: q + dq * n, r: r + dr * n }));
};
const goalOf = (corner: number): number => (corner + 3) % 6;

/** Alle Ziele eines Steins mit dem Weg dorthin: ein Schritt oder beliebig viele Sprünge. */
export function ways(cells: HalmaState['cells'], from: number): Map<number, number[]> {
  const corner = cells[from]!;
  const board = cells.map((c, i) => (i === from ? null : c));
  const jumps = new Map<number, number[]>([[from, [from]]]);
  for (const [at, path] of jumps) {
    for (const way of WAYS) {
      const [over, to] = [step(at, way), step(at, way, 2)];
      if (over === undefined || to === undefined || board[over] === null || board[to] !== null || jumps.has(to)) continue;
      jumps.set(to, [...path, to]);
    }
  }
  jumps.delete(from);
  for (const way of WAYS) {
    const to = step(from, way);
    if (to !== undefined && board[to] === null) jumps.set(to, [from, to]);
  }
  // Was im Ziel ist, bleibt im Ziel.
  if (CORNERS[from] === goalOf(corner)) for (const to of jumps.keys()) if (CORNERS[to] !== goalOf(corner)) jumps.delete(to);
  return jumps;
}

function legalFor(state: HalmaState): Record<number, number[]> {
  const corner = state.seats[state.turn]!.corner;
  const legal: Record<number, number[]> = {};
  state.cells.forEach((c, from) => {
    const to = c === corner ? [...ways(state.cells, from).keys()] : [];
    if (to.length > 0) legal[from] = to;
  });
  return legal;
}

const inGoal = (state: HalmaState, corner: number): number =>
  state.cells.filter((c, i) => c === corner && CORNERS[i] === goalOf(corner)).length;
/** Das Ziel ist voll und mindestens ein eigener Stein dabei. So kann niemand den Sieg blockieren. */
const arrived = (state: HalmaState, corner: number): boolean =>
  inGoal(state, corner) > 0 && state.cells.every((c, i) => CORNERS[i] !== goalOf(corner) || c !== null);

const players = (ctx: Ctx) => ctx.seats.filter((s) => s.role === 'player');

function begin(round: number, order: string[], ctx: Ctx): HalmaState | null {
  const here = players(ctx).filter((p) => p.connected).map((p) => p.id);
  // Bei der Revanche beginnt die nächste Person.
  const known = order.filter((id) => here.includes(id));
  const ids = [...known.slice(1), ...here.filter((id) => !known.includes(id)), ...known.slice(0, 1)];
  const corners = HALMA_SEATS[ids.length];
  if (!corners || ids.length > HALMA_MAX) return null;
  return {
    round,
    step: 0,
    phase: 'play',
    seats: ids.map((id, i) => ({ id, corner: corners[i]! })),
    cells: CORNERS.map((c) => (c !== null && corners.includes(c) ? c : null)),
    turn: 0,
    path: [],
    winner: null,
  };
}

/** Weiter zur nächsten Person, die ziehen kann. */
function advance(state: HalmaState): void {
  for (let i = 0; i < state.seats.length; i++) {
    state.turn = (state.turn + 1) % state.seats.length;
    if (Object.keys(legalFor(state)).length > 0) return;
  }
  state.phase = 'done';
}

export const halma: GameModule<HalmaState, HalmaMove, Record<string, never>, HalmaView> = {
  parseOptions: (input) => (isRecord(input) ? {} : null),
  start(_, ctx) {
    const state = begin(1, [], ctx);
    return state && { state };
  },
  parseMove(input) {
    if (!isRecord(input)) return null;
    if (input.type === 'next') return { type: 'next' };
    const [from, to] = [cell(input.from, HALMA_CELLS.length), cell(input.to, HALMA_CELLS.length)];
    return input.type === 'move' && from !== null && to !== null ? { type: 'move', from, to } : null;
  },
  move(old, id, move, ctx) {
    if (move.type === 'next') {
      if (old.phase !== 'done' || !players(ctx).some((p) => p.id === id)) return null;
      const state = begin(old.round + 1, old.seats.map((s) => s.id), ctx);
      return state && { state };
    }
    const seat = old.seats[old.turn];
    if (old.phase === 'done' || seat?.id !== id || old.cells[move.from] !== seat.corner) return null;
    const path = ways(old.cells, move.from).get(move.to);
    if (!path) return null;
    const state = copy(old);
    state.step++;
    state.cells[move.from] = null;
    state.cells[move.to] = seat.corner;
    state.path = path;
    if (arrived(state, seat.corner)) {
      state.phase = 'done';
      state.winner = id;
    } else advance(state);
    return { state };
  },
  sync(old, ctx) {
    const here = new Set(players(ctx).map((p) => p.id));
    if (old.phase === 'done' || old.seats.every((s) => here.has(s.id))) return { state: old };
    const state = copy(old);
    state.step++;
    const following = [...state.seats.slice(state.turn), ...state.seats.slice(0, state.turn)].find((s) => here.has(s.id));
    state.seats = state.seats.filter((s) => here.has(s.id));
    state.cells = state.cells.map((c) => (state.seats.some((s) => s.corner === c) ? c : null));
    state.path = [];
    state.turn = Math.max(0, state.seats.findIndex((s) => s.id === following?.id));
    if (state.seats.length < 2) {
      state.phase = 'done';
      state.winner = state.seats[0]?.id ?? null;
    }
    return { state };
  },
  key: (state) => `${state.round}:${state.step}`,
  wakeAt: () => null,
  wake: (state) => ({ state }),
  view(state, viewer) {
    const turn = state.phase === 'play' ? state.seats[state.turn]!.id : null;
    return {
      phase: state.phase,
      round: state.round,
      seats: state.seats.map((s) => ({ ...s, home: inGoal(state, s.corner) })),
      cells: state.cells,
      turn,
      legal: turn === viewer ? legalFor(state) : {},
      path: state.path,
      winner: state.winner,
    };
  },
};
