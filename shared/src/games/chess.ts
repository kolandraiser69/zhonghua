import type { Role } from 'chessops';
import { castlingSide, Chess, normalizeMove } from 'chessops/chess';
import { INITIAL_FEN, makeFen, parseFen } from 'chessops/fen';
import { kingCastlesTo, makeSquare, parseSquare } from 'chessops/util';
import type { BoardResult, ChessMove, ChessRole, ChessView } from '../views.ts';
import { bothHere, copy, isRecord, leaveCheck, parsePair, type Ctx, type GameModule } from './module.ts';

/** Grenzen für die Uhr. 0 Minuten heißt ohne Uhr. */
export const CHESS_MINUTES = 60;
export const CHESS_INCREMENT = 30;

export interface ChessOptions {
  white: string;
  black: string;
  /** 0 Minuten heißt ohne Uhr. */
  minutes: number;
  increment: number;
  /** Chess960: ausgeloste Grundreihe. */
  shuffled: boolean;
}
export interface ChessState extends ChessOptions {
  game: number;
  fen: string;
  /** Stellungen seit Beginn, für die dreifache Wiederholung. */
  seen: string[];
  last: { from: string; to: string } | null;
  drawOffer: string | null;
  result: BoardResult | null;
  /** Restzeit in ms. `since` ist leer, bis Weiß den ersten Zug gemacht hat. */
  clock: { w: number; b: number; since: number | null } | null;
}

const PROMOTIONS: ChessRole[] = ['q', 'r', 'b', 'n'];
const ROLES: Record<ChessRole, Role> = { k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn' };
const LETTERS = Object.fromEntries(Object.entries(ROLES).map(([letter, role]) => [role, letter])) as Record<Role, ChessRole>;
const read = (fen: string): Chess => Chess.fromSetup(parseFen(fen).unwrap()).unwrap();

/** Läufer auf verschiedenen Farben, König zwischen den Türmen, jede der 960 Reihen gleich wahrscheinlich. */
export function shuffledRow(random: Ctx['random']): string {
  const row = Array<string>(8).fill('');
  row[random(4) * 2] = 'b';
  row[random(4) * 2 + 1] = 'b';
  const free = () => row.flatMap((piece, i) => (piece ? [] : [i]));
  for (const piece of ['q', 'n', 'n']) {
    const open = free();
    row[open[random(open.length)]!] = piece;
  }
  free().forEach((at, i) => (row[at] = ['r', 'k', 'r'][i]!));
  return row.join('');
}
/** Stellung ohne Zugzähler: Figuren, Zugrecht, Rochade, En passant. */
const position = (fen: string): string => fen.split(' ').slice(0, 4).join(' ');
const mover = (state: ChessState): 'w' | 'b' => (state.fen.split(' ')[1] === 'w' ? 'w' : 'b');
const idOf = (state: ChessState, color: 'w' | 'b'): string => (color === 'w' ? state.white : state.black);
const other = (state: ChessState, id: string): string => (id === state.white ? state.black : state.white);

function begin(options: ChessOptions, game: number, random: Ctx['random']): ChessState {
  const row = options.shuffled ? shuffledRow(random) : 'rnbqkbnr';
  const fen = INITIAL_FEN.replace('rnbqkbnr', row).replace('RNBQKBNR', row.toUpperCase());
  const time = options.minutes * 60_000;
  return {
    ...options,
    game,
    fen,
    seen: [position(fen)],
    last: null,
    drawOffer: null,
    result: null,
    clock: time ? { w: time, b: time, since: null } : null,
  };
}

function resultOf(chess: Chess, state: ChessState, moverId: string): BoardResult | null {
  if (chess.isCheckmate()) return { winner: moverId, reason: 'checkmate' };
  if (chess.isStalemate()) return { winner: null, reason: 'stalemate' };
  if (chess.isInsufficientMaterial()) return { winner: null, reason: 'material' };
  if (state.seen.filter((p) => p === state.seen.at(-1)).length >= 3) return { winner: null, reason: 'repetition' };
  if (chess.halfmoves >= 100) return { winner: null, reason: 'fifty' };
  return null;
}

/** Zeit abgelaufen: verloren, außer der Gegner hat nur noch den König. */
function flag(state: ChessState): void {
  const loser = mover(state);
  const winner = loser === 'w' ? 'b' : 'w';
  const pieces = state.fen.split(' ')[0]!.replace(/[^a-z]/gi, '');
  const bare = [...pieces].filter((p) => (p === p.toUpperCase()) === (winner === 'w')).length === 1;
  state.clock![loser] = 0;
  state.clock!.since = null;
  state.result = bare ? { winner: null, reason: 'material' } : { winner: idOf(state, winner), reason: 'time' };
}

const expired = (state: ChessState, now: number): boolean =>
  !state.result && !!state.clock?.since && now - state.clock.since >= state.clock[mover(state)];

export const chess: GameModule<ChessState, ChessMove, ChessOptions, ChessView> = {
  parseOptions(input) {
    const pair = parsePair(input, 'white', 'black');
    if (!pair || !isRecord(input)) return null;
    const { minutes, increment, shuffled } = input;
    const within = (n: unknown, max: number): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= max;
    if (!within(minutes, CHESS_MINUTES) || !within(increment, CHESS_INCREMENT)) return null;
    return { white: pair[0], black: pair[1], minutes, increment, shuffled: shuffled === true };
  },

  start: (options, ctx) => (bothHere(options.white, options.black, ctx) ? { state: begin(options, 1, ctx.random) } : null),

  parseMove(input) {
    if (!isRecord(input)) return null;
    if (input.type === 'move') {
      const square = /^[a-h][1-8]$/;
      const { from, to } = input;
      if (typeof from !== 'string' || typeof to !== 'string' || !square.test(from) || !square.test(to)) return null;
      const promotion = PROMOTIONS.find((p) => p === input.promotion);
      return { type: 'move', from, to, ...(promotion ? { promotion } : {}) };
    }
    const type = (['resign', 'offerDraw', 'acceptDraw', 'rematch'] as const).find((t) => t === input.type);
    return type ? { type } : null;
  },

  move(old, id, move, ctx) {
    if (id !== old.white && id !== old.black) return null;
    if (move.type === 'rematch') {
      if (!old.result || !bothHere(old.white, old.black, ctx)) return null;
      const { white, black, minutes, increment, shuffled } = old;
      return { state: begin({ white: black, black: white, minutes, increment, shuffled }, old.game + 1, ctx.random) };
    }
    if (old.result) return null;
    const state = copy(old);
    if (expired(state, ctx.now)) {
      flag(state);
      return { state };
    }

    if (move.type === 'resign') {
      state.result = { winner: other(state, id), reason: 'resign' };
    } else if (move.type === 'offerDraw') {
      if (state.drawOffer) return null;
      state.drawOffer = id;
      return { state };
    } else if (move.type === 'acceptDraw') {
      if (state.drawOffer !== other(state, id)) return null;
      state.result = { winner: null, reason: 'agreed' };
    } else if (move.type === 'move') {
      const color = mover(state);
      if (idOf(state, color) !== id) return null;
      const chess = read(state.fen);
      const from = parseSquare(move.from)!;
      const wish = normalizeMove(chess, {
        from,
        to: parseSquare(move.to)!,
        ...(move.promotion ? { promotion: ROLES[move.promotion] } : {}),
      });
      if (!chess.isLegal(wish)) return null;
      const castles = castlingSide(chess, wish);
      const landed = castles ? makeSquare(kingCastlesTo(chess.turn, castles)) : move.to;
      chess.play(wish);
      state.fen = makeFen(chess.toSetup());
      state.seen.push(position(state.fen));
      state.last = { from: move.from, to: landed };
      // Wer zieht, lehnt ein Angebot des Gegners ab. Das eigene bleibt stehen.
      if (state.drawOffer !== id) state.drawOffer = null;
      state.result = resultOf(chess, state, id);
      if (state.clock) {
        if (state.clock.since !== null) state.clock[color] += state.increment * 1000 - (ctx.now - state.clock.since);
        state.clock.since = ctx.now;
      }
    }
    if (state.result) {
      state.drawOffer = null;
      if (state.clock) {
        const running = mover(state);
        if (state.clock.since !== null) state.clock[running] -= ctx.now - state.clock.since;
        state.clock.since = null;
      }
    }
    return { state };
  },

  sync: (state, ctx) => ({ state: leaveCheck(state, [state.white, state.black], ctx) }),

  key: (state) => `${state.game}:${state.seen.length}:${state.result ? 1 : 0}`,
  wakeAt: (state) =>
    state.result || !state.clock?.since ? null : state.clock.since + state.clock[mover(state)],

  wake(old, ctx) {
    if (!expired(old, ctx.now)) return { state: old };
    const state = copy(old);
    flag(state);
    return { state };
  },

  view(state, viewer) {
    const chess = read(state.fen);
    const color = mover(state);
    const turn = state.result ? null : idOf(state, color);
    const legal: Record<string, string[]> = {};
    if (turn === viewer) {
      for (const [from, dests] of chess.allDests()) {
        const list = [...dests].map((to) => {
          // Rochade: normal zieht der König, bei Chess960 tippt man auf den eigenen Turm.
          const side = state.shuffled ? undefined : castlingSide(chess, { from, to });
          return makeSquare(side ? kingCastlesTo(chess.turn, side) : to);
        });
        if (list.length > 0) legal[makeSquare(from)] = list;
      }
    }
    const { clock } = state;
    return {
      white: state.white,
      black: state.black,
      board: Array.from({ length: 64 }, (_, i) => {
        const piece = chess.board.get((7 - Math.floor(i / 8)) * 8 + (i % 8));
        return piece ? { color: piece.color === 'white' ? 'w' : 'b', role: LETTERS[piece.role] } : null;
      }),
      shuffled: state.shuffled,
      turn,
      legal,
      last: state.last,
      check: chess.isCheck(),
      drawOffer: state.drawOffer,
      result: state.result,
      clock: clock && {
        white: clock.w,
        black: clock.b,
        running: clock.since === null ? null : color === 'w' ? 'white' : 'black',
        since: clock.since ?? 0,
      },
    };
  },
};
