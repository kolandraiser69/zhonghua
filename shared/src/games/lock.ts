import {
  LOCK_LANGUAGES, LOCK_LETTERS, LOCK_MODES, LOCK_REST_MS, LOCK_TRIES, markWord,
  type LockLanguage, type LockMode, type LockMove, type LockView,
} from '../lock.ts';
import { ALLOWED, ANSWERS } from './lockwords.ts';
import { copy, isRecord, type Ctx, type GameModule } from './module.ts';

interface Options {
  mode: LockMode;
  language: LockLanguage;
}
interface LockSeat {
  id: string;
  tries: string[];
  /** Wann das Schloss aufging. */
  solvedAt: number | null;
  wins: number;
}
export interface LockState extends Options {
  round: number;
  phase: 'play' | 'done';
  word: string;
  /** Zuletzt benutzte Wörter, damit sich im Wettrennen nichts wiederholt. */
  used: string[];
  day: string | null;
  nextAt: number | null;
  until: number | null;
  seats: LockSeat[];
  winners: string[];
}

// Ein Tag für alle: Das Wort wechselt um Mitternacht in Zürich, Berlin, Rom und Sarajevo.
const CLOCK = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' });
export const dayOf = (now: number): string => CLOCK.format(now);
/** Mitternacht ist je nach Sommerzeit 22 oder 23 Uhr UTC. */
export function nextDay(now: number): number {
  const noon = Date.parse(`${dayOf(now)}T12:00:00Z`);
  const late = noon + 11 * 3_600_000;
  return dayOf(late - 1) === dayOf(now) ? late : late - 3_600_000;
}

/** Jeden Tag ein anderes Wort, erst nach allen Wörtern beginnt es von vorn. Die Reihenfolge kennt nur der Server. */
function wordOfDay(language: LockLanguage, day: string, ctx: Ctx): string {
  const words = ANSWERS[language];
  const n = Math.floor(Date.parse(day) / 86_400_000);
  const order = words.map((_, i) => i);
  const fixed = ctx.fixed ?? ((_label: string, max: number) => max - 1);
  for (let i = order.length - 1; i > 0; i--) {
    const j = fixed(`${language}:${i}`, i + 1);
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  return words[order[n % words.length]!]!;
}

const players = (ctx: Ctx) => ctx.seats.filter((s) => s.role === 'player');
const diaryKey = (state: Pick<LockState, 'language' | 'day'>) => `${state.language}:${state.day}`;
const solved = (state: LockState, seat: LockSeat): boolean => seat.tries.at(-1) === state.word;
const finished = (state: LockState, seat: LockSeat): boolean => solved(state, seat) || seat.tries.length >= LOCK_TRIES;

/** Wer das Tageswort heute schon angefangen hat, macht dort weiter, egal in welcher Lobby. */
const sit = (state: LockState, id: string, wins: number, ctx: Ctx): LockSeat => ({
  id,
  tries: state.day === null ? [] : (ctx.diary?.(id, diaryKey(state)) ?? []),
  solvedAt: null,
  wins,
});

function begin({ mode, language }: Options, round: number, ctx: Ctx, old: LockState | null): LockState {
  const daily = mode === 'daily';
  const day = daily ? dayOf(ctx.now) : null;
  const fresh = ANSWERS[language].filter((w) => !old?.used.includes(w));
  const word = day ? wordOfDay(language, day, ctx) : fresh[ctx.random(fresh.length)]!;
  const state: LockState = {
    mode, language, round, phase: 'play', word, used: [...(old?.used ?? []), word].slice(-200),
    day, nextAt: daily ? nextDay(ctx.now) : null, until: null, seats: [], winners: [],
  };
  state.seats = players(ctx)
    .filter((p) => p.connected)
    .map(({ id }) => sit(state, id, old?.seats.find((s) => s.id === id)?.wins ?? 0, ctx));
  return settle(state);
}

/** Im Wettrennen gewinnt, wer weniger Versuche braucht, bei gleich vielen die schnellere Person. Das Tageswort hat keinen Sieger. */
function settle(state: LockState, over = false): LockState {
  if (state.phase === 'done' || (!over && !state.seats.every((s) => finished(state, s)))) return state;
  state.phase = 'done';
  state.until = null;
  if (state.mode === 'daily') return state;
  const [best] = state.seats
    .filter((s) => solved(state, s))
    .sort((a, b) => a.tries.length - b.tries.length || (a.solvedAt ?? 0) - (b.solvedAt ?? 0));
  if (best) {
    best.wins++;
    state.winners = [best.id];
  }
  return state;
}

export const lock: GameModule<LockState, LockMove, Options, LockView> = {
  parseOptions(input) {
    if (!isRecord(input)) return null;
    const mode = input.mode as LockMode;
    const language = input.language as LockLanguage;
    return LOCK_MODES.includes(mode) && LOCK_LANGUAGES.includes(language) ? { mode, language } : null;
  },
  start(options, ctx) {
    const state = begin(options, 1, ctx, null);
    return state.seats.length > 0 ? { state } : null;
  },
  parseMove(input) {
    if (!isRecord(input)) return null;
    if (input.type === 'next') return { type: 'next' };
    if (input.type !== 'guess' || typeof input.word !== 'string') return null;
    const word = input.word.toLowerCase();
    return word.length === LOCK_LETTERS ? { type: 'guess', word } : null;
  },
  move(old, id, move, ctx) {
    if (move.type === 'next') {
      if (!players(ctx).some((p) => p.id === id)) return null;
      // Ein neues Tageswort gibt es erst am nächsten Tag.
      if (old.mode === 'daily' ? old.day === dayOf(ctx.now) : old.phase !== 'done') return null;
      return { state: begin(old, old.round + 1, ctx, old) };
    }
    const state = copy(old);
    const seat = state.seats.find((s) => s.id === id);
    if (!seat || state.phase === 'done' || finished(state, seat)) return null;
    if (!ALLOWED[state.language].has(move.word) || seat.tries.includes(move.word)) return null;
    seat.tries.push(move.word);
    if (solved(state, seat)) {
      seat.solvedAt = ctx.now;
      if (state.mode === 'race') state.until ??= ctx.now + LOCK_REST_MS;
    }
    return { state: settle(state) };
  },
  /** Wer geht, hält niemanden auf. Zum Tageswort darf man jederzeit dazukommen. */
  sync(old, ctx) {
    const here = players(ctx);
    const gone = old.seats.some((s) => !here.some((p) => p.id === s.id));
    const late = old.mode === 'daily' ? here.filter((p) => p.connected && !old.seats.some((s) => s.id === p.id)) : [];
    if (late.length === 0 && (!gone || old.phase === 'done')) return { state: old };
    const state = copy(old);
    state.seats = state.seats.filter((s) => here.some((p) => p.id === s.id));
    state.seats.push(...late.map((p) => sit(state, p.id, 0, ctx)));
    if (late.length > 0) state.phase = 'play';
    return { state: settle(state) };
  },
  key: (state) => `${state.round}:${state.phase}`,
  wakeAt: (state) => state.until,
  wake: (state, ctx) => ({ state: state.until !== null && ctx.now >= state.until ? settle(copy(state), true) : state }),
  diary: (state) => (state.day === null ? null : { key: diaryKey(state), tries: Object.fromEntries(state.seats.map((s) => [s.id, s.tries])) }),
  view(state, viewer) {
    const me = state.seats.find((s) => s.id === viewer);
    // Das Tageswort bleibt für alle geheim, die es noch raten können. Das gilt auch für Zuschauer.
    const knows = state.mode === 'daily' ? !!me && finished(state, me) : state.phase === 'done';
    return {
      phase: state.phase,
      mode: state.mode,
      language: state.language,
      round: state.round,
      day: state.day,
      nextAt: state.nextAt,
      until: state.until,
      word: knows ? state.word : null,
      winners: state.winners,
      seats: state.seats.map((seat) => ({
        id: seat.id,
        tries: knows || seat.id === viewer ? seat.tries : null,
        marks: seat.tries.map((guess) => markWord(state.word, guess)),
        finished: finished(state, seat),
        solved: solved(state, seat),
        wins: seat.wins,
      })),
    };
  },
};
