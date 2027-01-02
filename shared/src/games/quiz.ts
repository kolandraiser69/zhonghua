import { FLAG_SETS, FLAG_TWINS, flagNeighbours, isOldFlag, NOW_FLAGS, OLD_FLAG_IDS, type FlagSet } from '../flags.ts';
import { GUESS_ROUNDS, GUESS_SECONDS } from '../party.ts';
import type { QuizMove, QuizView } from '../views.ts';
import { cell } from './duel.ts';
import { copy, isRecord, type Ctx, type GameModule } from './module.ts';
import { RUNE_FACTS } from './runefacts.ts';

interface Options {
  rounds: number;
  seconds: number;
  /** Nur beim Flaggenquiz. */
  set: FlagSet | null;
}
interface QuizSeat {
  id: string;
  points: number;
  gained: number;
  right: number;
  pick: number | null;
  /** Wie viele Millisekunden beim Antworten noch übrig waren. */
  spare: number;
}
export interface QuizState extends Options {
  phase: QuizView['phase'];
  game: number;
  round: number;
  /** Schon gestellte Fragen: Nummern oder Kennungen der Flaggen. */
  used: string[];
  question: string | null;
  /** Zufällige Kennung des Bildes. Welche Flagge dahinter steckt, weiß nur der Server. */
  image: string | null;
  choices: string[];
  truth: number;
  until: number | null;
  leader: string | null;
  seats: QuizSeat[];
}

/** Letzte Antworten dürfen kurz nach Ablauf noch ankommen. */
export const GUESS_GRACE_MS = 800;
/** So lange steht die Auflösung. Danach geht es von selbst weiter, ohne Knopf. */
export const GUESS_SHOW_MS = 5_000;
/** Für die richtige Antwort, dazu bis zu so viel für die Schnelligkeit. */
export const GUESS_RIGHT = 100;
export const GUESS_SPEED = 50;

const players = (ctx: Ctx) => ctx.seats.filter((s) => s.role === 'player');
const leaderOf = (ctx: Ctx) => ctx.seats.find((s) => s.host)?.id ?? null;
const poolOf = (state: Options): readonly string[] =>
  state.set === null ? RUNE_FACTS.map((_, i) => String(i)) : state.set === 'now' ? NOW_FLAGS : state.set === 'old' ? OLD_FLAG_IDS : [...NOW_FLAGS, ...OLD_FLAG_IDS];

function shuffled<T>(list: readonly T[], ctx: Ctx): T[] {
  const rest = [...list];
  const out: T[] = [];
  while (rest.length > 0) out.push(rest.splice(ctx.random(rest.length), 1)[0]!);
  return out;
}

/** Drei falsche Länder, zwei davon aus derselben Weltgegend, damit man genau hinsehen muss. */
export function wrongFlags(id: string, ctx: Ctx): string[] {
  const twins = FLAG_TWINS.flatMap((pair) => (pair.some((t) => t === id) ? [...pair] : []));
  const fits = (other: string) => other !== id && !twins.includes(other);
  const near = shuffled(flagNeighbours(id).filter(fits), ctx).slice(0, 2);
  const all = isOldFlag(id) ? OLD_FLAG_IDS : NOW_FLAGS;
  const [far] = shuffled(all.filter((other) => fits(other) && !near.includes(other) && !FLAG_TWINS.some((pair) => pair.some((t) => t === other) && pair.some((t) => near.includes(t)))), ctx);
  return [...near, far!];
}

function nextRound(state: QuizState, ctx: Ctx): void {
  const pool = poolOf(state);
  let open = pool.filter((id) => !state.used.includes(id));
  if (open.length === 0) {
    state.used = [];
    open = [...pool];
  }
  let id = open[ctx.random(open.length)]!;
  if (state.set === 'all') {
    // Es gibt viel mehr heutige Flaggen. Gemischt heißt trotzdem ungefähr halb und halb.
    const old = ctx.random(2) === 0;
    const half = open.filter((other) => isOldFlag(other) === old);
    if (half.length > 0) id = half[ctx.random(half.length)]!;
  }
  state.used.push(id);
  const fact = state.set === null ? RUNE_FACTS[Number(id)]! : null;
  const truth = fact ? fact.truth : id;
  state.choices = shuffled([truth, ...(fact ? fact.wrong : wrongFlags(id, ctx))], ctx);
  state.truth = state.choices.indexOf(truth);
  state.question = fact?.question ?? null;
  state.image = fact ? null : (ctx.seal?.(id) ?? '');
  state.round++;
  state.phase = 'ask';
  state.until = ctx.now + state.seconds * 1000;
  for (const p of players(ctx)) if (!state.seats.some((s) => s.id === p.id)) state.seats.push({ id: p.id, points: 0, gained: 0, right: 0, pick: null, spare: 0 });
  for (const seat of state.seats) Object.assign(seat, { gained: 0, pick: null, spare: 0 });
}

function begin(options: Options, ctx: Ctx, game: number, used: string[]): QuizState | null {
  if (players(ctx).length === 0) return null;
  const state: QuizState = {
    rounds: options.rounds, seconds: options.seconds, set: options.set, phase: 'ask', game, round: 0, used: [...used],
    question: null, image: null, choices: [], truth: 0, until: null, leader: leaderOf(ctx), seats: [],
  };
  nextRound(state, ctx);
  return state;
}

function reveal(state: QuizState, ctx: Ctx): void {
  for (const seat of state.seats) {
    if (seat.pick !== state.truth) continue;
    seat.gained = GUESS_RIGHT + Math.round((GUESS_SPEED * seat.spare) / (state.seconds * 1000));
    seat.points += seat.gained;
    seat.right++;
  }
  state.phase = 'reveal';
  state.until = ctx.now + GUESS_SHOW_MS;
}

function advance(state: QuizState, ctx: Ctx): void {
  const here = state.seats.filter((s) => ctx.seats.find((p) => p.id === s.id)?.connected);
  if (state.phase === 'ask' && here.length > 0 && here.every((s) => s.pick !== null)) reveal(state, ctx);
}

function goOn(state: QuizState, ctx: Ctx): void {
  if (state.round < state.rounds) return nextRound(state, ctx);
  state.phase = 'done';
  state.until = null;
}

/** Flaggenquiz und Runeterra-Quiz: Alle antworten gleichzeitig, vier Antworten, schnell sein lohnt sich. */
const quiz = (flags: boolean): GameModule<QuizState, QuizMove, Options, QuizView> => ({
  parseOptions(input) {
    if (!isRecord(input)) return null;
    const rounds = GUESS_ROUNDS.find((n) => n === input.rounds);
    const seconds = GUESS_SECONDS.find((n) => n === input.seconds);
    const set = flags ? FLAG_SETS.find((id) => id === input.set) : null;
    return rounds && seconds && set !== undefined ? { rounds, seconds, set } : null;
  },
  start(options, ctx) {
    const state = begin(options, ctx, 1, []);
    return state && { state };
  },
  parseMove(input) {
    if (!isRecord(input)) return null;
    if (input.type === 'next') return { type: 'next' };
    const choice = cell(input.choice, 4);
    return input.type === 'pick' && choice !== null ? { type: 'pick', choice } : null;
  },
  move(old, id, move, ctx) {
    const state = copy(old);
    if (move.type === 'next') {
      if (id !== state.leader || state.phase !== 'done') return null;
      const again = begin(state, ctx, state.game + 1, state.used);
      return again && { state: again };
    }
    const seat = state.seats.find((s) => s.id === id);
    if (!seat || state.phase !== 'ask' || seat.pick !== null) return null;
    seat.pick = move.choice;
    seat.spare = Math.max(0, state.until! - ctx.now);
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
  wakeAt: (state) => (state.until === null ? null : state.until + (state.phase === 'ask' ? GUESS_GRACE_MS : 0)),
  wake(old, ctx) {
    if (old.until === null || ctx.now < old.until + (old.phase === 'ask' ? GUESS_GRACE_MS : 0)) return { state: old };
    const state = copy(old);
    if (state.phase === 'ask') reveal(state, ctx);
    else goOn(state, ctx);
    return { state };
  },
  view(state, viewer) {
    const open = state.phase !== 'ask';
    const best = Math.max(0, ...state.seats.map((s) => s.points));
    return {
      phase: state.phase,
      round: state.round,
      rounds: state.rounds,
      until: state.until,
      leader: state.leader,
      question: state.question,
      image: state.image,
      choices: state.choices,
      truth: open ? state.truth : null,
      pick: state.seats.find((s) => s.id === viewer)?.pick ?? null,
      seats: state.seats.map((s) => ({
        id: s.id,
        points: s.points,
        right: s.right,
        gained: open ? s.gained : 0,
        ready: !open && s.pick !== null,
        pick: open ? s.pick : null,
      })),
      winners: state.phase === 'done' && best > 0 ? state.seats.filter((s) => s.points === best).map((s) => s.id) : [],
    };
  },
});
export const flags = quiz(true);
export const runes = quiz(false);
