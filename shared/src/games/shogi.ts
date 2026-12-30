import { promotionZone, pieceCanPromote, pieceForcePromote } from 'shogiops/position/util';
import { initialSfen, makeSfen, parseSfen } from 'shogiops/sfen';
import type { Color, MoveOrDrop, Role, Square } from 'shogiops/types';
import { makeSquareName, opposite, parseCoordinates, parseSquareName } from 'shogiops/util';
import type { BoardResult, ShogiMove, ShogiRole, ShogiView } from '../views.ts';
import { bothHere, copy, isRecord, leaveCheck, parsePair, type GameModule } from './module.ts';

const RULES = 'standard';
const HAND: ShogiRole[] = ['rook', 'bishop', 'gold', 'silver', 'knight', 'lance', 'pawn'];

export interface ShogiOptions {
  sente: string;
  gote: string;
}
export interface ShogiState extends ShogiOptions {
  game: number;
  sfen: string;
  /** Jede Stellung und ob die Seite am Zug dort im Schach steht. */
  history: { position: string; check: boolean }[];
  last: { from: string | null; to: string } | null;
  drawOffer: string | null;
  result: BoardResult | null;
}

const load = (sfen: string) => parseSfen(RULES, sfen).unwrap();
type Position = ReturnType<typeof load>;
/** Stellung ohne Zugzähler: Brett, Zugrecht, Steine auf der Hand. */
const position = (sfen: string): string => sfen.split(' ').slice(0, 3).join(' ');
const idOf = (state: ShogiState, color: Color): string => state[color];
const other = (state: ShogiState, id: string): string => (id === state.sente ? state.gote : state.sente);

function begin(options: ShogiOptions, game: number): ShogiState {
  const sfen = initialSfen(RULES);
  return {
    ...options,
    game,
    sfen,
    history: [{ position: position(sfen), check: false }],
    last: null,
    drawOffer: null,
    result: null,
  };
}

/**
 * Viermal dieselbe Stellung ist unentschieden. Hat eine Seite dabei nur Schach geboten, verliert sie.
 */
export function repetition(history: ShogiState['history'], turn: Color): Color | 'draw' | null {
  const now = history.at(-1)!.position;
  const same = history.flatMap((h, i) => (h.position === now ? [i] : []));
  if (same.length < 4) return null;
  const cycle = history.slice(same.at(-4)! + 1);
  // Von hinten gezählt steht in jeder geraden Stellung `turn` am Zug, dort hat der Gegner zuletzt gezogen.
  const attacked = (offset: number) => cycle.filter((_, i) => (cycle.length - 1 - i) % 2 === offset);
  if (attacked(0).every((h) => h.check)) return opposite(turn);
  if (attacked(1).every((h) => h.check)) return turn;
  return 'draw';
}

/** Sieg durch Königseinzug nach der 27-Punkte-Regel. */
export function mayDeclare(pos: Position): boolean {
  const color = pos.turn;
  const zone = promotionZone(RULES)(color);
  const king = pos.kingsOf(color).singleSquare();
  if (king === undefined || !zone.has(king) || pos.isCheck()) return false;
  const points = (role: Role) => (['rook', 'bishop', 'dragon', 'horse'].includes(role) ? 5 : 1);
  let pieces = 0;
  let sum = 0;
  for (const square of pos.board.byColor(color).intersect(zone)) {
    const role = pos.board.pieceAt(square)!.role;
    if (role === 'king') continue;
    pieces++;
    sum += points(role);
  }
  for (const [role, count] of pos.hands.color(color)) sum += points(role) * count;
  return pieces >= 10 && sum >= (color === 'sente' ? 28 : 27);
}

export const shogi: GameModule<ShogiState, ShogiMove, ShogiOptions, ShogiView> = {
  parseOptions(input) {
    const pair = parsePair(input, 'sente', 'gote');
    return pair && { sente: pair[0], gote: pair[1] };
  },

  start: (options, ctx) => (bothHere(options.sente, options.gote, ctx) ? { state: begin(options, 1) } : null),

  parseMove(input) {
    if (!isRecord(input)) return null;
    const square = (v: unknown): v is string => typeof v === 'string' && /^[1-9][a-i]$/.test(v);
    if (input.type === 'move') {
      const { from, to, promote } = input;
      return square(from) && square(to) && typeof promote === 'boolean' ? { type: 'move', from, to, promote } : null;
    }
    if (input.type === 'drop') {
      const role = HAND.find((r) => r === input.role);
      return role && square(input.to) ? { type: 'drop', role, to: input.to } : null;
    }
    const type = (['resign', 'offerDraw', 'acceptDraw', 'declare', 'rematch'] as const).find((t) => t === input.type);
    return type ? { type } : null;
  },

  move(old, id, move, ctx) {
    if (id !== old.sente && id !== old.gote) return null;
    if (move.type === 'rematch') {
      if (!old.result || !bothHere(old.sente, old.gote, ctx)) return null;
      return { state: begin({ sente: old.gote, gote: old.sente }, old.game + 1) };
    }
    if (old.result) return null;
    const state = copy(old);

    if (move.type === 'resign') {
      state.result = { winner: other(state, id), reason: 'resign' };
    } else if (move.type === 'offerDraw') {
      if (state.drawOffer) return null;
      state.drawOffer = id;
      return { state };
    } else if (move.type === 'acceptDraw') {
      if (state.drawOffer !== other(state, id)) return null;
      state.result = { winner: null, reason: 'agreed' };
    } else if (move.type === 'declare') {
      const pos = load(state.sfen);
      if (idOf(state, pos.turn) !== id || !mayDeclare(pos)) return null;
      state.result = { winner: id, reason: 'declared' };
    } else if (move.type === 'move' || move.type === 'drop') {
      const pos = load(state.sfen);
      if (idOf(state, pos.turn) !== id) return null;
      const to = parseSquareName(move.to) as Square;
      const wanted: MoveOrDrop =
        move.type === 'drop'
          ? { role: move.role, to }
          : { from: parseSquareName(move.from) as Square, to, promotion: move.promote };
      if (!pos.isLegal(wanted)) return null;
      const next = pos.play(wanted);
      state.sfen = makeSfen(next);
      state.history.push({ position: position(state.sfen), check: next.isCheck() });
      state.last = { from: move.type === 'drop' ? null : move.from, to: move.to };
      if (state.drawOffer !== id) state.drawOffer = null;

      const outcome = next.outcome();
      const repeated = repetition(state.history, next.turn);
      if (outcome) {
        // Wer nicht mehr ziehen kann, verliert, auch ohne Schach.
        const winner = outcome.winner ? idOf(state, outcome.winner) : null;
        const reason = outcome.result === 'checkmate' ? 'checkmate' : outcome.winner ? 'stalemate' : 'material';
        state.result = { winner, reason };
      } else if (repeated === 'draw') {
        state.result = { winner: null, reason: 'repetition' };
      } else if (repeated) {
        state.result = { winner: idOf(state, opposite(repeated)), reason: 'perpetual' };
      }
    }
    if (state.result) state.drawOffer = null;
    return { state };
  },

  sync: (state, ctx) => ({ state: leaveCheck(state, [state.sente, state.gote], ctx) }),

  key: (state) => `${state.game}:${state.history.length}:${state.result ? 1 : 0}`,
  wakeAt: () => null,
  wake: (state) => ({ state }),

  view(state, viewer) {
    const pos = load(state.sfen);
    const turn = state.result ? null : idOf(state, pos.turn);
    const legal: ShogiView['legal'] = {};
    const drops: ShogiView['drops'] = {};
    if (turn === viewer) {
      const ctx = pos.ctx();
      for (const [from, dests] of pos.allMoveDests(ctx)) {
        const piece = pos.board.pieceAt(from)!;
        const list = [...dests].map((to) => ({
          to: makeSquareName(to) as string,
          promote: !pieceCanPromote(RULES)(piece, from, to, pos.board.pieceAt(to))
            ? ('no' as const)
            : pieceForcePromote(RULES)(piece, to)
              ? ('must' as const)
              : ('may' as const),
        }));
        if (list.length) legal[makeSquareName(from)] = list;
      }
      for (const role of HAND) {
        if (pos.hands.color(pos.turn).get(role as Role) === 0) continue;
        const dests = [...pos.dropDests({ color: pos.turn, role: role as Role }, ctx)].map((s) => makeSquareName(s) as string);
        if (dests.length) drops[role] = dests;
      }
    }
    const hand = (color: Color) =>
      HAND.map((role): [ShogiRole, number] => [role, pos.hands.color(color).get(role as Role)]).filter(([, n]) => n > 0);
    return {
      sente: state.sente,
      gote: state.gote,
      board: Array.from({ length: 81 }, (_, i) => {
        const piece = pos.board.pieceAt(parseCoordinates(8 - (i % 9), Math.floor(i / 9))!);
        return piece ? { color: piece.color, role: piece.role as ShogiRole } : null;
      }),
      hands: { sente: hand('sente'), gote: hand('gote') },
      turn,
      legal,
      drops,
      last: state.last,
      check: pos.isCheck(),
      drawOffer: state.drawOffer,
      mayDeclare: turn === viewer && mayDeclare(pos),
      result: state.result,
    };
  },
};
