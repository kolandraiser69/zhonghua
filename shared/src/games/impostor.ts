import { cleanText } from '../protocol.ts';
import type { ImpostorMove, ImpostorView } from '../views.ts';
import { HINT_MAX, IMPOSTOR_LAPS, isWordLanguage, plainWord, type WordLanguage } from '../words.ts';
import { copy, isRecord, type Ctx, type GameModule } from './module.ts';
import { categoryOf, guessesWord, word, WORD_COUNT } from './words.ts';

interface Options {
  language: WordLanguage;
}
/** Was Impostor und Songpostor gemeinsam haben: ein Wort, eine Person ohne Wort, eine Abstimmung. */
export interface Suspicion {
  phase: string;
  step: number;
  seats: { id: string; vote: string | null; points: number }[];
  row: number;
  used: number[];
  impostor: string;
  /** Was der Impostor beim letzten Versuch geschrieben hat. */
  guess: string | null;
  accused: string | null;
  result: ImpostorView['result'];
}
export interface ImpostorState extends Options, Suspicion {
  phase: ImpostorView['phase'];
  round: number;
  /** Die wievielte Runde mit Hinweisen. */
  lap: number;
  /** `call`: Nach jeder Runde sagt jede Person, ob sie abstimmen will. */
  seats: { id: string; hints: string[]; call: boolean | null; vote: string | null; points: number }[];
  /** Wer den nächsten Hinweis gibt, als Platz in `seats`. */
  at: number;
}

const playersOf = (ctx: Ctx) => ctx.seats.filter((s) => s.role === 'player');

/** Neues Wort und neuer Impostor. */
export function deal(state: Suspicion, ids: string[], ctx: Ctx): void {
  if (state.used.length > WORD_COUNT / 2) state.used = [];
  const open = Array.from({ length: WORD_COUNT }, (_, i) => i).filter((i) => !state.used.includes(i));
  state.row = open[ctx.random(open.length)]!;
  state.used.push(state.row);
  state.impostor = ids[ctx.random(ids.length)]!;
  Object.assign(state, { guess: null, accused: null, result: null });
}

function begin(state: ImpostorState, ctx: Ctx): ImpostorState {
  const old = new Map(state.seats.map((s) => [s.id, s.points]));
  // Jede Runde beginnt jemand anderes.
  const ids = playersOf(ctx).map((s) => s.id);
  const first = state.round === 1 ? ctx.random(ids.length) : (state.round - 1) % ids.length;
  state.seats = [...ids.slice(first), ...ids.slice(0, first)].map((id) => ({ id, hints: [], call: null, vote: null, points: old.get(id) ?? 0 }));
  deal(state, ids, ctx);
  return Object.assign(state, { phase: 'hints', lap: 1, at: 0 });
}

export function finish(state: Suspicion, result: NonNullable<Suspicion['result']>): void {
  state.phase = 'done';
  state.result = result;
  if (result === 'left') return;
  for (const seat of state.seats) {
    if (result === 'found' && seat.id !== state.impostor) seat.points++;
    if (result !== 'found' && seat.id === state.impostor) seat.points += 2;
  }
}

/** Die nächste Person in dieser Runde. Ist die Runde um, entscheiden alle, ob sie abstimmen. */
function moveOn(state: ImpostorState): void {
  const next = state.seats.findIndex((s) => s.hints.length < state.lap);
  if (next >= 0) state.at = next;
  else if (state.lap >= IMPOSTOR_LAPS) state.phase = 'vote';
  else {
    state.phase = 'call';
    for (const seat of state.seats) seat.call = null;
  }
}

/** Mehr als die Hälfte muss abstimmen wollen, sonst kommt noch eine Runde mit Hinweisen. */
function countCalls(state: ImpostorState): void {
  if (state.phase !== 'call' || state.seats.some((s) => s.call === null)) return;
  state.step++;
  if (state.seats.filter((s) => s.call).length * 2 > state.seats.length) state.phase = 'vote';
  else Object.assign(state, { phase: 'hints', lap: state.lap + 1, at: 0 });
}

export function countVotes(state: Suspicion): void {
  if (state.phase !== 'vote' || state.seats.some((s) => s.vote === null)) return;
  const counts = state.seats.map((s) => state.seats.filter((v) => v.vote === s.id).length);
  const most = Math.max(...counts);
  const top = state.seats.filter((_, i) => counts[i] === most);
  state.step++;
  state.accused = top.length === 1 ? top[0]!.id : null;
  if (state.accused === state.impostor) state.phase = 'guess';
  else finish(state, 'escaped');
}

/** Ein kurzer Text mit mindestens einem Buchstaben oder einer Ziffer. */
export function parseWord(input: unknown): string | null {
  if (typeof input !== 'string' || input.length > 200) return null;
  const text = cleanText(input, HINT_MAX);
  return plainWord(text) ? text : null;
}

export const impostor: GameModule<ImpostorState, ImpostorMove, Options, ImpostorView> = {
  parseOptions: (input) => (isRecord(input) && isWordLanguage(input.language) ? { language: input.language } : null),

  start({ language }, ctx) {
    if (playersOf(ctx).length < 3) return null;
    const empty: ImpostorState = {
      language, phase: 'hints', round: 1, lap: 1, step: 0, seats: [], at: 0, row: 0, used: [], impostor: '', guess: null, accused: null, result: null,
    };
    return { state: begin(empty, ctx) };
  },

  parseMove(input) {
    if (!isRecord(input)) return null;
    if (input.type === 'next') return { type: 'next' };
    if (input.type === 'vote') return typeof input.id === 'string' ? { type: 'vote', id: input.id } : null;
    if (input.type === 'call') return typeof input.vote === 'boolean' ? { type: 'call', vote: input.vote } : null;
    if (input.type !== 'hint' && input.type !== 'guess') return null;
    const text = parseWord(input.word);
    return text ? { type: input.type, word: text } : null;
  },

  move(old, id, move, ctx) {
    const state = copy(old);
    if (move.type === 'next') {
      const players = playersOf(ctx);
      if (state.phase !== 'done' || players.length < 3 || !players.some((p) => p.id === id)) return null;
      state.round++;
      state.step++;
      return { state: begin(state, ctx) };
    }
    const seat = state.seats.find((s) => s.id === id);
    if (!seat) return null;
    if (move.type === 'hint') {
      if (state.phase !== 'hints' || state.seats[state.at] !== seat) return null;
      const plain = plainWord(move.word);
      if (state.seats.some((s) => s.hints.some((h) => plainWord(h) === plain))) return null;
      // Beim Impostor nicht prüfen: Eine Ablehnung würde ihm das Wort verraten.
      if (id !== state.impostor && plain.includes(plainWord(word(state.row, state.language)))) return null;
      seat.hints.push(move.word);
      state.step++;
      moveOn(state);
      return { state };
    }
    if (move.type === 'call') {
      if (state.phase !== 'call' || seat.call !== null) return null;
      seat.call = move.vote;
      countCalls(state);
      return { state };
    }
    if (move.type === 'vote') {
      if (state.phase !== 'vote' || seat.vote !== null || move.id === id || !state.seats.some((s) => s.id === move.id)) return null;
      seat.vote = move.id;
      countVotes(state);
      return { state };
    }
    if (state.phase !== 'guess' || id !== state.impostor) return null;
    state.step++;
    state.guess = move.word;
    finish(state, guessesWord(move.word, state.row, state.language) ? 'guessed' : 'found');
    return { state };
  },

  sync(old, ctx) {
    const state = copy(old);
    const players = playersOf(ctx);
    const turn = state.seats[state.at]?.id;
    const stay = state.seats.filter((s) => players.some((p) => p.id === s.id));
    if (stay.length === state.seats.length) return { state };
    const lost = state.seats.filter((s) => !stay.includes(s)).map((s) => s.id);
    state.seats = stay;
    if (state.phase === 'done') return { state };
    state.step++;
    if (lost.includes(state.impostor) || stay.length < 3) {
      finish(state, 'left');
      return { state };
    }
    for (const s of stay) if (s.vote && lost.includes(s.vote)) s.vote = null;
    if (state.phase === 'hints') {
      state.at = Math.max(0, stay.findIndex((s) => s.id === turn));
      moveOn(state);
    }
    countCalls(state);
    countVotes(state);
    return { state };
  },

  // Abstimmen ändert den Schlüssel nicht, damit alle gleichzeitig können.
  key: (state) => `${state.round}:${state.step}:${state.phase}`,
  wakeAt: () => null,
  wake: (state) => ({ state }),

  view(state, viewer) {
    const done = state.phase === 'done';
    const seated = state.seats.some((s) => s.id === viewer);
    const isImpostor = seated && viewer === state.impostor;
    const counted = done || state.phase === 'guess';
    return {
      phase: state.phase,
      round: state.round,
      lap: state.lap,
      language: state.language,
      category: categoryOf(state.row),
      word: done || (seated && !isImpostor) ? word(state.row, state.language) : null,
      youAre: isImpostor ? 'impostor' : seated ? 'group' : null,
      seats: state.seats.map((s) => ({
        id: s.id,
        hints: s.hints,
        voted: state.phase === 'call' ? s.call !== null : s.vote !== null,
        vote: counted || s.id === viewer ? s.vote : null,
        points: s.points,
      })),
      turn: state.phase === 'hints' ? state.seats[state.at]!.id : state.phase === 'guess' ? state.impostor : null,
      guess: done ? state.guess : null,
      impostor: counted ? (done || state.accused === state.impostor ? state.impostor : null) : null,
      result: state.result,
    };
  },
};
