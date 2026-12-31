import type { BoardResult, DuelColor, DuelTalk, DuelView } from '../views.ts';
import { bothHere, copy, isRecord, leaveCheck, parsePair, type Ctx, type GameModule } from './module.ts';

interface Options {
  white: string;
  black: string;
}
export type DuelState<B> = Options & {
  game: number;
  step: number;
  turn: DuelColor;
  drawOffer: string | null;
  result: BoardResult | null;
} & B;

interface DuelRules<B, M, V> {
  board(random: Ctx['random']): B;
  parse(input: Record<string, unknown>): M | null;
  /** Ändert den kopierten Zustand. `false`: verboten. `true`: noch einmal dieselbe Person. */
  play(state: DuelState<B>, move: M, me: DuelColor): false | true | 'next' | BoardResult;
  /** `mine`: Der Betrachter ist am Zug. */
  view(state: DuelState<B>, mine: boolean): V;
}

export const other = (color: DuelColor): DuelColor => (color === 'white' ? 'black' : 'white');
const TALK = ['resign', 'offerDraw', 'acceptDraw', 'rematch'] as const;

/** Brettspiel zu zweit: Aufgeben, Remis, Revanche und Gehen sind überall gleich. */
export function duel<B extends object, M extends { type: string }, V extends object>(
  rules: DuelRules<B, M, V>,
): GameModule<DuelState<B>, M | DuelTalk, Options, V & DuelView> {
  type State = DuelState<B>;
  const begin = ({ white, black }: Options, game: number, ctx: Ctx): State => ({
    ...rules.board(ctx.random),
    white,
    black,
    game,
    step: 0,
    turn: 'white',
    drawOffer: null,
    result: null,
  });
  const isTalk = (move: M | DuelTalk): move is DuelTalk => TALK.some((type) => type === move.type);

  return {
    parseOptions(input) {
      const pair = parsePair(input, 'white', 'black');
      return pair && { white: pair[0], black: pair[1] };
    },
    start: (options, ctx) => (bothHere(options.white, options.black, ctx) ? { state: begin(options, 1, ctx) } : null),
    parseMove(input) {
      if (!isRecord(input)) return null;
      const talk = TALK.find((type) => type === input.type);
      return talk ? { type: talk } : rules.parse(input);
    },
    move(old, id, move, ctx) {
      const me = id === old.white ? 'white' : id === old.black ? 'black' : null;
      if (!me) return null;
      if (move.type === 'rematch') {
        if (!old.result || !bothHere(old.white, old.black, ctx)) return null;
        return { state: begin({ white: old.black, black: old.white }, old.game + 1, ctx) };
      }
      if (old.result) return null;
      const state = copy(old);
      state.step++;
      if (isTalk(move)) {
        if (move.type === 'resign') state.result = { winner: state[other(me)], reason: 'resign' };
        else if (move.type === 'offerDraw') {
          if (state.drawOffer) return null;
          state.drawOffer = id;
        } else {
          if (!state.drawOffer || state.drawOffer === id) return null;
          state.result = { winner: null, reason: 'agreed' };
        }
        return { state };
      }
      if (me !== state.turn) return null;
      const next = rules.play(state, move, me);
      if (next === false) return null;
      // Wer zieht, statt zu antworten, lehnt das Angebot ab.
      if (state.drawOffer !== id) state.drawOffer = null;
      if (next === 'next') state.turn = other(me);
      else if (next !== true) state.result = next;
      return { state };
    },
    sync: (state, ctx) => ({ state: leaveCheck(state, [state.white, state.black], ctx) }),
    key: (state) => `${state.game}:${state.step}`,
    wakeAt: () => null,
    wake: (state) => ({ state }),
    view: (state, viewer) => ({
      ...rules.view(state, !state.result && state[state.turn] === viewer),
      white: state.white,
      black: state.black,
      turn: state.result ? null : state[state.turn],
      drawOffer: state.drawOffer,
      result: state.result,
    }),
  };
}

/** Ein Feld auf dem Brett, sonst null. */
export const cell = (value: unknown, size: number): number | null =>
  Number.isInteger(value) && (value as number) >= 0 && (value as number) < size ? (value as number) : null;
export const thrice = (seen: readonly string[]): boolean => seen.filter((p) => p === seen.at(-1)).length >= 3;
