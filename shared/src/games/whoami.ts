import { WHOAMI_QUESTION, WHOAMI_TEXT } from '../party.ts';
import { cleanText } from '../protocol.ts';
import type { WhoamiMove, WhoamiView } from '../views.ts';
import { plainWord } from '../words.ts';
import { copy, isRecord, type Ctx, type GameModule } from './module.ts';

interface WhoamiSeat {
  id: string;
  /** Beim Schreiben: was diese Person für die nächste notiert hat. */
  written: string | null;
  /** Wer diese Person ist. Sieht sie selbst erst am Ende. */
  name: string | null;
  place: number | null;
  notes: { text: string; yes: boolean }[];
}
export interface WhoamiState {
  phase: WhoamiView['phase'];
  round: number;
  step: number;
  seats: WhoamiSeat[];
  turn: number;
  question: WhoamiView['question'];
  last: WhoamiView['last'];
}

const players = (ctx: Ctx) => ctx.seats.filter((s) => s.role === 'player');

function begin(round: number, ctx: Ctx): WhoamiState | null {
  const ids = players(ctx).filter((p) => p.connected).map((p) => p.id);
  // Neu gemischt, damit nicht immer dieselben füreinander schreiben.
  const seats: string[] = [];
  while (ids.length > 0) seats.push(ids.splice(ctx.random(ids.length), 1)[0]!);
  if (seats.length < 2) return null;
  return {
    phase: 'write',
    round,
    step: 0,
    seats: seats.map((id) => ({ id, written: null, name: null, place: null, notes: [] })),
    turn: 0,
    question: null,
    last: null,
  };
}

/** Alle haben geschrieben: Jede Person bekommt den Namen von der vor ihr. */
function deal(state: WhoamiState, ctx: Ctx): void {
  if (state.phase !== 'write' || !state.seats.every((s) => s.written)) return;
  state.seats.forEach((seat, i) => (seat.name = state.seats[(i + state.seats.length - 1) % state.seats.length]!.written));
  state.phase = 'play';
  state.turn = ctx.random(state.seats.length);
  state.step++;
}

const open = (state: WhoamiState) => state.seats.filter((s) => s.place === null);

function advance(state: WhoamiState): void {
  if (open(state).length <= 1) {
    state.phase = 'done';
    return;
  }
  do state.turn = (state.turn + 1) % state.seats.length;
  while (state.seats[state.turn]!.place !== null);
}

/** Mehrheit der Verbundenen entscheidet, bei Gleichstand gilt Ja. */
function settle(state: WhoamiState, ctx: Ctx): void {
  const { question } = state;
  const seat = state.seats[state.turn];
  if (!question || !seat) return;
  const voters = state.seats.filter((s) => s !== seat && ctx.seats.find((p) => p.id === s.id)?.connected);
  const said = Object.values(question.answers);
  const yes = said.filter(Boolean).length;
  const all = voters.every((s) => s.id in question.answers);
  if (said.length === 0 || (!all && yes * 2 < voters.length && (said.length - yes) * 2 <= voters.length)) return;
  finish(state, seat, question.kind, question.text, yes * 2 >= said.length);
}

function finish(state: WhoamiState, seat: WhoamiSeat, kind: 'ask' | 'guess', text: string, yes: boolean): void {
  state.question = null;
  state.last = { id: seat.id, kind, text, yes };
  state.step++;
  seat.notes.push({ text, yes });
  if (kind === 'guess' && yes) seat.place = state.seats.filter((s) => s.place !== null).length + 1;
  // Nach einem Ja fragt dieselbe Person weiter.
  if (!yes || kind === 'guess') advance(state);
}

export const whoami: GameModule<WhoamiState, WhoamiMove, Record<string, never>, WhoamiView> = {
  parseOptions: (input) => (isRecord(input) ? {} : null),
  start(_, ctx) {
    const state = begin(1, ctx);
    return state && { state };
  },
  parseMove(input) {
    if (!isRecord(input)) return null;
    if (input.type === 'next') return { type: 'next' };
    if (input.type === 'answer') return typeof input.yes === 'boolean' ? { type: 'answer', yes: input.yes } : null;
    const type = (['write', 'ask', 'guess'] as const).find((t) => t === input.type);
    if (!type || typeof input.text !== 'string') return null;
    const text = cleanText(input.text, type === 'ask' ? WHOAMI_QUESTION : WHOAMI_TEXT);
    // Wer laut fragt, muss nichts tippen.
    return text || type === 'ask' ? { type, text } : null;
  },
  move(old, id, move, ctx) {
    if (move.type === 'next') {
      if (old.phase !== 'done' || !players(ctx).some((p) => p.id === id)) return null;
      const state = begin(old.round + 1, ctx);
      return state && { state };
    }
    const state = copy(old);
    const seat = state.seats.find((s) => s.id === id);
    if (!seat || state.phase === 'done') return null;
    if (move.type === 'write') {
      if (state.phase !== 'write') return null;
      seat.written = move.text;
      deal(state, ctx);
      return { state };
    }
    if (state.phase !== 'play') return null;
    const asker = state.seats[state.turn]!;
    if (move.type === 'answer') {
      if (!state.question || seat === asker) return null;
      state.question.answers[id] = move.yes;
      settle(state, ctx);
      return { state };
    }
    if (seat !== asker || state.question) return null;
    state.step++;
    state.last = null;
    if (move.type === 'guess' && plainWord(move.text) && plainWord(move.text) === plainWord(seat.name ?? '')) {
      finish(state, seat, 'guess', move.text, true);
    } else state.question = { kind: move.type, text: move.text, answers: {} };
    return { state };
  },
  sync(old, ctx) {
    const here = new Set(players(ctx).map((p) => p.id));
    const state = copy(old);
    if (state.phase === 'done') return { state };
    const current = state.seats[state.turn]?.id;
    const following = [...state.seats.slice(state.turn), ...state.seats.slice(0, state.turn)].find((s) => here.has(s.id) && s.place === null);
    if (state.seats.some((s) => !here.has(s.id))) {
      state.step++;
      state.seats = state.seats.filter((s) => here.has(s.id));
      if (state.question) for (const id of Object.keys(state.question.answers)) if (!here.has(id)) delete state.question.answers[id];
      state.turn = Math.max(0, state.seats.findIndex((s) => s.id === following?.id));
      if (following?.id !== current) state.question = null;
      if (state.seats.length < 2 || (state.phase === 'play' && open(state).length === 0)) state.phase = 'done';
    }
    deal(state, ctx);
    if (state.phase === 'play') settle(state, ctx);
    return { state };
  },
  key: (state) => `${state.round}:${state.step}`,
  wakeAt: () => null,
  wake: (state) => ({ state }),
  view(state, viewer) {
    const index = state.seats.findIndex((s) => s.id === viewer);
    const mine = state.seats[index];
    const turn = state.phase === 'play' ? state.seats[state.turn]!.id : null;
    return {
      phase: state.phase,
      round: state.round,
      target: mine && state.phase === 'write' ? state.seats[(index + 1) % state.seats.length]!.id : null,
      written: state.phase === 'write' ? (mine?.written ?? null) : null,
      seats: state.seats.map((s) => ({
        id: s.id,
        // Zuschauer erfahren nichts. Sonst genügte ein zweites Gerät, um den eigenen Namen zu sehen.
        name: state.phase === 'done' || (state.phase === 'play' && (s.place !== null || (mine && s !== mine))) ? s.name : null,
        ready: s.written !== null,
        place: s.place,
        asked: s.notes.length,
      })),
      turn,
      question: state.question,
      mayAnswer: !!mine && !!state.question && turn !== viewer && !(viewer in state.question.answers),
      notes: mine?.notes ?? [],
      last: state.last,
    };
  },
};
