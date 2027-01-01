/// <reference path="./pokersolver.d.ts" />
import pokersolver from 'pokersolver';
import { canPlayHand } from '../seats.ts';
import type { Card, PokerMove, PokerRank, PokerView } from '../views.ts';
import { newDeck, shuffle } from './cards.ts';
import { copy, isRecord, type Ctx, type GameModule, type Step } from './module.ts';

const { Hand } = pokersolver;

export const POKER_BLINDS = [5, 10, 25, 50];
export const POKER_SECONDS = [0, 30, 60];
const SHOW_RESULT_MS = 8_000;

export interface PokerOptions {
  /** Kleiner Blind, der große ist doppelt so hoch. */
  small: number;
  /** Zugzeit in Sekunden, 0 schaltet sie ab. */
  seconds: number;
}
interface Seat {
  id: string;
  start: number;
  stack: number;
  /** Einsatz in dieser Setzrunde. */
  bet: number;
  /** Einsatz in der ganzen Hand. */
  total: number;
  folded: boolean;
  acted: boolean;
  /** Höchster Einsatz, auf den die Person zuletzt reagiert hat. */
  facedAt: number;
  cards: Card[];
  won: number;
  rank: PokerRank | null;
}
export interface PokerState {
  options: PokerOptions;
  phase: 'play' | 'done';
  hand: number;
  actions: number;
  deck: Card[];
  board: Card[];
  seats: Seat[];
  button: number;
  turn: number | null;
  currentBet: number;
  /** Größe der letzten vollen Erhöhung. */
  raiseSize: number;
  showdown: boolean;
  deadline: number | null;
}

const RANKS: Record<string, PokerRank> = {
  'High Card': 'highCard',
  Pair: 'pair',
  'Two Pair': 'twoPair',
  'Three of a Kind': 'trips',
  Straight: 'straight',
  Flush: 'flush',
  'Full House': 'fullHouse',
  'Four of a Kind': 'quads',
  'Straight Flush': 'straightFlush',
  'Royal Flush': 'straightFlush',
};

const ready = (ctx: Ctx) => ctx.seats.filter(canPlayHand);

function pay(seat: Seat, amount: number): void {
  const paid = Math.min(amount, seat.stack);
  seat.stack -= paid;
  seat.bet += paid;
  seat.total += paid;
}

function deal(options: PokerOptions, before: PokerState | null, ctx: Ctx): PokerState | null {
  const players = ready(ctx);
  if (players.length < 2) return null;
  // Der Button wandert in Sitzreihenfolge weiter, auch wenn jemand dazwischen fehlt.
  const order = ctx.seats.map((s) => s.id);
  const last = before ? order.indexOf(before.seats[before.button]!.id) : -1;
  const next = [...order.slice(last + 1), ...order.slice(0, last + 1)].find((id) => players.some((p) => p.id === id));
  const button = players.findIndex((p) => p.id === next);

  const deck = shuffle(newDeck(), ctx.random);
  const seats = players.map(({ id, chips }): Seat => ({
    id,
    start: chips,
    stack: chips,
    bet: 0,
    total: 0,
    folded: false,
    acted: false,
    facedAt: 0,
    cards: [],
    won: 0,
    rank: null,
  }));
  for (let i = 0; i < 2; i++) for (const seat of seats) seat.cards.push(deck.pop()!);

  // Zu zweit zahlt der Button den kleinen Blind.
  const small = seats.length === 2 ? button : (button + 1) % seats.length;
  const big = (small + 1) % seats.length;
  pay(seats[small]!, options.small);
  pay(seats[big]!, options.small * 2);

  return {
    options,
    phase: 'play',
    hand: (before?.hand ?? 0) + 1,
    actions: 0,
    deck,
    board: [],
    seats,
    button,
    turn: big,
    currentBet: options.small * 2,
    raiseSize: options.small * 2,
    showdown: false,
    deadline: null,
  };
}

/** Sucht ab `from` die nächste Person, die handeln muss, und spielt sonst weiter. */
function proceed(state: PokerState, from: number, ctx: Ctx): Step<PokerState> {
  const n = state.seats.length;
  for (;;) {
    const live = state.seats.filter((s) => !s.folded);
    if (live.length === 1) return finish(state, ctx);

    const able = live.filter((s) => s.stack > 0);
    const needs = (seat: Seat): boolean => {
      if (seat.folded || seat.stack === 0) return false;
      if (able.length === 1) {
        // Alle anderen sind all-in: handeln nur, wenn noch etwas zu zahlen ist.
        return seat.bet < Math.max(...live.filter((s) => s !== seat).map((s) => s.bet));
      }
      return !seat.acted || seat.bet < state.currentBet;
    };
    for (let i = 1; i <= n; i++) {
      const index = (from + i) % n;
      if (!needs(state.seats[index]!)) continue;
      if (state.turn !== index || state.deadline === null) {
        const { seconds } = state.options;
        state.deadline = seconds ? ctx.now + seconds * 1000 : null;
      }
      state.turn = index;
      return { state };
    }

    if (state.board.length === 5) return finish(state, ctx);
    state.deck.pop();
    const count = state.board.length === 0 ? 3 : 1;
    for (let i = 0; i < count; i++) state.board.push(state.deck.pop()!);
    for (const seat of state.seats) Object.assign(seat, { bet: 0, acted: false, facedAt: 0 });
    state.currentBet = 0;
    state.raiseSize = state.options.small * 2;
    state.turn = null;
    state.deadline = null;
    from = state.button;
  }
}

export interface Pot {
  amount: number;
  /** Indizes der Personen, die ihn gewinnen können. */
  eligible: number[];
  /** Nicht mitgegangener Teil, geht an die Person zurück. */
  refund: boolean;
}

/** Haupt- und Side Pots aus den Gesamteinsätzen. */
export function potsOf(seats: readonly { total: number; folded: boolean }[]): Pot[] {
  const pots: Pot[] = [];
  let below = 0;
  for (const level of [...new Set(seats.map((s) => s.total))].sort((a, b) => a - b)) {
    if (level === 0) continue;
    const payers = seats.filter((s) => s.total >= level).length;
    const eligible = seats.flatMap((s, i) => (!s.folded && s.total >= level ? [i] : []));
    const amount = (level - below) * payers;
    below = level;
    const last = pots.at(-1);
    // Einsätze Ausgestiegener ohne Gegenüber fallen in den Pot darunter.
    if (last && (eligible.length === 0 || (!last.refund && payers > 1 && eligible.length === last.eligible.length))) {
      last.amount += amount;
    } else {
      pots.push({ amount, eligible, refund: payers === 1 });
    }
  }
  return pots;
}

function finish(state: PokerState, ctx: Ctx): Step<PokerState> {
  const n = state.seats.length;
  const live = state.seats.filter((s) => !s.folded);
  state.showdown = live.length > 1;
  const solved = new Map(
    state.showdown ? live.map((seat) => [seat, Hand.solve([...seat.cards, ...state.board])]) : [],
  );
  for (const [seat, hand] of solved) seat.rank = RANKS[hand.name] ?? null;

  for (const pot of potsOf(state.seats)) {
    const contenders = pot.eligible.length ? pot.eligible.map((i) => state.seats[i]!) : live;
    const best = state.showdown ? Hand.winners(contenders.map((s) => solved.get(s)!)) : [];
    const winners = state.showdown ? contenders.filter((s) => best.includes(solved.get(s)!)) : contenders;
    // Unteilbare Chips gehen der Reihe nach ab der Position links vom Button.
    const place = (seat: Seat) => (state.seats.indexOf(seat) - state.button - 1 + n) % n;
    winners.sort((a, b) => place(a) - place(b));
    winners.forEach((seat, i) => {
      const share = Math.floor(pot.amount / winners.length) + (i < pot.amount % winners.length ? 1 : 0);
      seat.stack += share;
      if (!pot.refund) seat.won += share;
    });
  }

  state.phase = 'done';
  state.turn = null;
  state.deadline = state.options.seconds ? ctx.now + SHOW_RESULT_MS : null;
  return { state, payouts: Object.fromEntries(state.seats.map((s) => [s.id, s.stack - s.start])) };
}

function actionsOf(state: PokerState): NonNullable<PokerView['actions']> | null {
  const seat = state.turn === null ? undefined : state.seats[state.turn];
  if (!seat) return null;
  const others = state.seats.some((s) => s !== seat && !s.folded && s.stack > 0);
  // Ein zu kleines All-in öffnet das Erhöhen nicht neu für jemanden, der schon dran war.
  const open = !seat.acted || state.currentBet - seat.facedAt >= state.raiseSize;
  const max = seat.bet + seat.stack;
  const min = Math.min(state.currentBet + state.raiseSize, max);
  return {
    check: seat.bet >= state.currentBet,
    call: Math.max(0, Math.min(state.currentBet - seat.bet, seat.stack)),
    raise: others && open && max > state.currentBet ? { min, max } : null,
  };
}

const oneOf = (list: number[], v: unknown): number | undefined => list.find((n) => n === v);

export const poker: GameModule<PokerState, PokerMove, PokerOptions, PokerView> = {
  parseOptions(input) {
    if (!isRecord(input)) return null;
    const small = oneOf(POKER_BLINDS, input.small);
    const seconds = oneOf(POKER_SECONDS, input.seconds);
    return small === undefined || seconds === undefined ? null : { small, seconds };
  },

  start(options, ctx) {
    const state = deal(options, null, ctx);
    return state && proceed(state, state.turn!, ctx);
  },

  parseMove(input) {
    if (!isRecord(input)) return null;
    if (input.type === 'raise') {
      return Number.isSafeInteger(input.to) ? { type: 'raise', to: input.to as number } : null;
    }
    const type = (['fold', 'check', 'call', 'next'] as const).find((t) => t === input.type);
    return type ? { type } : null;
  },

  move(old, id, move, ctx) {
    if (move.type === 'next') {
      if (old.phase !== 'done' || !ctx.seats.some((s) => s.id === id && s.role === 'player')) return null;
      const state = deal(old.options, old, ctx);
      return state && proceed(state, state.turn!, ctx);
    }
    const state = copy(old);
    const seat = state.turn === null ? undefined : state.seats[state.turn];
    const allowed = actionsOf(state);
    if (!seat || seat.id !== id || !allowed) return null;

    if (move.type === 'fold') seat.folded = true;
    if (move.type === 'check' && !allowed.check) return null;
    if (move.type === 'call') {
      if (allowed.check) return null;
      pay(seat, allowed.call);
    }
    if (move.type === 'raise') {
      if (!allowed.raise || move.to < allowed.raise.min || move.to > allowed.raise.max) return null;
      const size = move.to - state.currentBet;
      if (size >= state.raiseSize) state.raiseSize = size;
      pay(seat, move.to - seat.bet);
      state.currentBet = move.to;
    }
    seat.acted = true;
    seat.facedAt = state.currentBet;
    state.actions++;
    state.deadline = null;
    return proceed(state, state.turn!, ctx);
  },

  sync(old, ctx) {
    if (old.phase === 'done') {
      // Fehlten Leute, als die nächste Hand von selbst starten sollte, geht es weiter, sobald sie zurück sind.
      const waits = old.options.seconds > 0 && old.deadline === null && ready(ctx).length >= 2;
      return { state: waits ? { ...old, deadline: ctx.now + SHOW_RESULT_MS } : old };
    }
    const gone = (s: Seat) => !s.folded && !ctx.seats.some((c) => c.id === s.id && c.role === 'player');
    if (!old.seats.some(gone)) return { state: old };
    const state = copy(old);
    for (const seat of state.seats) if (gone(seat)) seat.folded = true;
    state.actions++;
    return proceed(state, state.turn! - 1 + state.seats.length, ctx);
  },

  locked: (state) => state.phase === 'play',
  key: (state) => `${state.hand}:${state.phase}:${state.actions}`,
  wakeAt: (state) => state.deadline,

  wake(state, ctx) {
    if (state.phase === 'done') {
      const next = deal(state.options, state, ctx);
      return next ? proceed(next, next.turn!, ctx) : { state: { ...state, deadline: null } };
    }
    const seat = state.seats[state.turn!]!;
    const type = actionsOf(state)?.check ? 'check' : 'fold';
    return poker.move(state, seat.id, { type }, ctx) ?? { state };
  },

  view(state, viewer) {
    const turn = state.turn === null ? null : state.seats[state.turn]!.id;
    return {
      phase: state.phase,
      hand: state.hand,
      board: state.board,
      pot: state.seats.reduce((n, s) => n + s.total, 0),
      button: state.seats[state.button]!.id,
      turn,
      deadline: state.phase === 'play' ? state.deadline : null,
      seats: state.seats.map((seat) => {
        const open = seat.id === viewer || (state.showdown && !seat.folded);
        return {
          id: seat.id,
          stack: seat.stack,
          bet: seat.bet,
          folded: seat.folded,
          cards: open ? seat.cards : seat.cards.map(() => null),
          rank: seat.rank,
          won: seat.won,
        };
      }),
      actions: turn === viewer ? actionsOf(state) : null,
    };
  },
};
