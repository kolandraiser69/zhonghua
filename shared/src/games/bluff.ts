import { QUIZ_LIE, QUIZ_ROUNDS, QUIZ_SECONDS } from '../party.ts';
import { cleanText } from '../protocol.ts';
import type { BluffMove, BluffView } from '../views.ts';
import { plainWord } from '../words.ts';
import { cell } from './duel.ts';
import { copy, isRecord, type Ctx, type GameModule } from './module.ts';
import { QUIZ_FACTS, type QuizFact } from './quizfacts.ts';

interface Options {
  rounds: number;
  seconds: number;
}
interface BluffSeat {
  id: string;
  points: number;
  gained: number;
  lie: string | null;
  /** Hat die richtige Antwort geschrieben und muss sich eine falsche ausdenken. */
  knew: boolean;
  pick: number | null;
}
export interface BluffState extends Options {
  phase: BluffView['phase'];
  game: number;
  round: number;
  fact: number;
  used: number[];
  until: number | null;
  leader: string | null;
  seats: BluffSeat[];
  /** Erst beim Raten gemischt. `by` bleibt bis zur Auflösung auf dem Server. */
  choices: { text: string; truth: boolean; by: string[] }[];
}

export const PICK_LIE_MS = 40_000;
/** Letzte Eingaben dürfen kurz nach Ablauf noch ankommen. */
export const LIE_GRACE_MS = 1_500;
const CHOICES_MIN = 4;

const players = (ctx: Ctx) => ctx.seats.filter((s) => s.role === 'player');
const leaderOf = (ctx: Ctx) => ctx.seats.find((s) => s.host)?.id ?? null;
const words = (text: string) => text.split(/[^\p{L}\p{N}]+/u).map(plainWord);

/** Lange Stichwörter zählen auch mitten im Wort, kurze nur als eigenes Wort. */
export function tellsTruth(fact: QuizFact, lie: string): boolean {
  if (plainWord(lie) === plainWord(fact.truth)) return true;
  return fact.keys.some((key) => (key.length < 5 ? words(lie).some((w) => w === plainWord(key) || (key.length === 4 && w.startsWith(plainWord(key)))) : plainWord(lie).includes(plainWord(key))));
}

function nextRound(state: BluffState, ctx: Ctx): void {
  let open = QUIZ_FACTS.map((_, i) => i).filter((i) => !state.used.includes(i));
  if (open.length === 0) {
    state.used = [];
    open = QUIZ_FACTS.map((_, i) => i);
  }
  state.fact = open[ctx.random(open.length)]!;
  state.used.push(state.fact);
  state.round++;
  state.phase = 'write';
  state.until = ctx.now + state.seconds * 1000;
  state.choices = [];
  for (const p of players(ctx)) if (!state.seats.some((s) => s.id === p.id)) state.seats.push({ id: p.id, points: 0, gained: 0, lie: null, knew: false, pick: null });
  for (const seat of state.seats) Object.assign(seat, { gained: 0, lie: null, knew: false, pick: null });
}

function begin(options: Options, ctx: Ctx, game: number, used: number[]): BluffState | null {
  if (players(ctx).length < 3) return null;
  const state: BluffState = {
    rounds: options.rounds, seconds: options.seconds, phase: 'write', game, round: 0, fact: 0, used: [...used], until: null, leader: leaderOf(ctx), seats: [], choices: [],
  };
  nextRound(state, ctx);
  return state;
}

/** Alle Antworten beginnen groß und enden ohne Punkt, sonst verrät die Schreibweise etwas. */
const tidy = (text: string) => (text.charAt(0).toLocaleUpperCase('de') + text.slice(1)).replace(/[.\s]+$/u, '');

function toPick(state: BluffState, ctx: Ctx): void {
  const fact = QUIZ_FACTS[state.fact]!;
  const choices: BluffState['choices'] = [{ text: fact.truth, truth: true, by: [] }];
  for (const seat of state.seats) {
    if (!seat.lie) continue;
    const same = choices.find((c) => !c.truth && plainWord(c.text) === plainWord(seat.lie!));
    if (same) same.by.push(seat.id);
    else choices.push({ text: seat.lie, truth: false, by: [seat.id] });
  }
  for (const text of fact.spare) {
    if (choices.length < CHOICES_MIN && !choices.some((c) => plainWord(c.text) === plainWord(text))) choices.push({ text, truth: false, by: [] });
  }
  state.choices = [];
  while (choices.length > 0) state.choices.push(choices.splice(ctx.random(choices.length), 1)[0]!);
  state.phase = 'pick';
  state.until = ctx.now + PICK_LIE_MS;
}

/** 2 Punkte für die richtige Antwort, 1 für jede Person, die auf die eigene Lüge hereinfällt. */
function reveal(state: BluffState): void {
  for (const seat of state.seats) {
    const picked = seat.pick === null ? null : state.choices[seat.pick]!;
    if (!picked) continue;
    if (picked.truth) seat.gained += 2;
    for (const by of picked.by) {
      const author = state.seats.find((s) => s.id === by);
      if (author) author.gained += 1;
    }
  }
  for (const seat of state.seats) seat.points += seat.gained;
  state.phase = 'reveal';
  state.until = null;
}

function advance(state: BluffState, ctx: Ctx): void {
  const here = state.seats.filter((s) => ctx.seats.find((p) => p.id === s.id)?.connected);
  if (here.length === 0) return;
  if (state.phase === 'write' && here.every((s) => s.lie !== null)) toPick(state, ctx);
  else if (state.phase === 'pick' && here.every((s) => s.pick !== null)) reveal(state);
}

export const bluff: GameModule<BluffState, BluffMove, Options, BluffView> = {
  parseOptions(input) {
    if (!isRecord(input)) return null;
    const rounds = QUIZ_ROUNDS.find((n) => n === input.rounds);
    const seconds = QUIZ_SECONDS.find((n) => n === input.seconds);
    return rounds && seconds ? { rounds, seconds } : null;
  },
  start(options, ctx) {
    const state = begin(options, ctx, 1, []);
    return state && { state };
  },
  parseMove(input) {
    if (!isRecord(input)) return null;
    if (input.type === 'next') return { type: 'next' };
    if (input.type === 'lie') {
      const text = typeof input.text === 'string' ? tidy(cleanText(input.text, QUIZ_LIE)) : '';
      return plainWord(text) ? { type: 'lie', text } : null;
    }
    const choice = cell(input.choice, 20);
    return input.type === 'pick' && choice !== null ? { type: 'pick', choice } : null;
  },
  move(old, id, move, ctx) {
    const state = copy(old);
    if (move.type === 'next') {
      if (id !== state.leader) return null;
      if (state.phase === 'done') {
        const again = begin(state, ctx, state.game + 1, state.used);
        return again && { state: again };
      }
      if (state.phase !== 'reveal') return null;
      if (state.round >= state.rounds) state.phase = 'done';
      else nextRound(state, ctx);
      return { state };
    }
    const seat = state.seats.find((s) => s.id === id);
    if (!seat) return null;
    if (move.type === 'lie') {
      if (state.phase !== 'write' || seat.lie !== null) return null;
      if (tellsTruth(QUIZ_FACTS[state.fact]!, move.text)) seat.knew = true;
      else seat.lie = move.text;
    } else {
      const choice = state.choices[move.choice];
      if (state.phase !== 'pick' || seat.pick !== null || !choice || choice.by.includes(id)) return null;
      seat.pick = move.choice;
    }
    advance(state, ctx);
    return { state };
  },
  sync(old, ctx) {
    const here = new Set(players(ctx).map((p) => p.id));
    const state = copy(old);
    state.leader = leaderOf(ctx);
    state.seats = state.seats.filter((s) => here.has(s.id));
    advance(state, ctx);
    return { state };
  },
  key: (state) => `${state.game}:${state.round}:${state.phase}`,
  wakeAt: (state) => (state.until === null ? null : state.until + LIE_GRACE_MS),
  wake(old, ctx) {
    if (old.until === null || ctx.now < old.until + LIE_GRACE_MS) return { state: old };
    const state = copy(old);
    if (state.phase === 'write') toPick(state, ctx);
    else reveal(state);
    return { state };
  },
  view(state, viewer) {
    const mine = state.seats.find((s) => s.id === viewer);
    const open = state.phase === 'reveal' || state.phase === 'done';
    const best = Math.max(0, ...state.seats.map((s) => s.points));
    return {
      phase: state.phase,
      round: state.round,
      rounds: state.rounds,
      question: QUIZ_FACTS[state.fact]!.question,
      until: state.until,
      leader: state.leader,
      lie: mine?.lie ?? null,
      knew: mine?.knew ?? false,
      pick: mine?.pick ?? null,
      seats: state.seats.map((s) => ({
        id: s.id,
        points: s.points,
        gained: open ? s.gained : 0,
        ready: state.phase === 'write' ? s.lie !== null : state.phase === 'pick' ? s.pick !== null : false,
      })),
      choices: state.choices.map((c, i) => ({
        text: c.text,
        own: c.by.includes(viewer),
        truth: open ? c.truth : null,
        by: open ? c.by : [],
        picked: open ? state.seats.filter((s) => s.pick === i).map((s) => s.id) : [],
      })),
      winners: state.phase === 'done' ? state.seats.filter((s) => s.points === best).map((s) => s.id) : [],
    };
  },
};
