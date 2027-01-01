import { FIVES, type FivesKind, type FivesMove, type FivesView } from '../views.ts';
import { TWISTS } from '../effects.ts';
import { copy, isRecord, type Ctx, type GameModule } from './module.ts';

interface FivesSeat {
  id: string;
  card: Partial<Record<FivesKind, number>>;
  /** Offene Bonuswürfe. Pro Zug gilt höchstens einer. */
  extra: number;
}
export interface FivesState {
  round: number;
  step: number;
  phase: 'play' | 'done';
  seats: FivesSeat[];
  turn: number;
  dice: number[];
  kept: boolean[];
  /** Würfe in diesem Zug, höchstens 3, mit Bonuswurf 4. */
  rolls: number;
  last: FivesView['last'];
  /** Eingriffe der Zuschauer in dieser Runde. */
  twists: number;
}

const UPPER = ['ones', 'twos', 'threes', 'fours', 'fives', 'sixes'] as const;
const BONUS_FROM = 63;
const BONUS = 35;

export function points(kind: FivesKind, dice: number[]): number {
  const upper = UPPER.findIndex((k) => k === kind) + 1;
  const sum = dice.reduce((a, b) => a + b, 0);
  if (upper > 0) return dice.filter((d) => d === upper).length * upper;
  const counts = [1, 2, 3, 4, 5, 6].map((n) => dice.filter((d) => d === n).length);
  const most = Math.max(...counts);
  const run = (length: number) =>
    [0, 1, 2, 3, 4, 5].some((from) => from + length <= 6 && counts.slice(from, from + length).every((n) => n > 0));
  switch (kind) {
    case 'threeKind':
      return most >= 3 ? sum : 0;
    case 'fourKind':
      return most >= 4 ? sum : 0;
    case 'fullHouse':
      return most === 5 || (counts.includes(3) && counts.includes(2)) ? 25 : 0;
    case 'smallRun':
      return run(4) ? 30 : 0;
    case 'largeRun':
      return run(5) ? 40 : 0;
    case 'fiveKind':
      return most === 5 ? 50 : 0;
    default:
      return sum;
  }
}

export function totals(card: FivesSeat['card']) {
  const upper = UPPER.reduce((n, k) => n + (card[k] ?? 0), 0);
  const bonus = upper >= BONUS_FROM ? BONUS : 0;
  return { upper, bonus, total: Object.values(card).reduce((a, b) => a + b, 0) + bonus };
}

const players = (ctx: Ctx) => ctx.seats.filter((s) => s.role === 'player');
const full = (seat: FivesSeat): boolean => FIVES.every((k) => seat.card[k] !== undefined);

function begin(round: number, ctx: Ctx, order: string[]): FivesState {
  const here = players(ctx).filter((p) => p.connected).map((p) => p.id);
  // Bei der Revanche beginnt die nächste Person.
  const known = order.filter((id) => here.includes(id));
  const ids = [...known.slice(1), ...here.filter((id) => !known.includes(id)), ...known.slice(0, 1)];
  return {
    round,
    step: 0,
    phase: 'play',
    seats: ids.map((id) => ({ id, card: {}, extra: 0 })),
    turn: 0,
    dice: [],
    kept: [false, false, false, false, false],
    rolls: 0,
    last: null,
    twists: 0,
  };
}

/** Wie oft die Person am Zug noch würfeln darf. */
const rollsLeft = (state: FivesState): number => Math.max(0, (state.seats[state.turn]?.extra ? 4 : 3) - state.rolls);

const freshTurn = (state: FivesState): void => {
  state.dice = [];
  state.kept = [false, false, false, false, false];
  state.rolls = 0;
};

export const fives: GameModule<FivesState, FivesMove, Record<string, never>, FivesView> = {
  parseOptions: (input) => (isRecord(input) ? {} : null),
  start(_, ctx) {
    const state = begin(1, ctx, []);
    return state.seats.length > 0 ? { state } : null;
  },
  parseMove(input) {
    if (!isRecord(input)) return null;
    if (input.type === 'next') return { type: 'next' };
    if (input.type === 'roll') {
      const { keep } = input;
      return Array.isArray(keep) && keep.length === 5 && keep.every((k) => typeof k === 'boolean')
        ? { type: 'roll', keep: keep as boolean[] }
        : null;
    }
    const kind = FIVES.find((k) => k === input.kind);
    return input.type === 'write' && kind ? { type: 'write', kind } : null;
  },
  move(old, id, move, ctx) {
    if (move.type === 'next') {
      if (old.phase !== 'done' || !players(ctx).some((p) => p.id === id)) return null;
      return { state: begin(old.round + 1, ctx, old.seats.map((s) => s.id)) };
    }
    const state = copy(old);
    const seat = state.seats[state.turn];
    if (state.phase === 'done' || seat?.id !== id) return null;
    state.step++;
    if (move.type === 'roll') {
      // Alle Würfel zu behalten wäre ein verschenkter Wurf.
      if (rollsLeft(state) === 0 || (state.rolls > 0 && move.keep.every(Boolean))) return null;
      state.kept = state.rolls === 0 ? state.kept : move.keep;
      state.dice = state.kept.map((k, i) => (k ? state.dice[i]! : ctx.random(6) + 1));
      if (state.rolls++ === 3) seat.extra--;
      state.last = null;
      return { state };
    }
    if (state.rolls === 0 || seat.card[move.kind] !== undefined) return null;
    seat.card[move.kind] = points(move.kind, state.dice);
    state.last = { id, kind: move.kind, points: seat.card[move.kind]! };
    if (state.seats.every(full)) state.phase = 'done';
    else do state.turn = (state.turn + 1) % state.seats.length; while (full(state.seats[state.turn]!));
    freshTurn(state);
    return { state };
  },
  sync(old, ctx) {
    const here = new Set(players(ctx).map((p) => p.id));
    if (old.phase === 'done' || old.seats.every((s) => here.has(s.id))) return { state: old };
    const state = copy(old);
    const current = state.seats[state.turn]!.id;
    // Fehlt die Person am Zug, ist die nächste Anwesende dran.
    const following = [...state.seats.slice(state.turn), ...state.seats.slice(0, state.turn)].find((s) => here.has(s.id) && !full(s));
    state.seats = state.seats.filter((s) => here.has(s.id));
    state.step++;
    if (following) state.turn = state.seats.findIndex((s) => s.id === following.id);
    else state.phase = 'done';
    if (following?.id !== current) freshTurn(state);
    return { state };
  },
  /** Bonuswurf: Alle dürfen einmal ein viertes Mal würfeln. Geht nur, wenn alle noch Züge dafür haben. */
  twist(old) {
    const open = (seat: FivesSeat) => FIVES.length - Object.keys(seat.card).length;
    if (old.phase !== 'play' || old.twists >= TWISTS || old.seats.some((s) => open(s) <= s.extra)) return null;
    const state = copy(old);
    state.step++;
    state.twists++;
    for (const seat of state.seats) seat.extra++;
    return { state };
  },
  key: (state) => `${state.round}:${state.step}`,
  wakeAt: () => null,
  wake: (state) => ({ state }),
  view(state, viewer) {
    const current = state.seats[state.turn];
    const seats = state.seats.map((s) => ({ id: s.id, card: s.card, extra: s.extra, ...totals(s.card) }));
    const best = Math.max(0, ...seats.map((s) => s.total));
    const options: FivesView['options'] = {};
    if (state.phase === 'play' && current?.id === viewer && state.rolls > 0) {
      for (const kind of FIVES) if (current.card[kind] === undefined) options[kind] = points(kind, state.dice);
    }
    return {
      phase: state.phase,
      round: state.round,
      seats,
      turn: state.phase === 'play' ? (current?.id ?? null) : null,
      dice: state.dice,
      kept: state.kept,
      rolls: state.rolls,
      left: state.phase === 'play' ? rollsLeft(state) : 0,
      options,
      last: state.last,
      winners: state.phase === 'done' ? seats.filter((s) => s.total === best).map((s) => s.id) : [],
    };
  },
};
