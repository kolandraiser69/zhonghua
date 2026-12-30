import type { BackgammonMove, BackgammonView, BoardResult } from '../views.ts';
import { bothHere, copy, isRecord, leaveCheck, parsePair, type Ctx, type GameModule } from './module.ts';

type Color = 'white' | 'black';
export type Men = Record<Color, number[]>;
interface Position {
  men: Men;
  left: number[];
}
interface Options {
  white: string;
  black: string;
}
export interface BackgammonState extends Options {
  game: number;
  step: number;
  men: Men;
  turn: Color;
  phase: 'roll' | 'move' | 'done';
  dice: number[];
  left: number[];
  /** Stellungen dieses Zugs, zum Zurücknehmen. */
  history: Position[];
  last: { from: number; to: number; by: Color }[];
  result: BoardResult | null;
}

const BAR = 25;
const MEN = 15;
const other = (color: Color): Color => (color === 'white' ? 'black' : 'white');
const colorOf = (state: Options, id: string): Color | null =>
  id === state.white ? 'white' : id === state.black ? 'black' : null;

function startMen(): number[] {
  const men = Array<number>(26).fill(0);
  men[24] = 2;
  men[13] = 5;
  men[8] = 3;
  men[6] = 5;
  return men;
}

/** Zielpunkt eines einzelnen Zugs oder null, wenn er nicht geht. */
function target(mine: number[], theirs: number[], from: number, die: number): number | null {
  if (!mine[from] || (mine[BAR]! > 0 && from !== BAR)) return null;
  const to = from - die;
  if (to > 0) return theirs[25 - to]! >= 2 ? null : to;
  // Auswürfeln erst, wenn alle Steine im eigenen Heimfeld sind.
  if (mine.some((n, point) => n > 0 && point > 6)) return null;
  // Mit einem zu hohen Wurf nur vom hintersten besetzten Punkt.
  if (to < 0 && mine.some((n, point) => n > 0 && point > from)) return null;
  return 0;
}

function apply(position: Position, color: Color, from: number, die: number): Position {
  const next = copy(position);
  const mine = next.men[color];
  const theirs = next.men[other(color)];
  const to = target(mine, theirs, from, die)!;
  mine[from]!--;
  mine[to]!++;
  if (to > 0 && theirs[25 - to] === 1) {
    theirs[25 - to] = 0;
    theirs[BAR]!++;
  }
  next.left.splice(next.left.indexOf(die), 1);
  return next;
}

function singleMoves({ men, left }: Position, color: Color) {
  const moves: { from: number; to: number; die: number }[] = [];
  for (const die of new Set(left)) {
    for (let from = BAR; from > 0; from--) {
      const to = target(men[color], men[other(color)], from, die);
      if (to !== null) moves.push({ from, to, die });
    }
  }
  return moves;
}

/** Wie viele Würfel sich höchstens noch spielen lassen. */
function most(position: Position, color: Color): number {
  let best = 0;
  for (const { from, die } of singleMoves(position, color)) {
    best = Math.max(best, 1 + most(apply(position, color, from, die), color));
    if (best === position.left.length) break;
  }
  return best;
}

/** Erlaubt ist nur, was möglichst viele Würfel nutzt. Geht nur einer, dann der höhere. */
export function legalMoves({ men, left }: Position, color: Color) {
  const position = { men, left };
  const moves = singleMoves(position, color);
  const max = most(position, color);
  const good = moves.filter(({ from, die }) => 1 + most(apply(position, color, from, die), color) === max);
  if (max === 1 && position.left.length === 2) {
    const high = Math.max(...position.left);
    if (good.some((m) => m.die === high)) return good.filter((m) => m.die === high);
  }
  return good;
}

const roll = (ctx: Ctx): number => ctx.random(6) + 1;
const expand = (a: number, b: number): number[] => (a === b ? [a, a, a, a] : [a, b]);

function begin({ white, black }: Options, game: number, ctx: Ctx): BackgammonState {
  // Jede Person würfelt einmal. Wer höher liegt, beginnt mit beiden Würfeln.
  let a = roll(ctx);
  let b = roll(ctx);
  while (a === b) {
    a = roll(ctx);
    b = roll(ctx);
  }
  return {
    white,
    black,
    game,
    step: 0,
    men: { white: startMen(), black: startMen() },
    turn: a > b ? 'white' : 'black',
    phase: 'move',
    dice: [a, b],
    left: [a, b],
    history: [],
    last: [],
    result: null,
  };
}

function winReason(loser: number[]): BoardResult['reason'] {
  if (loser[0]! > 0) return 'borneOff';
  return loser.some((n, point) => n > 0 && point >= 19) ? 'backgammon' : 'gammon';
}

export const backgammon: GameModule<BackgammonState, BackgammonMove, Options, BackgammonView> = {
  parseOptions(input) {
    const pair = parsePair(input, 'white', 'black');
    return pair && { white: pair[0], black: pair[1] };
  },

  start: (options, ctx) => (bothHere(options.white, options.black, ctx) ? { state: begin(options, 1, ctx) } : null),

  parseMove(input) {
    if (!isRecord(input)) return null;
    if (input.type === 'move') {
      const { from, die } = input;
      const valid = Number.isInteger(from) && Number.isInteger(die);
      return valid ? { type: 'move', from: from as number, die: die as number } : null;
    }
    const type = (['roll', 'undo', 'done', 'resign', 'rematch'] as const).find((t) => t === input.type);
    return type ? { type } : null;
  },

  move(old, id, move, ctx) {
    const color = colorOf(old, id);
    if (!color) return null;
    if (move.type === 'rematch') {
      if (!old.result || !bothHere(old.white, old.black, ctx)) return null;
      return { state: begin({ white: old.black, black: old.white }, old.game + 1, ctx) };
    }
    if (old.result) return null;
    const state = copy(old);
    state.step++;
    if (move.type === 'resign') {
      state.result = { winner: color === 'white' ? state.black : state.white, reason: 'resign' };
      state.phase = 'done';
      return { state };
    }
    if (color !== state.turn) return null;

    if (move.type === 'roll') {
      if (state.phase !== 'roll') return null;
      state.dice = expand(roll(ctx), roll(ctx));
      state.left = [...state.dice];
      state.phase = 'move';
      state.last = [];
      return { state };
    }
    if (state.phase !== 'move') return null;
    if (move.type === 'undo') {
      const previous = state.history.pop();
      if (!previous) return null;
      state.last.pop();
      return { state: { ...state, ...previous } };
    }
    const legal = legalMoves(state, color);
    if (move.type !== 'move') {
      if (legal.length > 0) return null;
      return { state: { ...state, turn: other(color), phase: 'roll', left: [], history: [] } };
    }
    const chosen = legal.find((m) => m.from === move.from && m.die === move.die);
    if (!chosen) return null;
    state.history.push({ men: old.men, left: old.left });
    Object.assign(state, apply({ men: state.men, left: state.left }, color, move.from, move.die));
    state.last.push({ from: chosen.from, to: chosen.to, by: color });
    if (state.men[color][0] === MEN) {
      state.result = { winner: id, reason: winReason(state.men[other(color)]) };
      state.phase = 'done';
    }
    return { state };
  },

  sync(state, ctx) {
    const next = leaveCheck(state, [state.white, state.black], ctx);
    return { state: next === state ? state : { ...next, phase: 'done' } };
  },

  key: (state) => `${state.game}:${state.step}`,
  wakeAt: () => null,
  wake: (state) => ({ state }),

  view(state, viewer) {
    const mine = state.phase === 'move' && state[state.turn] === viewer;
    const legal = mine ? legalMoves(state, state.turn) : [];
    return {
      white: state.white,
      black: state.black,
      men: state.men,
      turn: state.result ? null : state[state.turn],
      phase: state.phase,
      dice: state.dice,
      left: state.left,
      legal,
      mayUndo: mine && state.history.length > 0,
      mayFinish: mine && legal.length === 0,
      last: state.last.map(({ from, to, by }) => ({ from, to, by: state[by] })),
      result: state.result,
    };
  },
};
