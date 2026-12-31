import type { DuelColor, XiangqiRole, XiangqiView } from '../views.ts';
import { cell, duel, other, type DuelState } from './duel.ts';

type Board = XiangqiView['board'];
interface Extra {
  board: Board;
  last: XiangqiView['last'];
  /** Halbzüge ohne Schlagen. */
  quiet: number;
  /** Stellungen und ob der Zug dorthin Schach gab. */
  seen: { position: string; check: boolean }[];
}
const QUIET_LIMIT = 120;
const [COLS, ROWS] = [9, 10];
const START = 'rheakaehr/9/1c5c1/s1s1s1s1s/9/9/S1S1S1S1S/1C5C1/9/RHEAKAEHR';

export function readBoard(text: string): Board {
  return text.split('/').flatMap((row) =>
    [...row].flatMap((c): Board =>
      /\d/.test(c)
        ? Array<null>(Number(c)).fill(null)
        : [{ color: c === c.toUpperCase() ? 'white' : 'black', role: c.toLowerCase() as XiangqiRole }],
    ),
  );
}

const STRAIGHT = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
const SLANTED = [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const;

/** Züge ohne Rücksicht auf den eigenen General. */
function reach(board: Board, from: number): number[] {
  const piece = board[from];
  if (!piece) return [];
  const { color, role } = piece;
  const [x, y] = [from % COLS, Math.floor(from / COLS)];
  const found: number[] = [];
  const at = (cx: number, cy: number): number | null => (cx >= 0 && cx < COLS && cy >= 0 && cy < ROWS ? cy * COLS + cx : null);
  const add = (to: number | null) => {
    if (to !== null && board[to]?.color !== color) found.push(to);
  };
  const palace = (cx: number, cy: number) => cx >= 3 && cx <= 5 && (color === 'white' ? cy >= 7 : cy <= 2);
  const home = (cy: number) => (color === 'white' ? cy >= 5 : cy <= 4);

  if (role === 'k') {
    for (const [dx, dy] of STRAIGHT) if (palace(x + dx, y + dy)) add(at(x + dx, y + dy));
    // Die Generäle dürfen sich nicht ansehen: Über eine freie Linie schlägt einer den anderen.
    const ahead = color === 'white' ? -1 : 1;
    for (let cy = y + ahead; cy >= 0 && cy < ROWS; cy += ahead) {
      const seen = board[cy * COLS + x];
      if (!seen) continue;
      if (seen.role === 'k') add(cy * COLS + x);
      break;
    }
  } else if (role === 'a') {
    for (const [dx, dy] of SLANTED) if (palace(x + dx, y + dy)) add(at(x + dx, y + dy));
  } else if (role === 'e') {
    for (const [dx, dy] of SLANTED) {
      const eye = at(x + dx, y + dy);
      if (eye !== null && !board[eye] && home(y + 2 * dy)) add(at(x + 2 * dx, y + 2 * dy));
    }
  } else if (role === 'h') {
    for (const [dx, dy] of STRAIGHT) {
      const leg = at(x + dx, y + dy);
      if (leg === null || board[leg]) continue;
      for (const side of [1, -1]) add(at(x + 2 * dx + (dx ? 0 : side), y + 2 * dy + (dy ? 0 : side)));
    }
  } else if (role === 's') {
    const ahead = color === 'white' ? -1 : 1;
    add(at(x, y + ahead));
    if (!home(y)) for (const dx of [1, -1]) add(at(x + dx, y));
  } else {
    for (const [dx, dy] of STRAIGHT) {
      let screen = false;
      for (let n = 1; ; n++) {
        const to = at(x + n * dx, y + n * dy);
        if (to === null) break;
        if (!board[to]) {
          if (!screen) found.push(to);
        } else if (role === 'r' || screen) {
          add(to);
          break;
        } else screen = true;
      }
    }
  }
  return found;
}

export function inCheck(board: Board, color: DuelColor): boolean {
  const king = board.findIndex((p) => p?.role === 'k' && p.color === color);
  return board.some((p, from) => p && p.color !== color && reach(board, from).includes(king));
}

function after(board: Board, from: number, to: number): Board {
  const next = [...board];
  next[to] = next[from]!;
  next[from] = null;
  return next;
}

export function legalMoves(board: Board, color: DuelColor): Record<number, number[]> {
  const legal: Record<number, number[]> = {};
  board.forEach((p, from) => {
    if (p?.color !== color) return;
    const to = reach(board, from).filter((target) => !inCheck(after(board, from, target), color));
    if (to.length > 0) legal[from] = to;
  });
  return legal;
}

const text = (board: Board): string =>
  board.map((p) => (!p ? '.' : p.color === 'white' ? p.role.toUpperCase() : p.role)).join('');

/** Dreimal dieselbe Stellung: Wer dabei ununterbrochen Schach gab, verliert, sonst ist es remis. */
function repeated(state: DuelState<Extra>, me: DuelColor): NonNullable<DuelState<Extra>['result']> | null {
  const now = state.seen.at(-1)!.position;
  const at = state.seen.flatMap((s, i) => (s.position === now ? [i] : []));
  if (at.length < 3) return null;
  const cycle = state.seen.slice(at[0]! + 1);
  const always = (offset: number) => cycle.filter((_, i) => (cycle.length - 1 - i) % 2 === offset).every((s) => s.check);
  const [mine, theirs] = [always(0), always(1)];
  if (mine === theirs) return { winner: null, reason: 'repetition' };
  return { winner: state[mine ? other(me) : me], reason: 'perpetual' };
}

export const xiangqi = duel<Extra, { type: 'move'; from: number; to: number }, Pick<XiangqiView, 'board' | 'legal' | 'last' | 'check'>>({
  board() {
    const board = readBoard(START);
    return { board, last: null, quiet: 0, seen: [{ position: `white${text(board)}`, check: false }] };
  },
  parse(input) {
    const [from, to] = [cell(input.from, 90), cell(input.to, 90)];
    return input.type === 'move' && from !== null && to !== null ? { type: 'move', from, to } : null;
  },
  play(state, { from, to }, me) {
    if (!legalMoves(state.board, me)[from]?.includes(to)) return false;
    const foe = other(me);
    const taken = state.board[to];
    state.board = after(state.board, from, to);
    state.last = { from, to };
    state.quiet = taken ? 0 : state.quiet + 1;
    if (taken) state.seen = [];
    const check = inCheck(state.board, foe);
    state.seen.push({ position: foe + text(state.board), check });
    if (Object.keys(legalMoves(state.board, foe)).length === 0) return { winner: state[me], reason: check ? 'checkmate' : 'stalemate' };
    if (!state.board.some((p) => p && 'hrcs'.includes(p.role))) return { winner: null, reason: 'material' };
    const loop = repeated(state, me);
    if (loop) return loop;
    return state.quiet >= QUIET_LIMIT ? { winner: null, reason: 'quiet' } : 'next';
  },
  view: ({ board, last, turn }, mine) => ({
    board,
    last,
    legal: mine ? legalMoves(board, turn) : {},
    check: inCheck(board, turn),
  }),
});
