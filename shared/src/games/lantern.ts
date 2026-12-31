import { LANTERN_SIZE as SIZE, type DuelColor, type LanternMove, type LanternView } from '../views.ts';
import { cell, duel, other, thrice, type DuelState } from './duel.ts';
import type { Ctx } from './module.ts';

/** Laternenlauf, eigenes Spiel: Das Feld unter einem Boten sagt, wie weit er geht, und dreht sich danach weiter. */
interface Board {
  board: LanternView['board'];
  steps: number[];
  /** Züge seit dem letzten Schlagen. */
  quiet: number;
  seen: string[];
  last: LanternView['last'];
}
type State = DuelState<Board>;
type Position = Pick<Board, 'board' | 'steps'>;

const CELLS = SIZE * SIZE;
const QUIET_LIMIT = 60;
const WAYS = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;

/** Beide Seiten sehen von sich aus dieselben Zahlen, darum ist das Brett punktsymmetrisch. */
function shuffled(random: Ctx['random']): number[] {
  const half = Math.floor(CELLS / 2);
  const bag = Array.from({ length: half }, (_, i) => (i % 3) + 1);
  for (let i = half - 1; i > 0; i--) {
    const j = random(i + 1);
    [bag[i], bag[j]] = [bag[j]!, bag[i]!];
  }
  return [...bag, random(3) + 1, ...bag.toReversed()];
}

/** Genau so viele Schritte, wie die Zahl sagt, dabei höchstens einmal abbiegen. Unterwegs muss alles frei sein. */
export function reach({ board, steps }: Position, from: number): number[] {
  const piece = board[from];
  if (!piece) return [];
  const far = piece.lantern ? 1 : steps[from]!;
  const found = new Set<number>();
  const walk = (at: number, left: number, way: number, turned: boolean): void => {
    const x = (at % SIZE) + WAYS[way]![0];
    const y = Math.floor(at / SIZE) + WAYS[way]![1];
    if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) return;
    const next = y * SIZE + x;
    if (left === 1) {
      if (board[next]?.color !== piece.color) found.add(next);
      return;
    }
    if (board[next]) return;
    walk(next, left - 1, way, turned);
    if (!turned) for (const side of [1, 3]) walk(next, left - 1, (way + side) % 4, true);
  };
  for (let way = 0; way < 4; way++) walk(from, far, way, false);
  return [...found].sort((a, b) => a - b);
}

export function moves(state: Position, color: DuelColor): Record<number, number[]> {
  const legal: Record<number, number[]> = {};
  state.board.forEach((piece, from) => {
    if (piece?.color !== color) return;
    const to = reach(state, from);
    if (to.length > 0) legal[from] = to;
  });
  return legal;
}

function endangered(state: Position, color: DuelColor): boolean {
  const at = state.board.findIndex((p) => p?.lantern && p.color === color);
  return Object.values(moves(state, other(color))).some((to) => to.includes(at));
}

const goalRow = (color: DuelColor): number => (color === 'white' ? 0 : SIZE - 1);

export const lantern = duel<Board, Extract<LanternMove, { type: 'move' }>, Pick<LanternView, 'board' | 'steps' | 'legal' | 'last' | 'danger'>>({
  board: (random) => ({
    board: Array.from({ length: CELLS }, (_, i) => {
      const row = Math.floor(i / SIZE);
      if (row !== 0 && row !== SIZE - 1) return null;
      return { color: row === 0 ? 'black' : 'white', lantern: i % SIZE === (SIZE - 1) / 2 };
    }),
    steps: shuffled(random),
    quiet: 0,
    seen: [],
    last: null,
  }),
  parse(input) {
    const [from, to] = [cell(input.from, CELLS), cell(input.to, CELLS)];
    return input.type !== 'move' || from === null || to === null ? null : { type: 'move', from, to };
  },
  play(state: State, { from, to }, me) {
    const piece = state.board[from];
    if (piece?.color !== me || !reach(state, from).includes(to)) return false;
    const beaten = state.board[to];
    state.board[to] = piece;
    state.board[from] = null;
    state.steps[from] = (state.steps[from]! % 3) + 1;
    state.last = { from, to };
    state.quiet = beaten ? 0 : state.quiet + 1;
    if (beaten) state.seen = [];
    if (beaten?.lantern) return { winner: state[me], reason: 'snuffed' };
    if (piece.lantern && Math.floor(to / SIZE) === goalRow(me)) return { winner: state[me], reason: 'arrived' };
    if (Object.keys(moves(state, other(me))).length === 0) return { winner: state[me], reason: 'stalemate' };
    state.seen.push(me + state.steps.join('') + state.board.map((p) => (p ? p.color[0]! + (p.lantern ? '!' : '') : '-')).join(''));
    if (thrice(state.seen)) return { winner: null, reason: 'repetition' };
    if (state.quiet >= QUIET_LIMIT) return { winner: null, reason: 'quiet' };
    return 'next';
  },
  view: (state, mine) => ({
    board: state.board,
    steps: state.steps,
    legal: mine ? moves(state, state.turn) : {},
    last: state.last,
    danger: !state.result && endangered(state, state.turn),
  }),
});
