import { millNear, MILLS } from '../boards.ts';
import type { DuelColor, MillMove, MillView } from '../views.ts';
import { cell, duel, other, thrice, type DuelState } from './duel.ts';

interface Board {
  cells: (DuelColor | null)[];
  hand: Record<DuelColor, number>;
  /** Eine Mühle ist zu, jetzt wird ein Stein weggenommen. */
  taking: boolean;
  /** Züge ohne neue Mühle, wenn alle Steine gesetzt sind. */
  quiet: number;
  seen: string[];
  last: MillView['last'];
}
type State = DuelState<Board>;
type Play = Exclude<MillMove, { type: 'resign' | 'offerDraw' | 'acceptDraw' | 'rematch' }>;

const QUIET_LIMIT = 60;
const count = ({ cells }: Board, color: DuelColor): number => cells.filter((c) => c === color).length;
const inMill = ({ cells }: Board, at: number): boolean =>
  MILLS.some((line) => line.includes(at) && line.every((i) => cells[i] === cells[at]));

/** Steine in einer Mühle sind geschützt, solange es andere gibt. */
export function takeable(state: Board, victim: DuelColor): number[] {
  const all = state.cells.flatMap((c, i) => (c === victim ? [i] : []));
  const free = all.filter((i) => !inMill(state, i));
  return free.length > 0 ? free : all;
}

/** Mit nur noch drei Steinen darf man springen. */
export function slides(state: Board, color: DuelColor): Record<number, number[]> {
  const jumps = count(state, color) === 3;
  const empty = state.cells.flatMap((c, i) => (c ? [] : [i]));
  const legal: Record<number, number[]> = {};
  state.cells.forEach((c, from) => {
    if (c !== color) return;
    const near = millNear(from);
    const to = jumps ? empty : empty.filter((i) => near.includes(i));
    if (to.length > 0) legal[from] = to;
  });
  return legal;
}

/** Ende des Zugs: Kann die andere Person noch weiterspielen? */
function finish(state: State, me: DuelColor): 'next' | NonNullable<State['result']> {
  const foe = other(me);
  if (state.hand[foe] + count(state, foe) < 3) return { winner: state[me], reason: 'few' };
  if (state.hand[foe] === 0 && Object.keys(slides(state, foe)).length === 0) return { winner: state[me], reason: 'stalemate' };
  if (state.hand.white + state.hand.black === 0) {
    state.seen.push(foe + state.cells.map((c) => c?.[0] ?? '-').join(''));
    if (thrice(state.seen)) return { winner: null, reason: 'repetition' };
    if (state.quiet >= QUIET_LIMIT) return { winner: null, reason: 'quiet' };
  }
  return 'next';
}

export const mill = duel<Board, Play, Pick<MillView, 'cells' | 'hand' | 'phase' | 'spots' | 'legal' | 'last'>>({
  board: () => ({
    cells: Array<null>(24).fill(null),
    hand: { white: 9, black: 9 },
    taking: false,
    quiet: 0,
    seen: [],
    last: null,
  }),
  parse(input) {
    if (input.type === 'move') {
      const [from, to] = [cell(input.from, 24), cell(input.to, 24)];
      return from === null || to === null ? null : { type: 'move', from, to };
    }
    const at = cell(input.at, 24);
    return at !== null && (input.type === 'place' || input.type === 'take') ? { type: input.type, at } : null;
  },
  play(state, move, me) {
    if (state.taking !== (move.type === 'take')) return false;
    if (move.type === 'take') {
      if (!takeable(state, other(me)).includes(move.at)) return false;
      state.cells[move.at] = null;
      state.taking = false;
      state.quiet = 0;
      state.seen = [];
      return finish(state, me);
    }
    const to = move.type === 'place' ? move.at : move.to;
    if (move.type === 'place') {
      if (state.hand[me] === 0 || state.cells[to]) return false;
      state.hand[me]--;
    } else {
      if (state.hand[me] > 0 || !slides(state, me)[move.from]?.includes(to)) return false;
      state.cells[move.from] = null;
      state.quiet++;
    }
    state.cells[to] = me;
    state.last = { from: move.type === 'move' ? move.from : null, to };
    if (inMill(state, to) && count(state, other(me)) > 0) {
      state.taking = true;
      return true;
    }
    return finish(state, me);
  },
  view(state, mine) {
    const { cells, hand, taking, last, turn } = state;
    const phase = taking ? 'take' : hand[turn] > 0 ? 'place' : 'move';
    return {
      cells,
      hand,
      phase,
      spots: !mine || phase === 'move' ? [] : taking ? takeable(state, other(turn)) : cells.flatMap((c, i) => (c ? [] : [i])),
      legal: mine && phase === 'move' ? slides(state, turn) : {},
      last,
    };
  },
});
