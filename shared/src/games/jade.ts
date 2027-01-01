import {
  JADE_CARDS, JADE_MAX, JADE_MIN, JADE_PLACES, JADE_TOOLS, JADE_WHO, jadeReach,
  type JadeCard, type JadeLog, type JadeMarks, type JadeMove, type JadePlace, type JadeTip, type JadeTool, type JadeView, type JadeWho,
} from '../jade.ts';
import { copy, isRecord, type Ctx, type GameModule } from './module.ts';

interface JadeSeat {
  id: string;
  hand: JadeCard[];
  at: JadePlace;
  /** Hat falsch angeklagt: fragt nicht mehr, zeigt aber weiter Karten. */
  out: boolean;
  seen: { from: string; card: JadeCard; n: number }[];
  marks: JadeMarks;
  wins: number;
}
export interface JadeState {
  round: number;
  phase: 'play' | 'done';
  solution: JadeTip;
  open: JadeCard[];
  /** In Zugreihenfolge. */
  seats: JadeSeat[];
  turn: string;
  /** Zählt die Züge, damit ein alter Klick nicht im nächsten Zug landet. */
  turns: number;
  step: 'ask' | 'show' | 'after';
  shower: string | null;
  log: JadeLog[];
  winner: string | null;
}

const START: JadePlace = 'bridge';
const MARKS = new RegExp(`^[ xo?]{${JADE_CARDS.length}}$`);
const players = (ctx: Ctx) => ctx.seats.filter((s) => s.role === 'player');

function shuffle<T>(list: readonly T[], ctx: Ctx): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = ctx.random(i + 1);
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

function begin(round: number, ctx: Ctx, old: JadeSeat[]): JadeState | null {
  const ids = players(ctx).filter((p) => p.connected).map((p) => p.id);
  if (ids.length < JADE_MIN || ids.length > JADE_MAX) return null;
  const pick = <T>(list: readonly T[]): T => list[ctx.random(list.length)]!;
  const solution: JadeTip = { who: pick(JADE_WHO), tool: pick(JADE_TOOLS), place: pick(JADE_PLACES) };
  const deck = shuffle(JADE_CARDS.filter((c) => !Object.values(solution).includes(c)), ctx);
  // Alle bekommen gleich viele Karten. Was übrig bleibt, liegt offen.
  const each = Math.floor(deck.length / ids.length);
  const seats = ids.map((id, i): JadeSeat => ({
    id, hand: inOrder(deck.slice(i * each, (i + 1) * each)), at: START, out: false, seen: [], marks: {}, wins: old.find((s) => s.id === id)?.wins ?? 0,
  }));
  return {
    round, phase: 'play', solution, open: inOrder(deck.slice(ids.length * each)), seats, turn: pick(ids), turns: 0, step: 'ask', shower: null, log: [], winner: null,
  };
}
const inOrder = (cards: JadeCard[]): JadeCard[] => [...cards].sort((a, b) => JADE_CARDS.indexOf(a) - JADE_CARDS.indexOf(b));

const seatOf = (state: JadeState, id: string) => state.seats.find((s) => s.id === id);
const matches = (seat: JadeSeat, tip: JadeTip) => seat.hand.filter((c) => c === tip.who || c === tip.tool || c === tip.place);

function finish(state: JadeState, winner: string | null): JadeState {
  const seat = winner === null ? undefined : seatOf(state, winner);
  if (seat) seat.wins++;
  return Object.assign(state, { phase: 'done', winner, shower: null });
}
/** Gibt an die nächste Person weiter, die noch fragen darf. Bleibt nur eine übrig, hat sie gewonnen. */
function pass(state: JadeState, from = state.seats.findIndex((s) => s.id === state.turn)): JadeState {
  const alive = state.seats.filter((s) => !s.out);
  if (alive.length < 2) return finish(state, alive[0]?.id ?? null);
  const n = state.seats.length;
  for (let i = 1; i <= n; i++) {
    const seat = state.seats[(from + i) % n]!;
    if (seat.out) continue;
    return Object.assign(state, { turn: seat.id, turns: state.turns + 1, step: 'ask', shower: null });
  }
  return state;
}

function parseTip(input: Record<string, unknown>): JadeTip | null {
  const { who, tool, place } = input;
  return JADE_WHO.includes(who as JadeWho) && JADE_TOOLS.includes(tool as JadeTool) && JADE_PLACES.includes(place as JadePlace)
    ? { who: who as JadeWho, tool: tool as JadeTool, place: place as JadePlace }
    : null;
}

export const jade: GameModule<JadeState, JadeMove, object, JadeView> = {
  parseOptions: (input) => (isRecord(input) ? {} : null),
  start(_options, ctx) {
    const state = begin(1, ctx, []);
    return state && { state };
  },
  parseMove(input) {
    if (!isRecord(input)) return null;
    if (input.type === 'end' || input.type === 'next') return { type: input.type };
    if (input.type === 'show') return JADE_CARDS.includes(input.card as JadeCard) ? { type: 'show', card: input.card as JadeCard } : null;
    if (input.type === 'notes') {
      if (!isRecord(input.marks)) return null;
      const entries = Object.entries(input.marks);
      return entries.length <= JADE_MAX && entries.every(([, v]) => typeof v === 'string' && MARKS.test(v))
        ? { type: 'notes', marks: Object.fromEntries(entries) as JadeMarks }
        : null;
    }
    const tip = parseTip(input);
    return tip && (input.type === 'ask' || input.type === 'accuse') ? { type: input.type, ...tip } : null;
  },
  // Der Notizblock ersetzt nur seinen vorigen Stand.
  repeatable: (move) => move.type === 'notes',
  move(old, id, move, ctx) {
    if (move.type === 'next') {
      if (old.phase !== 'done' || !players(ctx).some((p) => p.id === id)) return null;
      const state = begin(old.round + 1, ctx, old.seats);
      return state && { state };
    }
    const state = copy(old);
    const seat = seatOf(state, id);
    if (!seat || state.phase === 'done') return null;
    const entry = state.log.at(-1);

    if (move.type === 'notes') {
      if (!Object.keys(move.marks).every((k) => seatOf(state, k))) return null;
      seat.marks = move.marks;
      return { state };
    }
    if (move.type === 'show') {
      if (state.step !== 'show' || state.shower !== id || !entry || !matches(seat, entry).includes(move.card)) return null;
      seatOf(state, entry.by)?.seen.push({ from: id, card: move.card, n: entry.n });
      entry.shower = id;
      return { state: Object.assign(state, { step: 'after', shower: null }) };
    }
    if (state.turn !== id || state.step === 'show') return null;
    if (move.type === 'end') return state.step === 'after' ? { state: pass(state) } : null;

    const { who, tool, place } = move;
    const next: JadeLog = { n: (entry?.n ?? 0) + 1, by: id, kind: move.type, who, tool, place, passed: [], shower: null };
    if (move.type === 'accuse') {
      const { solution } = state;
      if (who === solution.who && tool === solution.tool && place === solution.place) return { state: finish(state, id) };
      state.log.push(next);
      seat.out = true;
      return { state: pass(state) };
    }
    if (state.step !== 'ask' || !jadeReach(seat.at).includes(place)) return null;
    seat.at = place;
    state.log.push(next);
    const from = state.seats.indexOf(seat);
    for (let i = 1; i < state.seats.length; i++) {
      const other = state.seats[(from + i) % state.seats.length]!;
      if (matches(other, next).length > 0) return { state: Object.assign(state, { step: 'show', shower: other.id }) };
      next.passed.push(other.id);
    }
    return { state: Object.assign(state, { step: 'after' }) };
  },
  /** Wer geht, legt die eigenen Karten offen hin. Sonst ließe sich der Fall nicht mehr lösen. */
  sync(old, ctx) {
    const here = new Set(players(ctx).map((p) => p.id));
    if (old.phase === 'done' || old.seats.every((s) => here.has(s.id))) return { state: old };
    const state = copy(old);
    const at = state.seats.findIndex((s) => s.id === state.turn);
    /** Wer nach dem Gehen als Letztes vor der nächsten Person saß. */
    const before = state.seats.slice(0, at).filter((s) => here.has(s.id)).length - 1;
    state.open = inOrder([...state.open, ...state.seats.filter((s) => !here.has(s.id)).flatMap((s) => s.hand)]);
    state.seats = state.seats.filter((s) => here.has(s.id));
    for (const seat of state.seats) seat.marks = Object.fromEntries(Object.entries(seat.marks).filter(([id]) => here.has(id)));
    if (state.seats.filter((s) => !s.out).length < 2) return { state: finish(state, state.seats.find((s) => !s.out)?.id ?? null) };
    if (!here.has(state.turn)) return { state: pass(state, before < 0 ? state.seats.length - 1 : before) };
    if (state.shower !== null && !here.has(state.shower)) return { state: Object.assign(state, { step: 'after', shower: null }) };
    return { state };
  },
  key: (state) => `${state.round}:${state.phase}:${state.turns}:${state.step}`,
  wakeAt: () => null,
  wake: (state) => ({ state }),
  view(state, viewer) {
    const me = seatOf(state, viewer);
    const entry = state.log.at(-1);
    return {
      phase: state.phase,
      round: state.round,
      turn: state.phase === 'done' ? null : state.turn,
      step: state.step,
      shower: state.shower,
      open: state.open,
      log: state.log,
      mine: me
        ? { hand: me.hand, seen: me.seen, marks: me.marks, choices: state.shower === viewer && entry ? matches(me, entry) : [] }
        : null,
      solution: state.phase === 'done' ? state.solution : null,
      winner: state.winner,
      seats: state.seats.map(({ id, at, hand, out, wins }) => ({ id, at, count: hand.length, out, wins })),
    };
  },
};
