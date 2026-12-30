import { CODE_COLORS, CODE_TRIES, type CodeMove, type CodeView } from '../views.ts';
import { copy, isRecord, type Ctx, type GameModule } from './module.ts';

interface Options {
  length: number;
}
interface CodeSeat {
  id: string;
  tries: number[][];
  marks: [number, number][];
  wins: number;
}
export interface CodeState extends Options {
  round: number;
  phase: 'play' | 'done';
  secret: number[];
  seats: CodeSeat[];
  winners: string[];
}

/** Richtig am Platz, dann richtige Farbe am falschen Platz. */
export function markGuess(secret: number[], guess: number[]): [number, number] {
  const exact = guess.filter((c, i) => secret[i] === c).length;
  let common = 0;
  for (let c = 0; c < CODE_COLORS; c++) {
    common += Math.min(secret.filter((x) => x === c).length, guess.filter((x) => x === c).length);
  }
  return [exact, common - exact];
}

const solvedIn = (state: CodeState, seat: CodeSeat): number | null =>
  seat.marks.at(-1)?.[0] === state.length ? seat.tries.length : null;
const bestOf = (state: CodeState): number => Math.min(CODE_TRIES, ...state.seats.map((s) => solvedIn(state, s) ?? CODE_TRIES));
/** Fertig ist auch, wer niemanden mehr einholen kann. */
const finished = (state: CodeState, seat: CodeSeat): boolean =>
  solvedIn(state, seat) !== null || seat.tries.length >= bestOf(state);

const players = (ctx: Ctx) => ctx.seats.filter((s) => s.role === 'player');

function begin(length: number, round: number, ctx: Ctx, old: CodeSeat[]): CodeState {
  return {
    length,
    round,
    phase: 'play',
    secret: Array.from({ length }, () => ctx.random(CODE_COLORS)),
    seats: players(ctx)
      .filter((p) => p.connected)
      .map(({ id }) => ({ id, tries: [], marks: [], wins: old.find((s) => s.id === id)?.wins ?? 0 })),
    winners: [],
  };
}

function settle(state: CodeState): CodeState {
  if (state.phase === 'done' || !state.seats.every((s) => finished(state, s))) return state;
  state.phase = 'done';
  const best = bestOf(state);
  for (const seat of state.seats) {
    if (solvedIn(state, seat) !== best) continue;
    state.winners.push(seat.id);
    seat.wins++;
  }
  return state;
}

export const code: GameModule<CodeState, CodeMove, Options, CodeView> = {
  parseOptions: (input) => (isRecord(input) && (input.length === 4 || input.length === 5) ? { length: input.length } : null),
  start(options, ctx) {
    const state = begin(options.length, 1, ctx, []);
    return state.seats.length > 0 ? { state } : null;
  },
  parseMove(input) {
    if (!isRecord(input)) return null;
    if (input.type === 'next') return { type: 'next' };
    const { colors } = input;
    if (input.type !== 'guess' || !Array.isArray(colors) || colors.length > 5) return null;
    return colors.every((c) => Number.isInteger(c) && c >= 0 && c < CODE_COLORS) ? { type: 'guess', colors: colors as number[] } : null;
  },
  move(old, id, move, ctx) {
    if (move.type === 'next') {
      if (old.phase !== 'done' || !players(ctx).some((p) => p.id === id)) return null;
      return { state: begin(old.length, old.round + 1, ctx, old.seats) };
    }
    const state = copy(old);
    const seat = state.seats.find((s) => s.id === id);
    if (!seat || state.phase === 'done' || finished(state, seat) || move.colors.length !== state.length) return null;
    seat.tries.push(move.colors);
    seat.marks.push(markGuess(state.secret, move.colors));
    return { state: settle(state) };
  },
  /** Wer geht, hält die anderen nicht auf. */
  sync(old, ctx) {
    const here = new Set(players(ctx).map((p) => p.id));
    if (old.phase === 'done' || old.seats.every((s) => here.has(s.id))) return { state: old };
    const state = copy(old);
    state.seats = state.seats.filter((s) => here.has(s.id));
    return { state: settle(state) };
  },
  // Alle raten gleichzeitig, darum ändert ein Versuch den Schlüssel nicht.
  key: (state) => `${state.round}:${state.phase}`,
  wakeAt: () => null,
  wake: (state) => ({ state }),
  view: (state, viewer) => ({
    phase: state.phase,
    round: state.round,
    length: state.length,
    secret: state.phase === 'done' ? state.secret : null,
    winners: state.winners,
    seats: state.seats.map((seat) => ({
      id: seat.id,
      // Fremde Farben wären ein Tipp. Bis zum Ende sieht man nur, wie nah jemand ist.
      tries: seat.id === viewer || state.phase === 'done' ? seat.tries : null,
      marks: seat.marks,
      finished: finished(state, seat),
      solved: solvedIn(state, seat) !== null,
      wins: seat.wins,
    })),
  }),
};
