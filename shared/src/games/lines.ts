import type { LinesMove, LinesView } from '../views.ts';
import { bothHere, copy, isRecord, leaveCheck, parsePair, type GameModule } from './module.ts';

interface Options {
  first: string;
  second: string;
}
export interface LinesState extends Options {
  game: number;
  step: number;
  /** 0 ist die beginnende Person, 1 die andere. Zeile für Zeile von oben. */
  cells: (0 | 1 | null)[];
  turn: 0 | 1;
  last: number | null;
  line: number[] | null;
  /** Gewonnene Partien pro Person, über Revanchen hinweg. */
  score: Record<string, number>;
  result: LinesView['result'];
}

interface Shape {
  cols: number;
  rows: number;
  /** So viele in einer Reihe gewinnen. */
  need: number;
  /** Steine fallen nach unten. */
  falls: boolean;
}

/** Tic-Tac-Toe und Vier gewinnt unterscheiden sich nur in Größe und Schwerkraft. */
export function lines({ cols, rows, need, falls }: Shape): GameModule<LinesState, LinesMove, Options, LinesView> {
  const begin = ({ first, second }: Options, game: number, score: Record<string, number>): LinesState => ({
    first,
    second,
    game,
    step: 0,
    cells: Array<null>(cols * rows).fill(null),
    turn: 0,
    last: null,
    line: null,
    score,
    result: null,
  });

  const landing = (cells: LinesState['cells'], at: number): number | null => {
    if (at < 0 || at >= cells.length) return null;
    if (!falls) return cells[at] === null ? at : null;
    for (let row = rows - 1; row >= 0; row--) {
      const cell = row * cols + (at % cols);
      if (cells[cell] === null) return cell;
    }
    return null;
  };

  /** Alle Felder, die durch den letzten Stein eine Reihe bilden. */
  const lineThrough = (cells: LinesState['cells'], at: number): number[] | null => {
    const won = new Set<number>();
    for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]] as const) {
      const run = [at];
      for (const way of [1, -1]) {
        let x = (at % cols) + dx * way;
        let y = Math.floor(at / cols) + dy * way;
        while (x >= 0 && x < cols && y >= 0 && y < rows && cells[y * cols + x] === cells[at]) {
          run.push(y * cols + x);
          x += dx * way;
          y += dy * way;
        }
      }
      if (run.length >= need) run.forEach((cell) => won.add(cell));
    }
    return won.size > 0 ? [...won].sort((a, b) => a - b) : null;
  };

  return {
    parseOptions(input) {
      const pair = parsePair(input, 'first', 'second');
      return pair && { first: pair[0], second: pair[1] };
    },
    start: (options, ctx) =>
      bothHere(options.first, options.second, ctx)
        ? { state: begin(options, 1, { [options.first]: 0, [options.second]: 0 }) }
        : null,

    parseMove(input) {
      if (!isRecord(input)) return null;
      if (input.type === 'place') return Number.isInteger(input.at) ? { type: 'place', at: input.at as number } : null;
      return input.type === 'resign' || input.type === 'rematch' ? { type: input.type } : null;
    },

    move(old, id, move, ctx) {
      const me = id === old.first ? 0 : id === old.second ? 1 : null;
      if (me === null) return null;
      if (move.type === 'rematch') {
        if (!old.result || !bothHere(old.first, old.second, ctx)) return null;
        return { state: begin({ first: old.second, second: old.first }, old.game + 1, old.score) };
      }
      if (old.result) return null;
      const state = copy(old);
      state.step++;
      if (move.type === 'resign') {
        const winner = me === 0 ? state.second : state.first;
        state.result = { winner, reason: 'resign' };
        state.score[winner]!++;
        return { state };
      }
      const cell = move.type === 'place' && me === state.turn ? landing(state.cells, move.at) : null;
      if (cell === null) return null;
      state.cells[cell] = me;
      state.last = cell;
      state.line = lineThrough(state.cells, cell);
      if (state.line) {
        state.result = { winner: id, reason: 'line' };
        state.score[id]!++;
      } else if (state.cells.every((c) => c !== null)) state.result = { winner: null, reason: 'full' };
      else state.turn = me === 0 ? 1 : 0;
      return { state };
    },

    sync: (state, ctx) => ({ state: leaveCheck(state, [state.first, state.second], ctx) }),
    key: (state) => `${state.game}:${state.step}`,
    wakeAt: () => null,
    wake: (state) => ({ state }),
    view: ({ first, second, cells, turn, last, line, score, result }) => ({
      first,
      second,
      cols,
      rows,
      cells,
      turn: result ? null : turn === 0 ? first : second,
      last,
      line,
      score,
      result,
    }),
  };
}

export const connect = lines({ cols: 7, rows: 6, need: 4, falls: true });
export const tictactoe = lines({ cols: 3, rows: 3, need: 3, falls: false });
