import { SUDOKU_LEVELS, SUDOKU_REST_MS, type SudokuLevel, type SudokuMove, type SudokuView } from '../sudoku.ts';
import { copy, isRecord, type Ctx, type GameModule } from './module.ts';
import { makeSudoku } from './sudokugen.ts';

interface Options {
  level: SudokuLevel;
}
interface SudokuSeat {
  id: string;
  cells: string;
  notes: number[];
  time: number | null;
  quit: boolean;
  wins: number;
}
export interface SudokuState extends Options {
  round: number;
  phase: 'play' | 'done';
  puzzle: string;
  solution: string;
  startedAt: number;
  until: number | null;
  seats: SudokuSeat[];
  winners: string[];
}

const players = (ctx: Ctx) => ctx.seats.filter((s) => s.role === 'player');
const empty = (cells: string): number => [...cells].filter((c) => c === '0').length;
const finished = (seat: SudokuSeat): boolean => seat.time !== null || seat.quit;

function begin(level: SudokuLevel, round: number, ctx: Ctx, old: SudokuSeat[]): SudokuState {
  const { puzzle, solution } = makeSudoku(level, ctx.random);
  return {
    level,
    round,
    phase: 'play',
    puzzle,
    solution,
    startedAt: ctx.now,
    until: null,
    seats: players(ctx)
      .filter((p) => p.connected)
      .map(({ id }) => ({ id, cells: puzzle, notes: Array<number>(81).fill(0), time: null, quit: false, wins: old.find((s) => s.id === id)?.wins ?? 0 })),
    winners: [],
  };
}

function settle(state: SudokuState, over = false): SudokuState {
  if (state.phase === 'done' || (!over && !state.seats.every(finished))) return state;
  state.phase = 'done';
  state.until = null;
  const best = Math.min(...state.seats.map((s) => s.time ?? Infinity));
  for (const seat of state.seats) {
    if (seat.time === null || seat.time !== best) continue;
    state.winners.push(seat.id);
    seat.wins++;
  }
  return state;
}

/** Alle lösen gleichzeitig dasselbe Sudoku. Wer zuerst fertig ist, gewinnt. */
export const sudoku: GameModule<SudokuState, SudokuMove, Options, SudokuView> = {
  parseOptions: (input) =>
    isRecord(input) && SUDOKU_LEVELS.includes(input.level as SudokuLevel) ? { level: input.level as SudokuLevel } : null,
  start({ level }, ctx) {
    const state = begin(level, 1, ctx, []);
    return state.seats.length > 0 ? { state } : null;
  },
  parseMove(input) {
    if (!isRecord(input)) return null;
    if (input.type === 'next' || input.type === 'quit') return { type: input.type };
    const { cells, notes } = input;
    if (input.type !== 'save' || typeof cells !== 'string' || !/^\d{81}$/.test(cells)) return null;
    if (!Array.isArray(notes) || notes.length !== 81 || !notes.every((n) => Number.isInteger(n) && n >= 0 && n < 512)) return null;
    return { type: 'save', cells, notes: notes as number[] };
  },
  // Ein Zwischenstand ersetzt nur den vorigen.
  repeatable: (move) => move.type === 'save',
  move(old, id, move, ctx) {
    if (move.type === 'next') {
      if (old.phase !== 'done' || !players(ctx).some((p) => p.id === id)) return null;
      return { state: begin(old.level, old.round + 1, ctx, old.seats) };
    }
    const state = copy(old);
    const seat = state.seats.find((s) => s.id === id);
    if (!seat || state.phase === 'done' || finished(seat)) return null;
    if (move.type === 'quit') {
      seat.quit = true;
      return { state: settle(state) };
    }
    if ([...state.puzzle].some((c, i) => c !== '0' && c !== move.cells[i])) return null;
    seat.cells = move.cells;
    seat.notes = move.notes;
    if (seat.cells === state.solution) {
      seat.time = ctx.now - state.startedAt;
      state.until ??= ctx.now + SUDOKU_REST_MS;
    }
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
  key: (state) => `${state.round}:${state.phase}`,
  wakeAt: (state) => state.until,
  wake: (state, ctx) => ({ state: state.until !== null && ctx.now >= state.until ? settle(copy(state), true) : state }),
  view(state, viewer) {
    const blanks = empty(state.puzzle);
    const mine = state.seats.find((s) => s.id === viewer);
    return {
      phase: state.phase,
      level: state.level,
      round: state.round,
      puzzle: state.puzzle,
      solution: state.phase === 'done' ? state.solution : null,
      startedAt: state.startedAt,
      until: state.until,
      winners: state.winners,
      mine: mine ? { cells: mine.cells, notes: mine.notes } : null,
      seats: state.seats.map(({ id, cells, time, quit, wins }) => ({ id, filled: blanks - empty(cells), time, quit, wins })),
      blanks,
    };
  },
};
