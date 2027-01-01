import {
  DRAKE_DECK, DRAKE_LENGTHS, DRAKE_SUITS, drakeLed, drakeNumber, drakePoints, drakeRounds, DRAKES_MAX, DRAKES_MIN, drakeSuit,
  type DrakeCard, type DrakeLength, type DrakesMove, type DrakesView, type DrakeSuit,
} from '../drakes.ts';
import { shuffle } from './cards.ts';
import { hereIds, without } from './cardtable.ts';
import { copy, isRecord, type Ctx, type GameModule } from './module.ts';

interface Options {
  length: DrakeLength;
}
interface Seat {
  id: string;
  hand: DrakeCard[];
  bid: number | null;
  tricks: number;
  score: number;
  change: number | null;
}
export interface DrakesState extends Options {
  round: number;
  deal: number;
  rounds: number[];
  step: number;
  phase: DrakesView['phase'];
  seats: Seat[];
  dealer: number;
  turn: number;
  shown: DrakeCard | null;
  trump: DrakeSuit | null;
  trick: DrakesView['trick'];
  last: DrakesView['last'];
  winners: string[];
  said: DrakesView['said'];
}

/** Drachen, Frösche und wer bedienen kann, hat immer die Wahl. Alle anderen Farben nur ohne passende Karte. */
export function drakeLegal(hand: readonly DrakeCard[], trick: readonly DrakeCard[]): DrakeCard[] {
  const led = drakeLed(trick);
  if (!led || !hand.some((c) => drakeSuit(c) === led)) return [...hand];
  return hand.filter((c) => drakeSuit(c) === led || drakeSuit(c) === null);
}

/** Der Platz der Gewinnkarte im Stich. */
export function drakeWinner(trick: readonly DrakeCard[], trump: DrakeSuit | null): number {
  const dragon = trick.findIndex((c) => c[0] === 'D');
  if (dragon >= 0) return dragon;
  const led = drakeLed(trick);
  const power = trick.map((c) => {
    const suit = drakeSuit(c);
    return suit === null ? 0 : suit === trump ? 100 + drakeNumber(c) : suit === led ? drakeNumber(c) : 0;
  });
  // Nur Frösche: Der erste gewinnt.
  return power.indexOf(Math.max(...power));
}

const after = (s: DrakesState, at: number) => (at + 1) % s.seats.length;

function deal(state: DrakesState, ctx: Ctx): void {
  const deck = shuffle([...DRAKE_DECK], ctx.random);
  const cards = state.rounds[state.deal++]!;
  for (const seat of state.seats) Object.assign(seat, { hand: deck.splice(0, cards), bid: null, tricks: 0, change: null });
  const shown = deck[0] ?? null;
  const choose = shown?.[0] === 'D';
  Object.assign(state, {
    phase: choose ? 'trump' : 'bid', turn: choose ? state.dealer : after(state, state.dealer), shown, trump: shown && drakeSuit(shown), trick: [], last: null,
  } satisfies Partial<DrakesState>);
}

function begin({ length }: Options, round: number, order: string[], ctx: Ctx): DrakesState | null {
  const here = hereIds(ctx, true);
  const ids = order.length === here.length && order.every((id) => here.includes(id)) ? order : here;
  if (ids.length < DRAKES_MIN || ids.length > DRAKES_MAX) return null;
  const state: DrakesState = {
    length, round, deal: 0, rounds: drakeRounds(ids.length, length), step: 0, phase: 'bid', dealer: ctx.random(ids.length), turn: 0,
    seats: ids.map((id) => ({ id, hand: [], bid: null, tricks: 0, score: 0, change: null })),
    shown: null, trump: null, trick: [], last: null, winners: [], said: null,
  };
  deal(state, ctx);
  return state;
}

function finish(state: DrakesState): void {
  for (const seat of state.seats) {
    seat.change = drakePoints(seat.bid!, seat.tricks);
    seat.score += seat.change;
  }
  state.phase = state.deal < state.rounds.length ? 'over' : 'done';
  const best = Math.max(...state.seats.map((s) => s.score));
  if (state.phase === 'done') state.winners = state.seats.filter((s) => s.score === best).map((s) => s.id);
}

export const drakes: GameModule<DrakesState, DrakesMove, Options, DrakesView> = {
  parseOptions(input) {
    const length = isRecord(input) && DRAKE_LENGTHS.find((l) => l === input.length);
    return length ? { length } : null;
  },
  start(options, ctx) {
    const state = begin(options, 1, [], ctx);
    return state && { state };
  },
  parseMove(input) {
    if (!isRecord(input)) return null;
    if (input.type === 'next') return { type: 'next' };
    if (input.type === 'bid') return typeof input.n === 'number' && Number.isInteger(input.n) && input.n >= 0 ? { type: 'bid', n: input.n } : null;
    if (input.type === 'trump') {
      const suit = DRAKE_SUITS.find((s) => s === input.suit);
      return suit ? { type: 'trump', suit } : null;
    }
    const card = input.type === 'play' && DRAKE_DECK.find((c) => c === input.card);
    return card ? { type: 'play', card } : null;
  },
  move(old, id, move, ctx) {
    const state = copy(old);
    const at = state.seats.findIndex((s) => s.id === id);
    state.step++;
    state.said = null;
    if (move.type === 'next') {
      if (old.phase === 'done') {
        const next = hereIds(ctx).includes(id) ? begin(old, old.round + 1, old.seats.map((s) => s.id), ctx) : null;
        return next && { state: next };
      }
      if (old.phase !== 'over' || at < 0) return null;
      state.dealer = after(state, state.dealer);
      deal(state, ctx);
      return { state };
    }
    if (at < 0 || at !== state.turn) return null;
    const seat = state.seats[at]!;
    if (move.type === 'trump') {
      if (state.phase !== 'trump') return null;
      Object.assign(state, { trump: move.suit, phase: 'bid', turn: after(state, state.dealer) } satisfies Partial<DrakesState>);
      return { state };
    }
    if (move.type === 'bid') {
      if (state.phase !== 'bid' || move.n > seat.hand.length) return null;
      seat.bid = move.n;
      state.said = { id, what: 'bid', n: move.n };
      // Wer links vom Geber sitzt, sagt zuerst an und spielt zuerst aus.
      state.turn = after(state, at);
      if (at === state.dealer) state.phase = 'play';
      return { state };
    }
    const lying = state.trick.map((t) => t.card);
    if (state.phase !== 'play' || !drakeLegal(seat.hand, lying).includes(move.card)) return null;
    seat.hand = without(seat.hand, move.card);
    state.trick.push({ id, card: move.card });
    if (state.trick.length < state.seats.length) {
      state.turn = after(state, at);
      return { state };
    }
    const winner = state.trick[drakeWinner([...lying, move.card], state.trump)]!.id;
    state.turn = state.seats.findIndex((s) => s.id === winner);
    state.seats[state.turn]!.tricks++;
    state.last = { cards: state.trick, winner };
    state.trick = [];
    if (seat.hand.length === 0) finish(state);
    return { state };
  },
  sync(old, ctx) {
    const here = hereIds(ctx);
    if (old.phase === 'done' || old.seats.every((s) => here.includes(s.id))) return { state: old };
    // Die Karten sind verteilt. Geht jemand, endet die Partie ohne Wertung.
    return { state: { ...copy(old), step: old.step + 1, phase: 'done', said: null, winners: [] } };
  },
  key: (state) => `${state.round}:${state.step}`,
  wakeAt: () => null,
  wake: (state) => ({ state }),
  view(state, viewer) {
    const at = state.seats.findIndex((s) => s.id === viewer);
    const hand = state.seats[at]?.hand ?? [];
    const open = state.phase === 'over' || state.phase === 'done';
    const { phase, round, deal: nth, rounds, step, shown, trump, trick, last, winners, said } = state;
    return {
      phase, round, deal: nth, deals: rounds.length, cards: rounds[nth - 1]!, step,
      seats: state.seats.map(({ id, hand: held, bid, tricks, score, change }) => ({ id, count: held.length, bid, tricks, score, change })),
      dealer: state.seats[state.dealer]!.id,
      turn: open ? null : state.seats[state.turn]!.id,
      shown, trump, trick, last, hand, winners, said,
      legal: phase === 'play' && state.turn === at ? drakeLegal(hand, trick.map((t) => t.card)) : [],
    };
  },
};
