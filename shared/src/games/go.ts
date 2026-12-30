import GoBoard from '@sabaki/go-board';
import type { BoardResult, GoMove, GoView } from '../views.ts';
import { bothHere, isRecord, leaveCheck, parsePair, type GameModule } from './module.ts';

export const GO_SIZES = [9, 13, 19];
/** Halbe Punkte verhindern ein Unentschieden, 0 und 7 lassen es zu. */
export const GO_KOMI = [0, 0.5, 5.5, 6.5, 7, 7.5];

type Sign = 0 | 1 | -1;
type Point = { x: number; y: number };

export interface GoOptions {
  black: string;
  white: string;
  size: number;
  komi: number;
}
export interface GoState extends GoOptions {
  game: number;
  /** Zählt jede Änderung, damit alte Zugwünsche auffallen. */
  revision: number;
  board: Sign[][];
  /** Alle bisherigen Stellungen, für Ko und Superko. */
  seen: string[];
  sign: 1 | -1;
  passes: number;
  captures: { black: number; white: number };
  last: Point | null;
  phase: 'play' | 'count' | 'done';
  dead: Point[];
  agreed: string[];
  result: BoardResult | null;
}

const encode = (board: Sign[][]): string => board.map((row) => row.map((s) => '.XO'.at(s)).join('')).join('/');
const has = (list: Point[], p: Point): boolean => list.some((q) => q.x === p.x && q.y === p.y);
const idOf = (state: GoState): string => (state.sign === 1 ? state.black : state.white);

function begin(options: GoOptions, game: number): GoState {
  const board = GoBoard.fromDimensions(options.size).signMap;
  return {
    ...options,
    game,
    revision: 0,
    board,
    seen: [encode(board)],
    sign: 1,
    passes: 0,
    captures: { black: 0, white: 0 },
    last: null,
    phase: 'play',
    dead: [],
    agreed: [],
    result: null,
  };
}

/** Flächenzählung: lebende Steine plus leere Felder, die nur an eine Farbe grenzen. */
export function countArea(board: Sign[][], dead: Point[], komi: number) {
  const alive = board.map((row, y) => row.map((s, x): Sign => (has(dead, { x, y }) ? 0 : s)));
  const go = new GoBoard(alive);
  const area = alive.map((row) => [...row]);
  const visited = new Set<string>();
  alive.forEach((row, y) =>
    row.forEach((sign, x) => {
      if (sign !== 0 || visited.has(`${x},${y}`)) return;
      const region = go.getChain([x, y]);
      const borders = new Set<number>();
      for (const [rx, ry] of region) {
        visited.add(`${rx},${ry}`);
        for (const [nx, ny] of go.getNeighbors([rx, ry])) if (alive[ny]![nx] !== 0) borders.add(alive[ny]![nx]!);
      }
      const owner = borders.size === 1 ? ([...borders][0] as Sign) : 0;
      for (const [rx, ry] of region) area[ry]![rx] = owner;
    }),
  );
  const count = (sign: Sign) => area.flat().filter((s) => s === sign).length;
  return { area, black: count(1), white: count(-1) + komi };
}

export const go: GameModule<GoState, GoMove, GoOptions, GoView> = {
  parseOptions(input) {
    const pair = parsePair(input, 'black', 'white');
    if (!pair || !isRecord(input)) return null;
    const size = GO_SIZES.find((n) => n === input.size);
    const komi = GO_KOMI.find((n) => n === input.komi);
    return size === undefined || komi === undefined ? null : { black: pair[0], white: pair[1], size, komi };
  },

  start: (options, ctx) => (bothHere(options.black, options.white, ctx) ? { state: begin(options, 1) } : null),

  parseMove(input) {
    if (!isRecord(input)) return null;
    if (input.type === 'place' || input.type === 'dead') {
      const { x, y } = input;
      const valid = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) < 19;
      return valid(x) && valid(y) ? { type: input.type, x, y } : null;
    }
    const type = (['pass', 'resign', 'agree', 'resume', 'rematch'] as const).find((t) => t === input.type);
    return type ? { type } : null;
  },

  move(old, id, move, ctx) {
    if (id !== old.black && id !== old.white) return null;
    if (move.type === 'rematch') {
      if (!old.result || !bothHere(old.black, old.white, ctx)) return null;
      const { black, white, size, komi } = old;
      return { state: begin({ black: white, white: black, size, komi }, old.game + 1) };
    }
    if (old.result) return null;
    const state: GoState = { ...old, revision: old.revision + 1 };

    if (move.type === 'resign') {
      state.result = { winner: id === state.black ? state.white : state.black, reason: 'resign' };
      state.phase = 'done';
      return { state };
    }

    if (state.phase === 'play') {
      if (idOf(state) !== id) return null;
      if (move.type === 'pass') {
        state.passes++;
        state.last = null;
        state.sign = state.sign === 1 ? -1 : 1;
        if (state.passes === 2) state.phase = 'count';
        return { state };
      }
      if (move.type !== 'place' || move.x >= state.size || move.y >= state.size) return null;
      const before = new GoBoard(state.board);
      let after: GoBoard;
      try {
        after = before.makeMove(state.sign, [move.x, move.y], { preventSuicide: true, preventOverwrite: true });
      } catch {
        return null;
      }
      const position = encode(after.signMap);
      // Keine frühere Stellung darf wiederkehren. Das deckt das einfache Ko mit ab.
      if (state.seen.includes(position)) return null;
      const taken = after.getCaptures(state.sign);
      const side = state.sign === 1 ? 'black' : 'white';
      state.captures = { ...state.captures, [side]: state.captures[side] + taken };
      state.board = after.signMap;
      state.seen = [...state.seen, position];
      state.last = { x: move.x, y: move.y };
      state.passes = 0;
      state.sign = state.sign === 1 ? -1 : 1;
      return { state };
    }

    if (move.type === 'resume') {
      return { state: { ...state, phase: 'play', passes: 0, dead: [], agreed: [] } };
    }
    if (move.type === 'dead') {
      if (!state.board[move.y]?.[move.x]) return null;
      // Verbundene Gruppen gehören zusammen, auch über leere Felder hinweg.
      const group = new GoBoard(state.board)
        .getRelatedChains([move.x, move.y])
        .map(([x, y]) => ({ x, y }));
      state.dead = has(state.dead, move)
        ? state.dead.filter((p) => !has(group, p))
        : [...state.dead, ...group.filter((p) => !has(state.dead, p))];
      state.agreed = [];
      return { state };
    }
    if (move.type === 'agree') {
      if (state.agreed.includes(id)) return null;
      state.agreed = [...state.agreed, id];
      if (state.agreed.length === 2) {
        const { black, white } = countArea(state.board, state.dead, state.komi);
        const winner = black === white ? null : black > white ? state.black : state.white;
        state.phase = 'done';
        state.result = { winner, reason: 'score' };
      }
      return { state };
    }
    return null;
  },

  sync(state, ctx) {
    const next = leaveCheck(state, [state.black, state.white], ctx);
    return { state: next === state ? state : { ...next, phase: 'done' } };
  },

  key: (state) => `${state.game}:${state.revision}`,
  wakeAt: () => null,
  wake: (state) => ({ state }),

  view(state) {
    const counted = state.phase === 'count' || state.result?.reason === 'score';
    const score = counted ? countArea(state.board, state.dead, state.komi) : null;
    return {
      black: state.black,
      white: state.white,
      size: state.size,
      komi: state.komi,
      board: state.board,
      last: state.last,
      passed: state.passes > 0,
      captures: state.captures,
      phase: state.phase,
      turn: state.phase === 'play' ? idOf(state) : null,
      dead: state.dead,
      agreed: state.agreed,
      score: score && { black: score.black, white: score.white },
      area: score && score.area,
      result: state.result,
    };
  },
};
