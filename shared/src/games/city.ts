import { CITY_ANSWER, CITY_CATEGORY, CITY_MAX, CITY_MIN, CITY_ROUNDS, CITY_SECONDS } from '../party.ts';
import { cleanText } from '../protocol.ts';
import type { CityMove, CityView } from '../views.ts';
import { plainWord } from '../words.ts';
import { cell } from './duel.ts';
import { copy, isRecord, type Ctx, type GameModule } from './module.ts';

interface Options {
  categories: string[];
  rounds: number;
  seconds: number;
}
interface CitySeat {
  id: string;
  points: number;
  ready: boolean;
  answers: string[];
}
export interface CityState extends Options {
  phase: CityView['phase'];
  round: number;
  letter: string;
  used: string[];
  until: number | null;
  leader: string | null;
  seats: CitySeat[];
  /** Wer welche Antwort anzweifelt: "wer|wen|Kategorie". */
  doubts: string[];
}

/** Ohne die drei Buchstaben, zu denen kaum jemand etwas weiß. */
const LETTERS = 'ABCDEFGHIJKLMNOPRSTUVWZ';
/** Ist jemand fertig, bleibt den anderen noch so lange. */
export const LAST_CALL_MS = 10_000;
/** Letzte Eingaben dürfen kurz nach Ablauf noch ankommen. */
export const GRACE_MS = 1_500;

const players = (ctx: Ctx) => ctx.seats.filter((s) => s.role === 'player');
const leaderOf = (ctx: Ctx) => ctx.seats.find((s) => s.host)?.id ?? null;
/** Umlaute und Akzente zählen wie ihr Grundbuchstabe. */
const bare = (text: string) => plainWord(text.normalize('NFD').replace(/\p{M}/gu, ''));

function nextRound(state: CityState, ctx: Ctx): void {
  const open = [...LETTERS].filter((l) => !state.used.includes(l));
  state.letter = open[ctx.random(open.length)]!;
  state.used.push(state.letter);
  state.round++;
  state.phase = 'write';
  state.until = ctx.now + state.seconds * 1000;
  state.doubts = [];
  // Wer dazugekommen ist, spielt ab jetzt mit.
  for (const p of players(ctx)) if (!state.seats.some((s) => s.id === p.id)) state.seats.push({ id: p.id, points: 0, ready: false, answers: [] });
  for (const seat of state.seats) {
    seat.ready = false;
    seat.answers = state.categories.map(() => '');
  }
}

export function begin(options: Options, ctx: Ctx): CityState | null {
  if (players(ctx).length < 2) return null;
  const state: CityState = { ...options, phase: 'write', round: 0, letter: '', used: [], until: null, leader: leaderOf(ctx), seats: [], doubts: [] };
  nextRound(state, ctx);
  return state;
}

const doubtsFor = (state: CityState, id: string, category: number): number =>
  state.doubts.filter((d) => d.endsWith(`|${id}|${category}`)).length;

/** Passt der Buchstabe und zweifelt nicht mehr als die Hälfte der anderen? */
function valid(state: CityState, seat: CitySeat, category: number): boolean {
  const word = bare(seat.answers[category] ?? '');
  if (!word) return false;
  // Schriftzeichen haben keinen lateinischen Anfang. Darüber entscheidet die Runde.
  if (/^\p{Script=Latin}/u.test(word) && !word.startsWith(state.letter.toLowerCase())) return false;
  return doubtsFor(state, seat.id, category) * 2 <= state.seats.length - 1;
}

/** 20 für die einzige gültige Antwort, 10 für eine eigene, 5 für eine doppelte. */
export function pointsFor(state: CityState, seat: CitySeat, category: number): number {
  if (!valid(state, seat, category)) return 0;
  const others = state.seats.filter((s) => s !== seat && valid(state, s, category));
  if (others.length === 0) return 20;
  return others.some((s) => bare(s.answers[category]!) === bare(seat.answers[category]!)) ? 5 : 10;
}
const sum = (state: CityState, seat: CitySeat): number =>
  state.categories.reduce((n, _, i) => n + pointsFor(state, seat, i), 0);

export const city: GameModule<CityState, CityMove, Options, CityView> = {
  parseOptions(input) {
    if (!isRecord(input) || !Array.isArray(input.categories) || input.categories.length > CITY_MAX) return null;
    const categories = input.categories.map((c: unknown) => (typeof c === 'string' ? cleanText(c, CITY_CATEGORY) : ''));
    const rounds = CITY_ROUNDS.find((n) => n === input.rounds);
    const seconds = CITY_SECONDS.find((n) => n === input.seconds);
    if (!rounds || !seconds || categories.length < CITY_MIN || !categories.every(Boolean)) return null;
    return new Set(categories).size === categories.length ? { categories, rounds, seconds } : null;
  },
  start(options, ctx) {
    const state = begin(options, ctx);
    return state && { state };
  },
  parseMove(input) {
    if (!isRecord(input)) return null;
    if (input.type === 'next') return { type: 'next' };
    if (input.type === 'doubt') {
      const category = cell(input.category, CITY_MAX);
      return typeof input.id === 'string' && category !== null ? { type: 'doubt', id: input.id, category } : null;
    }
    if ((input.type !== 'draft' && input.type !== 'finish') || !Array.isArray(input.answers) || input.answers.length > CITY_MAX) return null;
    const answers = input.answers.map((a: unknown) => (typeof a === 'string' ? cleanText(a, CITY_ANSWER) : ''));
    return { type: input.type, answers };
  },
  move(old, id, move, ctx) {
    const state = copy(old);
    if (move.type === 'next') {
      if (id !== state.leader || state.phase === 'write') return null;
      if (state.phase === 'done') {
        const again = begin(state, ctx);
        return again && { state: again };
      }
      for (const seat of state.seats) seat.points += sum(state, seat);
      if (state.round >= state.rounds) state.phase = 'done';
      else nextRound(state, ctx);
      return { state };
    }
    const seat = state.seats.find((s) => s.id === id);
    if (!seat) return null;
    if (move.type === 'doubt') {
      const target = state.seats.find((s) => s.id === move.id);
      if (state.phase !== 'check' || !target || target === seat || !target.answers[move.category]) return null;
      const doubt = `${id}|${move.id}|${move.category}`;
      state.doubts = state.doubts.includes(doubt) ? state.doubts.filter((d) => d !== doubt) : [...state.doubts, doubt];
      return { state };
    }
    if (state.phase !== 'write' || seat.ready || move.answers.length !== state.categories.length) return null;
    seat.answers = move.answers;
    if (move.type === 'finish') {
      if (!move.answers.every(Boolean)) return null;
      seat.ready = true;
      state.until = Math.min(state.until!, ctx.now + LAST_CALL_MS);
      compareIfReady(state, ctx);
    }
    return { state };
  },
  sync(old, ctx) {
    const here = new Set(players(ctx).map((p) => p.id));
    const state = copy(old);
    state.leader = leaderOf(ctx);
    state.seats = state.seats.filter((s) => here.has(s.id));
    state.doubts = state.doubts.filter((d) => d.split('|').slice(0, 2).every((id) => here.has(id)));
    if (state.phase === 'write') compareIfReady(state, ctx);
    return { state };
  },
  repeatable: (move) => move.type === 'draft' || move.type === 'finish',
  key: (state) => `${state.round}:${state.phase}`,
  wakeAt: (state) => (state.phase === 'write' && state.until !== null ? state.until + GRACE_MS : null),
  wake(old, ctx) {
    if (old.phase !== 'write' || old.until === null || ctx.now < old.until + GRACE_MS) return { state: old };
    return { state: { ...old, phase: 'check', until: null } };
  },
  view(state, viewer) {
    const best = Math.max(0, ...state.seats.map((s) => s.points));
    return {
      phase: state.phase,
      round: state.round,
      rounds: state.rounds,
      letter: state.letter,
      categories: state.categories,
      until: state.until,
      leader: state.leader,
      mine: state.seats.find((s) => s.id === viewer)?.answers ?? null,
      seats: state.seats.map(({ id, points, ready }) => ({ id, points, ready })),
      sheets:
        state.phase !== 'check'
          ? []
          : state.seats.map((seat) => ({
              id: seat.id,
              answers: seat.answers.map((text, i) => ({
                text,
                points: pointsFor(state, seat, i),
                doubts: doubtsFor(state, seat.id, i),
                mine: state.doubts.includes(`${viewer}|${seat.id}|${i}`),
              })),
            })),
      winners: state.phase === 'done' ? state.seats.filter((s) => s.points === best).map((s) => s.id) : [],
    };
  },
};

function compareIfReady(state: CityState, ctx: Ctx): void {
  const waiting = state.seats.some((s) => !s.ready && ctx.seats.find((p) => p.id === s.id)?.connected);
  if (waiting || !state.seats.some((s) => s.ready)) return;
  state.phase = 'check';
  state.until = null;
}
