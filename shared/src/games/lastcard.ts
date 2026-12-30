import type { LastCard, LastCardColor, LastCardMove, LastCardView } from '../views.ts';
import { shuffle } from './cards.ts';
import { copy, isRecord, type Ctx, type GameModule, type Step } from './module.ts';

const COLORS: LastCardColor[] = ['r', 'b', 'g', 'y'];
const HAND = 7;

export interface LastCardState {
  phase: 'play' | 'done';
  round: number;
  step: number;
  seats: { id: string; hand: LastCard[]; points: number }[];
  /** Punkte bleiben erhalten, solange das Spiel läuft. */
  points: Record<string, number>;
  pile: LastCard[];
  discard: LastCard[];
  color: LastCardColor;
  direction: 1 | -1;
  turn: number;
  /** Gerade gezogene Karte. Nur sie darf noch gespielt werden. */
  drawn: LastCard | null;
  exposed: string | null;
  winner: string | null;
  won: number;
}

export const isWild = (card: LastCard): boolean => card === 'W' || card === 'F';

export function newCards(): LastCard[] {
  const colored = COLORS.flatMap((c) => [`${c}0`, ...[...'123456789SRD'].flatMap((v) => [c + v, c + v])]);
  return [...colored, ...Array<LastCard>(4).fill('W'), ...Array<LastCard>(4).fill('F')];
}

export const cardPoints = (card: LastCard): number =>
  isWild(card) ? 50 : 'SRD'.includes(card[1]!) ? 20 : Number(card[1]);

const topOf = (state: LastCardState): LastCard => state.discard.at(-1)!;

function playable(state: LastCardState, hand: LastCard[]): LastCard[] {
  const top = topOf(state);
  const cards = state.drawn ? [state.drawn] : hand;
  return [...new Set(cards)].filter((card) => {
    if (card === 'W') return true;
    // Vier ziehen nur, wenn man die verlangte Farbe nicht hat.
    if (card === 'F') return !hand.some((c) => c[0] === state.color);
    return card[0] === state.color || (!isWild(top) && card[1] === top[1]);
  });
}

function take(state: LastCardState, seat: number, count: number, ctx: Ctx): LastCard[] {
  const cards: LastCard[] = [];
  while (cards.length < count) {
    if (state.pile.length === 0) {
      const top = state.discard.pop()!;
      state.pile = shuffle(state.discard, ctx.random);
      state.discard = [top];
      if (state.pile.length === 0) break;
    }
    cards.push(state.pile.pop()!);
  }
  state.seats[seat]!.hand.push(...cards);
  return cards;
}

const after = (state: LastCardState, by = 1): number => {
  const n = state.seats.length;
  return (((state.turn + by * state.direction) % n) + n) % n;
};

function passTurn(state: LastCardState, by = 1): void {
  state.turn = after(state, by);
  state.drawn = null;
}

const playersOf = (ctx: Ctx) => ctx.seats.filter((s) => s.role === 'player');

function deal(old: LastCardState | null, ctx: Ctx): LastCardState | null {
  const players = playersOf(ctx).filter((p) => p.connected);
  if (players.length < 2) return null;
  const state: LastCardState = {
    phase: 'play',
    round: (old?.round ?? 0) + 1,
    step: 0,
    points: old?.points ?? {},
    seats: players.map(({ id }) => ({ id, hand: [], points: old?.points[id] ?? 0 })),
    pile: shuffle(newCards(), ctx.random),
    discard: [],
    color: 'r',
    direction: 1,
    // Jede Runde beginnt jemand anderes.
    turn: (old?.round ?? 0) % players.length,
    drawn: null,
    exposed: null,
    winner: null,
    won: 0,
  };
  // Die erste offene Karte ist immer eine Zahl.
  const first = state.pile.findLastIndex((c) => !isWild(c) && !'SRD'.includes(c[1]!));
  state.discard = state.pile.splice(first, 1);
  state.color = state.discard[0]![0] as LastCardColor;
  state.seats.forEach((_, i) => take(state, i, HAND, ctx));
  return state;
}

function finish(state: LastCardState, winner: string | null): Step<LastCardState> {
  state.phase = 'done';
  state.exposed = null;
  state.drawn = null;
  state.winner = winner;
  state.won = winner ? state.seats.flatMap((s) => s.hand).reduce((n, c) => n + cardPoints(c), 0) : 0;
  if (winner) {
    state.points[winner] = (state.points[winner] ?? 0) + state.won;
    state.seats.find((s) => s.id === winner)!.points = state.points[winner]!;
  }
  return { state };
}

export const lastcard: GameModule<LastCardState, LastCardMove, Record<string, never>, LastCardView> = {
  parseOptions: () => ({}),

  start(_options, ctx) {
    const state = deal(null, ctx);
    return state && { state };
  },

  parseMove(input) {
    if (!isRecord(input)) return null;
    if (input.type === 'play') {
      const { card } = input;
      if (typeof card !== 'string' || !/^([rbgy][0-9SRD]|W|F)$/.test(card)) return null;
      const color = COLORS.find((c) => c === input.color);
      return { type: 'play', card, ...(color ? { color } : {}) };
    }
    const type = (['draw', 'pass', 'call', 'catch', 'next'] as const).find((t) => t === input.type);
    return type ? { type } : null;
  },

  move(old, id, move, ctx) {
    if (move.type === 'next') {
      if (old.phase !== 'done' || !playersOf(ctx).some((p) => p.id === id)) return null;
      const state = deal(copy(old), ctx);
      return state && { state };
    }
    const state = copy(old);
    const seat = state.seats.findIndex((s) => s.id === id);
    if (state.phase !== 'play' || seat < 0) return null;
    state.step++;

    if (move.type === 'call') {
      if (state.exposed !== id) return null;
      state.exposed = null;
      return { state };
    }
    if (move.type === 'catch') {
      if (!state.exposed || state.exposed === id) return null;
      take(state, state.seats.findIndex((s) => s.id === state.exposed), 2, ctx);
      state.exposed = null;
      return { state };
    }

    if (seat !== state.turn) return null;
    const { hand } = state.seats[seat]!;
    // Wer die nächste Handlung macht, beendet die Frist für Ansage und Erwischen.
    state.exposed = null;
    if (move.type === 'draw') {
      if (state.drawn) return null;
      const [card] = take(state, seat, 1, ctx);
      state.drawn = card ?? null;
      if (!card || playable(state, hand).length === 0) passTurn(state);
      return { state };
    }
    if (move.type !== 'play') {
      if (!state.drawn) return null;
      passTurn(state);
      return { state };
    }

    const { card } = move;
    if (!playable(state, hand).includes(card)) return null;
    if (isWild(card) && !move.color) return null;
    hand.splice(hand.lastIndexOf(card), 1);
    state.discard.push(card);
    state.color = isWild(card) ? move.color! : (card[0] as LastCardColor);
    const effect = isWild(card) ? card : card[1]!;
    if (effect === 'R') state.direction = state.direction === 1 ? -1 : 1;
    const penalty = effect === 'D' ? 2 : effect === 'F' ? 4 : 0;
    if (penalty) take(state, after(state), penalty, ctx);
    if (hand.length === 0) return finish(state, id);
    if (hand.length === 1) state.exposed = id;
    // Zu zweit wirkt der Richtungswechsel wie Aussetzen.
    const skips = effect === 'S' || penalty > 0 || (effect === 'R' && state.seats.length === 2);
    passTurn(state, skips ? 2 : 1);
    return { state };
  },

  /** Wer geht, dessen Karten kommen unter den Stapel. */
  sync(old, ctx) {
    const here = new Set(playersOf(ctx).map((p) => p.id));
    if (old.phase === 'done' || old.seats.every((s) => here.has(s.id))) return { state: old };
    const state = copy(old);
    state.step++;
    const current = state.seats[state.turn]!.id;
    for (let i = state.seats.length - 1; i >= 0; i--) {
      const seat = state.seats[i]!;
      if (here.has(seat.id)) continue;
      state.pile.unshift(...shuffle(seat.hand, ctx.random));
      if (state.exposed === seat.id) state.exposed = null;
      state.seats.splice(i, 1);
      if (i < state.turn) state.turn--;
      else if (i === state.turn) {
        state.drawn = null;
        // Im Uhrzeigersinn rückt der Nächste auf diesen Platz, sonst ist der Vorige dran.
        if (state.direction === -1) state.turn--;
      }
      const n = state.seats.length;
      if (n > 0) state.turn = (state.turn + n) % n;
    }
    if (state.seats[state.turn]?.id !== current) state.drawn = null;
    return state.seats.length < 2 ? finish(state, null) : { state };
  },

  key: (state) => `${state.round}:${state.step}:${state.phase}`,
  wakeAt: () => null,
  wake: (state) => ({ state }),

  view(state, viewer) {
    const mine = state.seats.find((s) => s.id === viewer);
    const myTurn = state.phase === 'play' && state.seats[state.turn]?.id === viewer;
    return {
      phase: state.phase,
      round: state.round,
      seats: state.seats.map(({ id, hand, points }) => ({ id, count: hand.length, points })),
      hand: [...(mine?.hand ?? [])].sort((a, b) => order(a) - order(b)),
      playable: myTurn ? playable(state, mine!.hand) : [],
      top: topOf(state),
      played: state.discard.length,
      color: state.color,
      clockwise: state.direction === 1,
      turn: state.phase === 'play' ? state.seats[state.turn]!.id : null,
      mayDraw: myTurn && !state.drawn,
      mayPass: myTurn && state.drawn !== null,
      exposed: state.exposed,
      winner: state.winner,
      won: state.won,
    };
  },
};

const order = (card: LastCard): number =>
  isWild(card) ? 1000 + (card === 'F' ? 1 : 0) : COLORS.indexOf(card[0] as LastCardColor) * 100 + '0123456789SRD'.indexOf(card[1]!);
