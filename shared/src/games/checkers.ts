import type { CheckersMove, CheckersView, DraughtsMan } from '../views.ts';
import { bothHere, copy, isRecord, leaveCheck, parsePair, type GameModule } from './module.ts';

type Color = 'white' | 'black';
interface Options {
  white: string;
  black: string;
}
export interface CheckersState extends Options {
  game: number;
  step: number;
  /** 64 Felder ab oben links. Weiß steht unten. Großbuchstaben sind Damen. */
  board: (DraughtsMan | null)[];
  turn: Color;
  /** Dieser Stein muss weiterschlagen. */
  chain: number | null;
  /** Züge in Folge, in denen nur Damen gezogen haben und nichts geschlagen wurde. */
  quiet: number;
  last: { from: number; to: number } | null;
  drawOffer: string | null;
  result: CheckersView['result'];
}

const QUIET_LIMIT = 30;
const other = (color: Color): Color => (color === 'white' ? 'black' : 'white');
const colorOf = (man: DraughtsMan): Color => (man.toLowerCase() === 'w' ? 'white' : 'black');

function startBoard(): CheckersState['board'] {
  return Array.from({ length: 64 }, (_, i) => {
    const row = Math.floor(i / 8);
    if ((row + i) % 2 === 0) return null;
    return row < 3 ? 'b' : row > 4 ? 'w' : null;
  });
}

interface Jump {
  from: number;
  to: number;
  over: number | null;
}

function movesFrom(board: CheckersState['board'], from: number): Jump[] {
  const man = board[from];
  if (!man) return [];
  const color = colorOf(man);
  const king = man === 'W' || man === 'B';
  const ahead = color === 'white' ? -1 : 1;
  const found: Jump[] = [];
  for (const dy of king ? [-1, 1] : [ahead]) {
    for (const dx of [-1, 1]) {
      const at = (n: number): number | null => {
        const x = (from % 8) + dx * n;
        const y = Math.floor(from / 8) + dy * n;
        return x >= 0 && x < 8 && y >= 0 && y < 8 ? y * 8 + x : null;
      };
      for (let n = 1; n <= (king ? 7 : 1); n++) {
        const to = at(n);
        if (to === null) break;
        const there = board[to];
        if (!there) {
          found.push({ from, to, over: null });
          continue;
        }
        const behind = at(n + 1);
        if (colorOf(there) !== color && behind !== null && !board[behind]) found.push({ from, to: behind, over: to });
        break;
      }
    }
  }
  return found;
}

/** Kann jemand schlagen, sind nur Schläge erlaubt. */
export function legalMoves(board: CheckersState['board'], color: Color, chain: number | null = null): Jump[] {
  const own = chain !== null ? [chain] : board.flatMap((man, i) => (man && colorOf(man) === color ? [i] : []));
  const all = own.flatMap((from) => movesFrom(board, from));
  const jumps = all.filter((m) => m.over !== null);
  return jumps.length > 0 || chain !== null ? jumps : all;
}

const begin = ({ white, black }: Options, game: number): CheckersState => ({
  white,
  black,
  game,
  step: 0,
  board: startBoard(),
  turn: 'white',
  chain: null,
  quiet: 0,
  last: null,
  drawOffer: null,
  result: null,
});

export const checkers: GameModule<CheckersState, CheckersMove, Options, CheckersView> = {
  parseOptions(input) {
    const pair = parsePair(input, 'white', 'black');
    return pair && { white: pair[0], black: pair[1] };
  },
  start: (options, ctx) => (bothHere(options.white, options.black, ctx) ? { state: begin(options, 1) } : null),

  parseMove(input) {
    if (!isRecord(input)) return null;
    if (input.type === 'move') {
      const { from, to } = input;
      return Number.isInteger(from) && Number.isInteger(to) ? { type: 'move', from: from as number, to: to as number } : null;
    }
    const type = (['resign', 'offerDraw', 'acceptDraw', 'rematch'] as const).find((t) => t === input.type);
    return type ? { type } : null;
  },

  move(old, id, move, ctx) {
    const color = id === old.white ? 'white' : id === old.black ? 'black' : null;
    if (!color) return null;
    if (move.type === 'rematch') {
      if (!old.result || !bothHere(old.white, old.black, ctx)) return null;
      return { state: begin({ white: old.black, black: old.white }, old.game + 1) };
    }
    if (old.result) return null;
    const state = copy(old);
    state.step++;
    if (move.type === 'resign') {
      state.result = { winner: state[other(color)], reason: 'resign' };
      return { state };
    }
    if (move.type === 'offerDraw') {
      if (state.drawOffer) return null;
      state.drawOffer = id;
      return { state };
    }
    if (move.type === 'acceptDraw') {
      if (!state.drawOffer || state.drawOffer === id) return null;
      state.result = { winner: null, reason: 'agreed' };
      return { state };
    }
    if (move.type !== 'move' || color !== state.turn) return null;
    const { board } = state;
    const chosen = legalMoves(board, color, state.chain).find((m) => m.from === move.from && m.to === move.to);
    if (!chosen) return null;
    // Wer zieht, statt zu antworten, lehnt das Angebot ab.
    if (state.drawOffer !== id) state.drawOffer = null;
    let man = board[move.from]!;
    board[move.from] = null;
    if (chosen.over !== null) board[chosen.over] = null;
    const crowned = (man === 'w' && move.to < 8) || (man === 'b' && move.to >= 56);
    state.quiet = chosen.over === null && (man === 'W' || man === 'B') ? state.quiet + 1 : 0;
    if (crowned) man = man === 'w' ? 'W' : 'B';
    board[move.to] = man;
    state.last = { from: move.from, to: move.to };
    // Eine frische Dame schlägt erst im nächsten Zug weiter.
    if (chosen.over !== null && !crowned && legalMoves(board, color, move.to).length > 0) {
      state.chain = move.to;
      return { state };
    }
    state.chain = null;
    state.turn = other(color);
    if (!board.some((m) => m && colorOf(m) === state.turn)) state.result = { winner: id, reason: 'captured' };
    else if (legalMoves(board, state.turn).length === 0) state.result = { winner: id, reason: 'stalemate' };
    else if (state.quiet >= QUIET_LIMIT) state.result = { winner: null, reason: 'quiet' };
    return { state };
  },

  sync: (state, ctx) => ({ state: leaveCheck(state, [state.white, state.black], ctx) }),
  key: (state) => `${state.game}:${state.step}`,
  wakeAt: () => null,
  wake: (state) => ({ state }),

  view(state, viewer) {
    const mine = !state.result && state[state.turn] === viewer;
    const legal: Record<number, number[]> = {};
    if (mine) for (const { from, to } of legalMoves(state.board, state.turn, state.chain)) (legal[from] ??= []).push(to);
    return {
      white: state.white,
      black: state.black,
      board: state.board,
      turn: state.result ? null : state[state.turn],
      legal,
      chain: state.chain,
      mustJump: mine && legalMoves(state.board, state.turn, state.chain).some((m) => m.over !== null),
      last: state.last,
      drawOffer: state.drawOffer,
      result: state.result,
    };
  },
};
