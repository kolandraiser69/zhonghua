import { cleanText } from '../protocol.ts';
import type { BlanksCard, BlanksMove, BlanksView } from '../views.ts';
import { BLANK_ANSWER_MAX, BLANK_GOALS, BLANK_OWN, BLANK_QUESTION_MAX, gapsIn } from '../words.ts';
import { ANSWERS, QUESTIONS } from './blankcards.ts';
import { shuffle } from './cards.ts';
import { copy, isRecord, type Ctx, type GameModule } from './module.ts';

const HAND = 7;
const MINIMUM = 3;

interface Options {
  goal: number;
  own: boolean;
}
interface BlanksSeat {
  id: string;
  hand: string[];
  points: number;
  /** Gelegte Karten in der Reihenfolge der Lücken. */
  played: string[] | null;
}
export interface BlanksState extends Options {
  phase: BlanksView['phase'];
  step: number;
  round: number;
  seats: BlanksSeat[];
  judge: string;
  question: string;
  questions: string[];
  answers: string[];
  /** Selbst geschriebene Karten, bleiben über mehrere Partien. */
  written: Record<string, BlanksCard[]>;
  /** Gelegte Antworten gemischt. Wer sie gelegt hat, verlässt den Server erst nach der Wahl. */
  table: string[];
  chosen: string | null;
  winner: string | null;
  leader: string | null;
}

const playersOf = (ctx: Ctx) => ctx.seats.filter((s) => s.role === 'player').map((s) => s.id);
const leaderOf = (ctx: Ctx) => ctx.seats.find((s) => s.host)?.id ?? null;
const writtenOf = (state: BlanksState, kind: BlanksCard['kind']) =>
  Object.values(state.written).flatMap((cards) => cards.filter((c) => c.kind === kind).map((c) => c.text));

/** Legt eigene Karten so in den Stapel, dass sie bald drankommen. */
function deck(base: string[], own: string[], within: number, random: Ctx['random']): string[] {
  const cards = shuffle(base, random);
  for (const card of shuffle(own, random)) cards.splice(random(Math.min(cards.length, within) + 1), 0, card);
  return cards;
}

function draw(state: BlanksState, ctx: Ctx): string {
  if (state.answers.length === 0) {
    const held = new Set(state.seats.flatMap((s) => [...s.hand, ...(s.played ?? [])]));
    state.answers = shuffle([...ANSWERS, ...writtenOf(state, 'answer')].filter((c) => !held.has(c)), ctx.random);
  }
  return state.answers.shift()!;
}

/** Neue Runde: Wer dazugekommen ist, spielt jetzt mit. */
function deal(state: BlanksState, judge: string, ctx: Ctx): void {
  const old = new Map(state.seats.map((s) => [s.id, s]));
  state.seats = playersOf(ctx).map((id) => ({ ...(old.get(id) ?? { id, hand: [], points: 0 }), played: null }));
  for (const seat of state.seats) while (seat.hand.length < HAND) seat.hand.push(draw(state, ctx));
  if (state.questions.length === 0) state.questions = shuffle([...QUESTIONS, ...writtenOf(state, 'question')], ctx.random);
  Object.assign(state, { phase: 'answer', judge, question: state.questions.shift()!, table: [], chosen: null });
  state.round++;
  state.step++;
}

function begin(state: BlanksState, ctx: Ctx): void {
  const ids = playersOf(ctx);
  state.seats = [];
  state.round = 0;
  state.questions = deck(QUESTIONS, writtenOf(state, 'question'), 8, ctx.random);
  state.answers = deck(ANSWERS, writtenOf(state, 'answer'), ids.length * (HAND + 2), ctx.random);
  deal(state, ids[ctx.random(ids.length)]!, ctx);
}

/** Wer nach `id` wählt. Die Reihenfolge der Lobby zählt. */
function after(state: BlanksState, id: string, ctx: Ctx): string {
  const ids = playersOf(ctx);
  const order = state.seats.map((s) => s.id);
  const at = order.indexOf(id);
  const next = [...order.slice(at + 1), ...order.slice(0, at + 1)].find((n) => ids.includes(n));
  return next ?? ids[0]!;
}

function lobbyPhase(state: BlanksState, ctx: Ctx): BlanksState {
  Object.assign(state, { phase: 'write', seats: playersOf(ctx).map((id) => ({ id, hand: [], points: 0, played: null })), winner: null, chosen: null, table: [], question: '', judge: '' });
  return state;
}

/** Alle außer der wählenden Person haben gelegt. */
function reveal(state: BlanksState, ctx: Ctx): void {
  const others = state.seats.filter((s) => s.id !== state.judge);
  if (state.phase !== 'answer' || others.length === 0 || others.some((s) => !s.played)) return;
  state.phase = 'judge';
  state.step++;
  state.table = shuffle(others.map((s) => s.id), ctx.random);
}

export const blanks: GameModule<BlanksState, BlanksMove, Options, BlanksView> = {
  parseOptions(input) {
    if (!isRecord(input) || typeof input.own !== 'boolean') return null;
    return BLANK_GOALS.includes(input.goal as 5) ? { goal: input.goal as number, own: input.own } : null;
  },

  start({ goal, own }, ctx) {
    if (playersOf(ctx).length < MINIMUM) return null;
    const state: BlanksState = {
      goal, own, phase: 'write', step: 0, round: 0, seats: [], judge: '', question: '', questions: [], answers: [], written: {}, table: [], chosen: null, winner: null, leader: leaderOf(ctx),
    };
    lobbyPhase(state, ctx);
    if (!own) begin(state, ctx);
    return { state };
  },

  parseMove(input) {
    if (!isRecord(input)) return null;
    const { type } = input;
    const index = (v: unknown, max: number): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) < max;
    if (type === 'begin' || type === 'next') return { type };
    if (type === 'erase') return index(input.at, BLANK_OWN) ? { type, at: input.at } : null;
    if (type === 'choose') return index(input.at, 8) ? { type, at: input.at } : null;
    if (type === 'play') {
      const { cards } = input;
      if (!Array.isArray(cards) || cards.length < 1 || cards.length > 3 || !cards.every((c) => index(c, HAND))) return null;
      return new Set(cards).size === cards.length ? { type, cards: cards as number[] } : null;
    }
    if (type !== 'write' || (input.kind !== 'answer' && input.kind !== 'question')) return null;
    if (typeof input.text !== 'string' || input.text.length > 500) return null;
    if (input.kind === 'answer') {
      const text = cleanText(input.text, BLANK_ANSWER_MAX);
      return text ? { type, kind: 'answer', text } : null;
    }
    // Beliebig viele Striche sind eine Lücke. Ohne Lücke kommt sie ans Ende.
    const text = cleanText(input.text.replace(/_+/g, '_'), BLANK_QUESTION_MAX);
    if (!/[\p{L}\p{N}]/u.test(text) || gapsIn(text) > 2) return null;
    return { type, kind: 'question', text: gapsIn(text) === 0 ? `${text} _` : text };
  },

  move(old, id, move, ctx) {
    const state = copy(old);
    state.leader = leaderOf(ctx);
    const seat = state.seats.find((s) => s.id === id);
    const enough = playersOf(ctx).length >= MINIMUM;

    if (move.type === 'next') {
      if (!playersOf(ctx).includes(id) || !enough) return null;
      if (state.phase === 'result') deal(state, after(state, state.judge, ctx), ctx);
      else if (state.phase === 'done') {
        lobbyPhase(state, ctx);
        state.step++;
        if (!state.own) begin(state, ctx);
      } else return null;
      return { state };
    }
    if (state.phase === 'write') {
      if (move.type === 'begin') {
        if (id !== state.leader || !enough) return null;
        begin(state, ctx);
        return { state };
      }
      if (!seat) return null;
      const mine = state.written[id] ?? [];
      if (move.type === 'erase') {
        if (!mine[move.at]) return null;
        state.written[id] = mine.filter((_, i) => i !== move.at);
        return { state };
      }
      if (move.type !== 'write' || mine.length >= BLANK_OWN || mine.some((c) => c.text === move.text)) return null;
      state.written[id] = [...mine, { kind: move.kind, text: move.text }];
      return { state };
    }
    if (!seat) return null;
    if (move.type === 'play') {
      if (state.phase !== 'answer' || id === state.judge || seat.played || move.cards.length !== gapsIn(state.question)) return null;
      if (move.cards.some((c) => c >= seat.hand.length)) return null;
      seat.played = move.cards.map((c) => seat.hand[c]!);
      seat.hand = seat.hand.filter((_, i) => !move.cards.includes(i));
      reveal(state, ctx);
      return { state };
    }
    if (move.type !== 'choose' || state.phase !== 'judge' || id !== state.judge) return null;
    const chosen = state.seats.find((s) => s.id === state.table[move.at]);
    if (!chosen) return null;
    chosen.points++;
    state.chosen = chosen.id;
    state.step++;
    state.phase = chosen.points >= state.goal ? 'done' : 'result';
    if (state.phase === 'done') state.winner = chosen.id;
    return { state };
  },

  sync(old, ctx) {
    const state = copy(old);
    state.leader = leaderOf(ctx);
    const ids = playersOf(ctx);
    if (state.phase === 'write') {
      state.seats = ids.map((id) => ({ id, hand: [], points: 0, played: null }));
      return { state };
    }
    if (state.phase === 'done' || state.seats.every((s) => ids.includes(s.id))) return { state };
    const judge = after(state, state.judge, ctx);
    const judged = !ids.includes(state.judge);
    const shown = state.table;
    state.seats = state.seats.filter((s) => ids.includes(s.id));
    state.table = state.table.filter((id) => ids.includes(id));
    if (ids.length < MINIMUM) {
      state.step++;
      state.phase = 'done';
      state.chosen = null;
      return { state };
    }
    if (state.phase === 'result') return { state };
    if (judged || state.seats.length < 2 || (state.phase === 'judge' && state.table.length === 0)) {
      // Niemand kann mehr wählen: Alle nehmen ihre Karten zurück, die Runde beginnt neu.
      for (const s of state.seats) s.hand.push(...(s.played ?? []));
      deal(state, judged ? judge : state.judge, ctx);
      return { state };
    }
    // Die Nummern auf dem Tisch haben sich verschoben.
    if (state.table.length !== shown.length) state.step++;
    reveal(state, ctx);
    return { state };
  },

  // Legen und Schreiben ändern den Schlüssel nicht, damit alle gleichzeitig können.
  key: (state) => `${state.step}:${state.phase}`,
  wakeAt: () => null,
  wake: (state) => ({ state }),

  view(state, viewer) {
    const me = state.seats.find((s) => s.id === viewer);
    const open = state.phase === 'result' || state.phase === 'done';
    return {
      phase: state.phase,
      round: state.round,
      goal: state.goal,
      leader: state.leader,
      judge: state.judge || null,
      question: state.question || null,
      hand: me?.hand ?? [],
      played: me?.played ?? null,
      written: state.phase === 'write' ? (state.written[viewer] ?? []) : [],
      seats: state.seats.map((s) => ({
        id: s.id,
        points: s.points,
        ready: state.phase === 'answer' && s.played !== null,
        written: state.phase === 'write' ? (state.written[s.id]?.length ?? 0) : 0,
      })),
      answers: state.table.map((id) => ({
        cards: state.seats.find((s) => s.id === id)?.played ?? [],
        by: open ? id : null,
        won: open && id === state.chosen,
      })),
      winner: state.winner,
      mayBegin: state.phase === 'write' && viewer === state.leader && state.seats.length >= MINIMUM,
    };
  },
};
