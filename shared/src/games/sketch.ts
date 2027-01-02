import {
  SKETCH_CHUNK, SKETCH_COLORS, SKETCH_FILLS, SKETCH_HEIGHT, SKETCH_LIMIT, SKETCH_OWN, SKETCH_ROUNDS, SKETCH_SECONDS, SKETCH_WIDTH, SKETCH_WIDTHS,
} from '../party.ts';
import { cleanText } from '../protocol.ts';
import type { SketchMove, SketchView, Stroke } from '../views.ts';
import { HINT_MAX, isWordLanguage, plainWord, type WordLanguage } from '../words.ts';
import { cell } from './duel.ts';
import { copy, isRecord, type Ctx, type GameModule } from './module.ts';
import { WORD_COUNT, word as listed } from './words.ts';

interface Options {
  language: WordLanguage;
  rounds: number;
  seconds: number;
}
interface SketchSeat {
  id: string;
  points: number;
  gained: number;
  solved: boolean;
  /** Hat in dieser Runde schon gezeichnet. */
  drew: boolean;
  close: boolean;
}
export interface SketchState extends Options {
  phase: SketchView['phase'];
  round: number;
  /** Zählt jede Zeichnung. */
  turn: number;
  drawer: string;
  choices: string[];
  word: string;
  /** Reihenfolge, in der Buchstaben als Tipp erscheinen. */
  hints: number[];
  /** So viele davon sind schon zu sehen. */
  given: number;
  used: string[];
  began: number;
  until: number;
  ink: Stroke[];
  size: number;
  seats: SketchSeat[];
  chat: SketchView['chat'];
}

export const PICK_MS = 15_000;
export const REVEAL_MS = 6_000;
const CHAT_MAX = 30;
const players = (ctx: Ctx) => ctx.seats.filter((s) => s.role === 'player');
const connected = (ctx: Ctx, id: string) => ctx.seats.find((p) => p.id === id)?.connected === true;

/** Akzente und Umlaute dürfen fehlen. */
const loose = (text: string) => plainWord(text.normalize('NFD').replace(/\p{M}/gu, '')).replace(/ß/g, 'ss');

/** Ein Buchstabe zu viel, zu wenig oder vertauscht. */
export function nearly(a: string, b: string): boolean {
  const [x, y] = [[...loose(a)], [...loose(b)]];
  if (y.length < 4 || Math.abs(x.length - y.length) > 1) return false;
  let from = 0;
  while (from < Math.min(x.length, y.length) && x[from] === y[from]) from++;
  let back = 0;
  while (back < Math.min(x.length, y.length) - from && x.at(-1 - back) === y.at(-1 - back)) back++;
  const [left, right] = [x.slice(from, x.length - back), y.slice(from, y.length - back)];
  return left.length <= 1 && right.length <= 1 ? true : left.length === 2 && right.length === 2 && left[0] === right[1] && left[1] === right[0];
}

function nextTurn(state: SketchState, ctx: Ctx): void {
  for (const p of players(ctx)) {
    if (!state.seats.some((s) => s.id === p.id)) state.seats.push({ id: p.id, points: 0, gained: 0, solved: false, drew: false, close: false });
  }
  const open = () => state.seats.find((s) => !s.drew && connected(ctx, s.id));
  let seat = open();
  if (!seat) {
    if (state.round >= state.rounds || !state.seats.some((s) => connected(ctx, s.id))) {
      state.phase = 'done';
      return;
    }
    state.round++;
    for (const s of state.seats) s.drew = false;
    seat = open()!;
  }
  seat.drew = true;
  for (const s of state.seats) Object.assign(s, { gained: 0, solved: false, close: false });
  if (state.used.length + 3 > WORD_COUNT) state.used = [];
  const choices: string[] = [];
  while (choices.length < 3) {
    const next = listed(ctx.random(WORD_COUNT), state.language).replace(/\u00AD/g, '');
    if (!state.used.includes(next) && !choices.includes(next)) choices.push(next);
  }
  Object.assign(state, { phase: 'pick', drawer: seat.id, choices, word: '', ink: [], size: 0, chat: [], began: ctx.now, until: ctx.now + PICK_MS });
  state.turn++;
}

function draw(state: SketchState, choice: number, ctx: Ctx): void {
  state.word = state.choices[choice]!;
  state.used.push(state.word);
  const letters = [...state.word].flatMap((c, i) => (/[\p{L}\p{N}]/u.test(c) ? [i] : []));
  // Höchstens zwei Tipps, und nie mehr als ein Drittel des Worts.
  state.hints = Array.from({ length: Math.min(2, Math.floor(letters.length / 3)) }, () => letters.splice(ctx.random(letters.length), 1)[0]!);
  state.given = 0;
  state.phase = 'draw';
  state.began = ctx.now;
  state.until = ctx.now + state.seconds * 1000;
}

/** Tipps erscheinen nach der Hälfte und nach drei Vierteln der Zeit. */
const hintAt = (state: SketchState, i: number): number => state.began + state.seconds * 1000 * (i === 0 ? 0.5 : 0.75);

function reveal(state: SketchState, ctx: Ctx): void {
  const drawer = state.seats.find((s) => s.id === state.drawer);
  const guessers = state.seats.filter((s) => s !== drawer);
  if (drawer && guessers.length > 0) {
    drawer.gained = Math.round(guessers.reduce((n, s) => n + s.gained, 0) / guessers.length);
    drawer.points += drawer.gained;
  }
  state.phase = 'reveal';
  state.until = ctx.now + REVEAL_MS;
}
const allSolved = (state: SketchState, ctx: Ctx): boolean =>
  state.seats.every((s) => s.id === state.drawer || s.solved || !connected(ctx, s.id)) && state.seats.some((s) => s.solved);

export function readStroke(input: unknown): Stroke | null {
  if (!isRecord(input) || !Array.isArray(input.p) || input.p.length < 2 || input.p.length > SKETCH_CHUNK || input.p.length % 2) return null;
  const own = Number.isInteger(input.c) && (input.c as number) >= SKETCH_OWN && (input.c as number) < 2 * SKETCH_OWN;
  const [c, w] = [own ? (input.c as number) : cell(input.c, SKETCH_COLORS), cell(input.w, SKETCH_WIDTHS.length)];
  const fits = input.p.every((n: unknown, i) => cell(n, (i % 2 ? SKETCH_HEIGHT : SKETCH_WIDTH) + 1) !== null);
  if (c === null || w === null || !fits || (input.f && input.p.length !== 2)) return null;
  return { c, w, p: input.p as number[], ...(input.f ? { f: true as const } : {}) };
}

/** Hängt einen Strich an oder verlängert den letzten. Eine Füllung steht immer für sich. */
export function addInk(ink: Stroke[], stroke: Stroke, fresh: boolean): Stroke[] | null {
  const last = ink.at(-1);
  if (stroke.f ? !fresh || ink.filter((s) => s.f).length >= SKETCH_FILLS : !fresh && last?.f) return null;
  return fresh || !last ? [...ink, stroke] : [...ink.slice(0, -1), { ...last, p: [...last.p, ...stroke.p] }];
}

export const sketch: GameModule<SketchState, SketchMove, Options, SketchView> = {
  parseOptions(input) {
    if (!isRecord(input) || !isWordLanguage(input.language)) return null;
    const rounds = SKETCH_ROUNDS.find((n) => n === input.rounds);
    const seconds = SKETCH_SECONDS.find((n) => n === input.seconds);
    return rounds && seconds ? { language: input.language, rounds, seconds } : null;
  },
  start(options, ctx) {
    if (players(ctx).length < 2) return null;
    const state: SketchState = {
      ...options, phase: 'pick', round: 1, turn: 0, drawer: '', choices: [], word: '', hints: [], given: 0, used: [], began: 0, until: 0, ink: [], size: 0, seats: [], chat: [],
    };
    nextTurn(state, ctx);
    return { state };
  },
  parseMove(input) {
    if (!isRecord(input)) return null;
    if (input.type === 'undo' || input.type === 'clear' || input.type === 'next') return { type: input.type };
    if (input.type === 'pick') {
      const choice = cell(input.choice, 3);
      return choice === null ? null : { type: 'pick', choice };
    }
    if (input.type === 'ink') {
      const stroke = readStroke(input.stroke);
      return stroke && { type: 'ink', fresh: input.fresh === true, stroke };
    }
    const text = input.type === 'guess' && typeof input.text === 'string' ? cleanText(input.text, HINT_MAX) : '';
    return text ? { type: 'guess', text } : null;
  },
  relay: (move) => (move.type === 'ink' || move.type === 'undo' || move.type === 'clear' ? move : null),
  move(old, id, move, ctx) {
    if (move.type === 'next') {
      if (old.phase !== 'done' || !players(ctx).some((p) => p.id === id)) return null;
      return sketch.start(old, ctx);
    }
    // Striche kommen oft. Darum wird hier nur kopiert, was sich ändert.
    if (move.type === 'ink' || move.type === 'undo' || move.type === 'clear') {
      if (old.phase !== 'draw' || id !== old.drawer) return null;
      if (move.type === 'clear') return { state: { ...old, ink: [], size: 0 } };
      const last = old.ink.at(-1);
      if (move.type === 'undo') return last ? { state: { ...old, ink: old.ink.slice(0, -1), size: old.size - last.p.length } } : null;
      const size = old.size + move.stroke.p.length;
      if (size > SKETCH_LIMIT) return null;
      const ink = addInk(old.ink, move.stroke, move.fresh);
      return ink && { state: { ...old, size, ink } };
    }
    const state = copy(old);
    if (move.type === 'pick') {
      if (state.phase !== 'pick' || id !== state.drawer) return null;
      draw(state, move.choice, ctx);
      return { state };
    }
    const seat = state.seats.find((s) => s.id === id);
    if (state.phase !== 'draw' || !seat || id === state.drawer || seat.solved || ctx.now >= state.until) return null;
    const right = loose(move.text) === loose(state.word);
    seat.close = !right && nearly(move.text, state.word);
    state.chat.push({ n: (state.chat.at(-1)?.n ?? 0) + 1, id, text: right ? null : move.text });
    state.chat = state.chat.slice(-CHAT_MAX);
    if (right) {
      const left = (state.until - ctx.now) / (state.seconds * 1000);
      seat.solved = true;
      seat.gained = 20 + 10 * Math.round(8 * left);
      seat.points += seat.gained;
      if (allSolved(state, ctx)) reveal(state, ctx);
    }
    return { state };
  },
  sync(old, ctx) {
    if (old.phase === 'done') return { state: old };
    const here = new Set(players(ctx).map((p) => p.id));
    const state = copy(old);
    state.seats = state.seats.filter((s) => here.has(s.id));
    if (state.seats.length < 2) state.phase = 'done';
    else if (state.phase !== 'reveal' && !here.has(state.drawer)) nextTurn(state, ctx);
    else if (state.phase === 'draw' && allSolved(state, ctx)) reveal(state, ctx);
    return { state };
  },
  key: (state) => `${state.turn}:${state.phase}`,
  wakeAt(state) {
    if (state.phase === 'done') return null;
    const hint = state.phase === 'draw' ? state.hints.map((_, i) => hintAt(state, i)) : [];
    return Math.min(state.until, ...hint.slice(state.given));
  },
  wake(old, ctx) {
    const state = copy(old);
    if (ctx.now >= state.until) {
      if (state.phase === 'pick') draw(state, ctx.random(3), ctx);
      else if (state.phase === 'draw') reveal(state, ctx);
      else if (state.phase === 'reveal') nextTurn(state, ctx);
    } else if (state.phase === 'draw') {
      state.given = state.hints.filter((_, i) => ctx.now >= hintAt(state, i)).length;
    }
    return { state };
  },
  view(state, viewer) {
    const mine = state.seats.find((s) => s.id === viewer);
    const known = state.phase === 'reveal' || state.phase === 'done' || viewer === state.drawer || mine?.solved === true;
    const given = state.hints.slice(0, state.given);
    const best = Math.max(0, ...state.seats.map((s) => s.points));
    const masked = [...state.word].map((c, i) => (/[\p{L}\p{N}]/u.test(c) && !given.includes(i) ? '_' : c)).join('');
    return {
      phase: state.phase,
      round: state.round,
      rounds: state.rounds,
      language: state.language,
      drawer: state.phase === 'done' ? null : state.drawer,
      choices: state.phase === 'pick' && viewer === state.drawer ? state.choices : null,
      word: state.phase === 'pick' || !state.word ? null : known ? state.word : masked,
      known,
      until: state.until,
      ink: state.ink,
      seats: state.seats.map(({ id, points, gained, solved }) => ({ id, points, gained, solved })),
      chat: state.chat,
      close: mine?.close ?? false,
      winners: state.phase === 'done' ? state.seats.filter((s) => s.points === best).map((s) => s.id) : [],
    };
  },
};
