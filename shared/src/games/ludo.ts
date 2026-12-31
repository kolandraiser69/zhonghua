import { LUDO_MAX } from '../boards.ts';
import type { LudoMove, LudoView } from '../views.ts';
import { cell } from './duel.ts';
import { copy, isRecord, type Ctx, type GameModule } from './module.ts';

interface LudoSeat {
  id: string;
  corner: number;
  pieces: number[];
}
export interface LudoState {
  round: number;
  step: number;
  phase: 'play' | 'done';
  seats: LudoSeat[];
  turn: number;
  die: number | null;
  /** Würfe ohne Sechs, wenn nichts auf der Laufbahn ziehen kann. */
  tries: number;
  rolls: number;
  last: LudoView['last'];
  winner: string | null;
}

const TRACK = 40;
const END = 43;
const TRIES = 3;
/** Feld auf der gemeinsamen Laufbahn, null zu Hause und im Ziel. */
export const fieldOf = (corner: number, progress: number): number | null =>
  progress < 0 || progress >= TRACK ? null : (progress + corner * 10) % TRACK;

const target = (progress: number, die: number): number | null => {
  if (progress < 0) return die === 6 ? 0 : null;
  return progress + die <= END ? progress + die : null;
};

/** Welche Figuren mit diesem Wurf ziehen dürfen. Rauskommen und das Startfeld räumen gehen vor. */
export function options({ pieces }: LudoSeat, die: number): number[] {
  const can = pieces.flatMap((progress, i) => {
    const to = target(progress, die);
    if (to === null || pieces.includes(to)) return [];
    // Im Ziel wird nicht übersprungen.
    return to >= TRACK && pieces.some((p) => p >= TRACK && p > progress && p < to) ? [] : [i];
  });
  const waiting = pieces.some((p) => p < 0);
  const leaving = can.filter((i) => pieces[i]! < 0);
  if (leaving.length > 0) return leaving.slice(0, 1);
  const clearing = waiting ? can.filter((i) => pieces[i] === 0) : [];
  return clearing.length > 0 ? clearing : can;
}

/** Drei Versuche, wenn nur noch eine Sechs weiterhilft. */
const needsSix = (seat: LudoSeat): boolean =>
  seat.pieces.some((p) => p < 0) && [1, 2, 3, 4, 5].every((die) => options(seat, die).length === 0);

const players = (ctx: Ctx) => ctx.seats.filter((s) => s.role === 'player');

function begin(round: number, order: string[], ctx: Ctx): LudoState | null {
  const here = players(ctx).filter((p) => p.connected).map((p) => p.id);
  const known = order.filter((id) => here.includes(id));
  const ids = [...known.slice(1), ...here.filter((id) => !known.includes(id)), ...known.slice(0, 1)];
  if (ids.length < 2 || ids.length > LUDO_MAX) return null;
  return {
    round,
    step: 0,
    phase: 'play',
    seats: ids.map((id, i) => ({ id, corner: ids.length === 2 ? i * 2 : i, pieces: [-1, -1, -1, -1] })),
    turn: 0,
    die: null,
    tries: 0,
    rolls: 0,
    last: null,
    winner: null,
  };
}

function advance(state: LudoState): void {
  state.turn = (state.turn + 1) % state.seats.length;
  state.die = null;
  state.tries = 0;
}

export const ludo: GameModule<LudoState, LudoMove, Record<string, never>, LudoView> = {
  parseOptions: (input) => (isRecord(input) ? {} : null),
  start(_, ctx) {
    const state = begin(1, [], ctx);
    return state && { state };
  },
  parseMove(input) {
    if (!isRecord(input)) return null;
    if (input.type === 'roll' || input.type === 'next') return { type: input.type };
    const piece = cell(input.piece, 4);
    return input.type === 'move' && piece !== null ? { type: 'move', piece } : null;
  },
  move(old, id, move, ctx) {
    if (move.type === 'next') {
      if (old.phase !== 'done' || !players(ctx).some((p) => p.id === id)) return null;
      const state = begin(old.round + 1, old.seats.map((s) => s.id), ctx);
      return state && { state };
    }
    const state = copy(old);
    const seat = state.seats[state.turn];
    if (state.phase === 'done' || seat?.id !== id) return null;
    state.step++;
    if (move.type === 'roll') {
      if (state.die !== null) return null;
      const die = ctx.random(6) + 1;
      const again = needsSix(seat);
      const stuck = options(seat, die).length === 0;
      state.rolls++;
      state.last = { id, die, hit: null, stuck };
      if (!stuck) state.die = die;
      else if (die !== 6 && !(again && ++state.tries < TRIES)) advance(state);
      return { state };
    }
    if (state.die === null || !options(seat, state.die).includes(move.piece)) return null;
    const { die } = state;
    const to = target(seat.pieces[move.piece]!, die)!;
    seat.pieces[move.piece] = to;
    const field = fieldOf(seat.corner, to);
    for (const foe of state.seats) {
      if (foe === seat || field === null) continue;
      const at = foe.pieces.findIndex((p) => fieldOf(foe.corner, p) === field);
      if (at < 0) continue;
      foe.pieces[at] = -1;
      state.last = { id, die, hit: foe.id, stuck: false };
    }
    if (seat.pieces.every((p) => p >= TRACK)) {
      state.phase = 'done';
      state.winner = id;
      state.die = null;
    } else if (die === 6) {
      state.die = null;
      state.tries = 0;
    } else advance(state);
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
      state.die = null;
      state.tries = 0;
    }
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
    const seat = state.seats[state.turn];
    return {
      phase: state.phase,
      round: state.round,
      seats: state.seats,
      turn: state.phase === 'play' ? seat!.id : null,
      die: state.die,
      options: state.phase === 'play' && state.die !== null && seat!.id === viewer ? options(seat!, state.die) : [],
      rolls: state.rolls,
      last: state.last,
      winner: state.winner,
    };
  },
};
