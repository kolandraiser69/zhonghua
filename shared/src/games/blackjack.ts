import type { BlackjackAction, BlackjackMove, BlackjackOutcome, BlackjackView, Card } from '../views.ts';
import { newDeck, shuffle } from './cards.ts';
import { copy, isRecord, type Ctx, type GameModule, type Step } from './module.ts';

const DECKS = 6;
/** Darunter wird vor der nächsten Runde neu gemischt. */
const RESHUFFLE_BELOW = 78;
/** Einsätze in Zehnerschritten, damit 3:2 immer aufgeht. */
export const BET_STEP = 10;
const MAX_HANDS = 4;
const ACTIONS: BlackjackAction[] = ['hit', 'stand', 'double', 'split'];

interface Hand {
  cards: Card[];
  bet: number;
  done: boolean;
  fromSplit: boolean;
  outcome: BlackjackOutcome | null;
  change: number;
}
interface Seat {
  id: string;
  bet: number | null;
  hands: Hand[];
}
export interface BlackjackState {
  phase: 'bet' | 'play' | 'done';
  round: number;
  shoe: Card[];
  dealer: Card[];
  seats: Seat[];
  turn: { seat: number; hand: number } | null;
  lastBets: Record<string, number>;
  /** Stand der Lobby beim letzten Zug, für die Sicht. */
  chips: Record<string, number>;
}

const value = (card: Card): number =>
  card[0] === 'A' ? 11 : 'TJQK'.includes(card[0]!) ? 10 : Number(card[0]);

export function total(cards: Card[]): number {
  let sum = cards.reduce((n, c) => n + value(c), 0);
  let aces = cards.filter((c) => c[0] === 'A').length;
  while (sum > 21 && aces-- > 0) sum -= 10;
  return sum;
}

const natural = (hand: Pick<Hand, 'cards' | 'fromSplit'>): boolean =>
  !hand.fromSplit && hand.cards.length === 2 && total(hand.cards) === 21;

const freshShoe = (ctx: Ctx): Card[] => shuffle(Array.from({ length: DECKS }, newDeck).flat(), ctx.random);

function draw(state: BlackjackState, ctx: Ctx): Card {
  if (state.shoe.length === 0) state.shoe = freshShoe(ctx);
  return state.shoe.pop()!;
}

const playersOf = (ctx: Ctx) => ctx.seats.filter((s) => s.role === 'player');

function newRound(state: BlackjackState, ctx: Ctx): void {
  state.round++;
  state.phase = 'bet';
  state.dealer = [];
  state.turn = null;
  state.seats = playersOf(ctx).map(({ id }) => ({ id, bet: null, hands: [] }));
  if (state.shoe.length < RESHUFFLE_BELOW) state.shoe = freshShoe(ctx);
}

/** Teilt aus, sobald alle Verbundenen mit Chips entschieden haben. */
function dealIfReady(state: BlackjackState, ctx: Ctx): Step<BlackjackState> {
  const waiting = state.seats.some((seat) => {
    const info = ctx.seats.find((s) => s.id === seat.id);
    return seat.bet === null && info?.connected && info.chips >= BET_STEP;
  });
  if (waiting) return { state };
  const active = state.seats.filter((s) => s.bet);
  if (active.length === 0) {
    // Alle setzen aus: Einsätze wieder öffnen statt eine leere Runde zu spielen.
    for (const seat of state.seats) seat.bet = null;
    return { state };
  }
  for (const seat of state.seats) {
    seat.bet ??= 0;
    if (seat.bet) {
      seat.hands = [{ cards: [], bet: seat.bet, done: false, fromSplit: false, outcome: null, change: 0 }];
      state.lastBets[seat.id] = seat.bet;
    }
  }
  for (let i = 0; i < 2; i++) {
    for (const seat of active) seat.hands[0]!.cards.push(draw(state, ctx));
    state.dealer.push(draw(state, ctx));
  }
  for (const seat of active) seat.hands[0]!.done = natural(seat.hands[0]!);
  state.phase = 'play';
  if (total(state.dealer) === 21) return settle(state);
  return advance(state, ctx);
}

function advance(state: BlackjackState, ctx: Ctx): Step<BlackjackState> {
  for (const [s, seat] of state.seats.entries()) {
    const h = seat.hands.findIndex((hand) => !hand.done);
    if (h >= 0) {
      state.turn = { seat: s, hand: h };
      return { state };
    }
  }
  const contested = state.seats.some((s) => s.hands.some((h) => total(h.cards) <= 21 && !natural(h)));
  // Dealer zieht bis 17 und steht auch auf Soft 17.
  while (contested && total(state.dealer) < 17) state.dealer.push(draw(state, ctx));
  return settle(state);
}

function settle(state: BlackjackState): Step<BlackjackState> {
  const dealer = total(state.dealer);
  const dealerNatural = state.dealer.length === 2 && dealer === 21;
  const payouts: Record<string, number> = {};
  for (const seat of state.seats) {
    for (const hand of seat.hands) {
      const mine = total(hand.cards);
      hand.done = true;
      if (mine > 21) hand.outcome = 'bust';
      else if (natural(hand)) hand.outcome = dealerNatural ? 'push' : 'blackjack';
      else if (dealerNatural) hand.outcome = 'lose';
      else if (dealer > 21 || mine > dealer) hand.outcome = 'win';
      else hand.outcome = mine === dealer ? 'push' : 'lose';
      hand.change = { bust: -1, lose: -1, push: 0, win: 1, blackjack: 1.5 }[hand.outcome] * hand.bet;
      payouts[seat.id] = (payouts[seat.id] ?? 0) + hand.change;
    }
  }
  state.phase = 'done';
  state.turn = null;
  return { state, payouts };
}

function actionsFor(state: BlackjackState, id: string, chips: number): BlackjackAction[] {
  const seat = state.turn && state.seats[state.turn.seat];
  const hand = state.turn && seat?.hands[state.turn.hand];
  if (state.phase !== 'play' || !seat || !hand || seat.id !== id) return [];
  const actions: BlackjackAction[] = ['hit', 'stand'];
  const committed = seat.hands.reduce((n, h) => n + h.bet, 0);
  if (hand.cards.length !== 2 || committed + hand.bet > chips) return actions;
  actions.push('double');
  if (value(hand.cards[0]!) === value(hand.cards[1]!) && seat.hands.length < MAX_HANDS) actions.push('split');
  return actions;
}

export const blackjack: GameModule<BlackjackState, BlackjackMove, Record<string, never>, BlackjackView> = {
  parseOptions: () => ({}),

  start(_options, ctx) {
    if (playersOf(ctx).length === 0) return null;
    const state = withChips(
      { phase: 'bet', round: 0, shoe: [], dealer: [], seats: [], turn: null, lastBets: {}, chips: {} },
      ctx,
    );
    newRound(state, ctx);
    return { state };
  },

  parseMove(input) {
    if (!isRecord(input)) return null;
    if (input.type === 'bet') {
      return Number.isSafeInteger(input.amount) ? { type: 'bet', amount: input.amount as number } : null;
    }
    const type = [...ACTIONS, 'next' as const].find((t) => t === input.type);
    return type ? { type } : null;
  },

  move(old, id, move, ctx) {
    const state = withChips(old, ctx);
    const chips = state.chips[id] ?? 0;

    if (move.type === 'next') {
      if (state.phase !== 'done' || !playersOf(ctx).some((p) => p.id === id)) return null;
      newRound(state, ctx);
      return { state };
    }
    if (move.type === 'bet') {
      const seat = state.seats.find((s) => s.id === id);
      const { amount } = move;
      if (state.phase !== 'bet' || !seat || seat.bet !== null) return null;
      if (amount < 0 || amount % BET_STEP !== 0 || amount > chips) return null;
      seat.bet = amount;
      return dealIfReady(state, ctx);
    }

    if (!actionsFor(state, id, chips).includes(move.type)) return null;
    const seat = state.seats[state.turn!.seat]!;
    const hand = seat.hands[state.turn!.hand]!;
    if (move.type === 'stand') hand.done = true;
    if (move.type === 'hit' || move.type === 'double') {
      hand.cards.push(draw(state, ctx));
      if (move.type === 'double') hand.bet *= 2;
      hand.done = move.type === 'double' || total(hand.cards) >= 21;
    }
    if (move.type === 'split') {
      const aces = hand.cards[0]![0] === 'A';
      const halves = hand.cards.map((card): Hand => {
        const cards = [card, draw(state, ctx)];
        // Geteilte Asse bekommen genau eine Karte.
        return { ...hand, cards, fromSplit: true, done: aces || total(cards) === 21 };
      });
      seat.hands.splice(state.turn!.hand, 1, ...halves);
    }
    return advance(state, ctx);
  },

  sync(old, ctx) {
    const state = withChips(old, ctx);
    const here = new Set(playersOf(ctx).map((p) => p.id));
    if (state.phase === 'bet') {
      const known = new Map(state.seats.map((s) => [s.id, s]));
      state.seats = [...here].map((id) => known.get(id) ?? { id, bet: null, hands: [] });
      return dealIfReady(state, ctx);
    }
    if (state.phase === 'done') return { state };
    // Wer mitten in der Runde geht, bleibt mit seiner Hand stehen.
    for (const seat of state.seats) if (!here.has(seat.id)) for (const hand of seat.hands) hand.done = true;
    return advance(state, ctx);
  },

  /** Mitten in der Runde bleiben alle Hände stehen, und der Dealer spielt zu Ende. */
  close(old, ctx) {
    if (old.phase !== 'play') return {};
    const state = copy(old);
    for (const seat of state.seats) for (const hand of seat.hands) hand.done = true;
    return advance(state, ctx).payouts ?? {};
  },

  // Die Hand gehört dazu: Nach dem Teilen träfe ein doppeltes „Stehen“ sonst auch die zweite.
  key: (state) => `${state.round}:${state.phase}:${state.shoe.length}:${state.turn?.seat}.${state.turn?.hand}`,
  wakeAt: () => null,
  wake: (state) => ({ state }),

  view(state, viewer) {
    const open = state.phase === 'done';
    const dealer = state.dealer.map((card, i) => (open || i === 0 ? card : null));
    const chips = state.chips[viewer] ?? 0;
    const mine = state.seats.find((s) => s.id === viewer);
    return {
      phase: state.phase,
      round: state.round,
      dealer,
      dealerTotal: total(dealer.filter((c) => c !== null)),
      turn: state.turn ? state.seats[state.turn.seat]!.id : null,
      seats: state.seats.map((seat, s) => ({
        id: seat.id,
        bet: seat.bet,
        hands: seat.hands.map((hand, h) => ({
          cards: hand.cards,
          bet: hand.bet,
          total: total(hand.cards),
          active: state.turn?.seat === s && state.turn.hand === h,
          outcome: hand.outcome,
          change: hand.change,
        })),
      })),
      actions: actionsFor(state, viewer, chips),
      mayBet: state.phase === 'bet' && mine?.bet === null && chips >= BET_STEP,
      lastBet: Math.min(state.lastBets[viewer] ?? 50, Math.floor(chips / BET_STEP) * BET_STEP),
      step: BET_STEP,
    };
  },
};

/** Kopie zum Weiterarbeiten, mit den aktuellen Chips für die Sicht. */
function withChips(state: BlackjackState, ctx: Ctx): BlackjackState {
  return { ...copy(state), chips: Object.fromEntries(ctx.seats.map((s) => [s.id, s.chips])) };
}
