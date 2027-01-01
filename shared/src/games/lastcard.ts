import {
  LAST_CARD_RULES,
  type LastCard,
  type LastCardColor,
  type LastCardEvent,
  type LastCardMove,
  type LastCardRules,
  type LastCardView,
} from '../views.ts';
import { shuffle } from './cards.ts';
import { TWISTS } from '../effects.ts';
import { copy, isRecord, type Ctx, type GameModule, type Step } from './module.ts';

const COLORS: LastCardColor[] = ['r', 'b', 'g', 'y'];
const HAND = 7;

export interface LastCardState {
  rules: LastCardRules;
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
  /** Gestapelte Strafkarten für die Person am Zug. */
  pending: number;
  /** Nur vom letzten Schritt. */
  events: LastCardEvent[];
  winner: string | null;
  won: number;
  /** Eingriffe der Zuschauer in dieser Runde. */
  twists: number;
}

export const isWild = (card: LastCard): boolean => card === 'W' || card === 'F';
/** Gleiche Zahl oder gleiches Symbol. Farbwahlkarten zählen nie dazu. */
const sameValue = (a: LastCard, b: LastCard): boolean => !isWild(a) && !isWild(b) && a[1] === b[1];

export function newCards(): LastCard[] {
  const colored = COLORS.flatMap((c) => [`${c}0`, ...[...'123456789SRD'].flatMap((v) => [c + v, c + v])]);
  return [...colored, ...Array<LastCard>(4).fill('W'), ...Array<LastCard>(4).fill('F')];
}

const CARD = /^([rbgy][0-9SRD]|W|F)$/;

export const cardPoints = (card: LastCard): number =>
  isWild(card) ? 50 : 'SRD'.includes(card[1]!) ? 20 : Number(card[1]);

const topOf = (state: LastCardState): LastCard => state.discard.at(-1)!;

export function playable(state: LastCardState, hand: LastCard[]): LastCard[] {
  const top = topOf(state);
  // Auf +2 passt jede +2 und +4, auf +4 nur +4.
  if (state.pending > 0) return [...new Set(hand)].filter((c) => c === 'F' || (top !== 'F' && c[1] === 'D'));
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

function deal(old: LastCardState | null, rules: LastCardRules, ctx: Ctx): LastCardState | null {
  const players = playersOf(ctx).filter((p) => p.connected);
  if (players.length < 2) return null;
  const state: LastCardState = {
    rules,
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
    pending: 0,
    events: [],
    winner: null,
    won: 0,
    twists: 0,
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
  state.pending = 0;
  state.winner = winner;
  state.won = winner ? state.seats.flatMap((s) => s.hand).reduce((n, c) => n + cardPoints(c), 0) : 0;
  if (winner) {
    state.points[winner] = (state.points[winner] ?? 0) + state.won;
    state.seats.find((s) => s.id === winner)!.points = state.points[winner]!;
  }
  return { state };
}

export const lastcard: GameModule<LastCardState, LastCardMove, LastCardRules, LastCardView> = {
  parseOptions: (input) =>
    Object.fromEntries(LAST_CARD_RULES.map((r) => [r, isRecord(input) && input[r] === true])) as LastCardRules,

  start(rules, ctx) {
    const state = deal(null, rules, ctx);
    return state && { state };
  },

  parseMove(input) {
    if (!isRecord(input)) return null;
    if (input.type === 'play') {
      const { card } = input;
      const isCard = (c: unknown): c is LastCard => typeof c === 'string' && CARD.test(c);
      if (!isCard(card)) return null;
      const more: unknown[] = Array.isArray(input.more) ? input.more : [];
      // Von jedem Wert gibt es höchstens acht Karten.
      if (more.length > 7 || !more.every(isCard)) return null;
      const color = COLORS.find((c) => c === input.color);
      return {
        type: 'play',
        card,
        ...(color ? { color } : {}),
        ...(more.length ? { more } : {}),
        ...(typeof input.target === 'string' ? { target: input.target } : {}),
      };
    }
    const type = (['draw', 'pass', 'call', 'catch', 'next'] as const).find((t) => t === input.type);
    return type ? { type } : null;
  },

  move(old, id, move, ctx) {
    if (move.type === 'next') {
      if (old.phase !== 'done' || !playersOf(ctx).some((p) => p.id === id)) return null;
      const state = deal(copy(old), old.rules, ctx);
      return state && { state };
    }
    const state = copy(old);
    const seat = state.seats.findIndex((s) => s.id === id);
    if (state.phase !== 'play' || seat < 0) return null;
    state.step++;
    state.events = [];
    const { rules, events } = state;

    if (move.type === 'call') {
      if (state.exposed !== id) return null;
      state.exposed = null;
      events.push({ type: 'call', id });
      return { state };
    }
    if (move.type === 'catch') {
      if (!state.exposed || state.exposed === id) return null;
      const caught = take(state, state.seats.findIndex((s) => s.id === state.exposed), 2, ctx);
      events.push({ type: 'caught', id: state.exposed, count: caught.length });
      state.exposed = null;
      return { state };
    }

    const { hand } = state.seats[seat]!;
    // Zwischenwerfen: gleiche Zahl oder gleiches Symbol, Farbe egal. Danach geht es bei diesem Platz weiter.
    // Werfen zwei gleichzeitig, gilt der erste. Der zweite Wunsch passt dann nicht mehr zum `key`.
    const jump = move.type === 'play' && rules.jump && seat !== state.turn;
    if (jump ? !sameValue(move.card, topOf(state)) : seat !== state.turn) return null;
    // Wer die nächste Handlung macht, beendet die Frist für Ansage und Erwischen.
    state.exposed = null;
    if (move.type === 'draw') {
      if (state.drawn) return null;
      if (state.pending > 0) {
        events.push({ type: 'draw', id, count: take(state, seat, state.pending, ctx).length });
        state.pending = 0;
        passTurn(state);
        return { state };
      }
      let count = 0;
      let fits = false;
      do {
        const [card] = take(state, seat, 1, ctx);
        state.drawn = card ?? null;
        if (!card) break;
        count++;
        fits = playable(state, hand).length > 0;
      } while (rules.drawUntil && !fits);
      events.push({ type: 'draw', id, count });
      if (!fits) passTurn(state);
      return { state };
    }
    if (move.type !== 'play') {
      if (!state.drawn) return null;
      events.push({ type: 'pass', id });
      passTurn(state);
      return { state };
    }

    const { card } = move;
    if (!jump && !playable(state, hand).includes(card)) return null;
    if (isWild(card) && !move.color) return null;
    // Doppelt legen: nur die erste muss passen, die anderen brauchen denselben Wert.
    const more = move.more ?? [];
    if (more.length > 0 && (!rules.double || jump || more.some((c) => !sameValue(c, card)))) return null;
    const cards = [card, ...more];
    const count = cards.length;
    // Mit der 7 tauscht man die Hand, außer man hat damit gewonnen.
    const swap = rules.sevenZero && card[1] === '7' && hand.length > count;
    const target = swap ? state.seats.find((s) => s.id === move.target && s.id !== id) : undefined;
    if (swap && !target) return null;
    for (const c of cards) {
      const at = hand.lastIndexOf(c);
      if (at < 0) return null;
      hand.splice(at, 1);
      state.discard.push(c);
    }
    if (jump) state.turn = seat;
    events.push(count > 1 ? { type: 'many', id, cards } : { type: jump ? 'jump' : 'play', id });
    state.color = isWild(card) ? move.color! : (cards.at(-1)![0] as LastCardColor);
    const effect = isWild(card) ? card : card[1]!;
    const two = state.seats.length === 2;
    if (effect === 'R' && count % 2 === 1) state.direction = state.direction === 1 ? -1 : 1;
    if (effect === 'R' && !two && count % 2 === 1) events.push({ type: 'reverse', id });
    const penalty = effect === 'D' ? 2 * count : effect === 'F' ? 4 : 0;
    // Beim Stapeln wartet die Strafe auf den Nächsten. Mit der letzten Karte gilt sie sofort.
    const wait = rules.stack && penalty > 0 && hand.length > 0;
    state.pending += penalty;
    if (state.pending > 0 && !wait) {
      const next = after(state);
      events.push({ type: 'draw', id: state.seats[next]!.id, count: take(state, next, state.pending, ctx).length });
      state.pending = 0;
    }
    if (hand.length === 0) return finish(state, id);
    if (target) {
      const mine = state.seats[seat]!;
      [mine.hand, target.hand] = [target.hand, mine.hand];
      events.push({ type: 'swap', id, with: target.id });
    }
    if (rules.sevenZero && effect === '0') {
      const hands = state.seats.map((s) => s.hand);
      const n = hands.length;
      state.seats.forEach((s, i) => (s.hand = hands[(i - state.direction + n) % n]!));
      events.push({ type: 'rotate', id });
    }
    if (state.seats[seat]!.hand.length === 1) state.exposed = id;
    // Zu zweit wirkt der Richtungswechsel wie Aussetzen, und wer aussetzen lässt, ist wieder dran.
    const skips = effect === 'S' || (effect === 'R' && two) ? (two ? 1 : count) : penalty > 0 && !wait ? 1 : 0;
    if (effect === 'S' || (effect === 'R' && two)) {
      for (let i = 1; i <= skips; i++) events.push({ type: 'skip', id: state.seats[after(state, i)]!.id });
    }
    passTurn(state, 1 + skips);
    return { state };
  },

  /** Wer geht, dessen Karten kommen unter den Stapel. */
  sync(old, ctx) {
    const here = new Set(playersOf(ctx).map((p) => p.id));
    if (old.phase === 'done' || old.seats.every((s) => here.has(s.id))) return { state: old };
    const state = copy(old);
    state.step++;
    state.events = [];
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

  /** Kartenregen: Alle ziehen eine Karte, oder niemand. */
  twist(old, ctx) {
    if (old.phase !== 'play' || old.twists >= TWISTS || old.pile.length + old.discard.length - 1 < old.seats.length) return null;
    const state = copy(old);
    state.step++;
    state.twists++;
    // Mit zwei Karten gibt es nichts mehr anzusagen.
    state.exposed = null;
    state.seats.forEach((_, i) => take(state, i, 1, ctx));
    state.events = state.seats.map(({ id }) => ({ type: 'draw', id, count: 1 }));
    return { state };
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
      top: topOf(state),
      below: state.discard.at(-2) ?? null,
      played: state.discard.length,
      color: state.color,
      clockwise: state.direction === 1,
      turn: state.phase === 'play' ? state.seats[state.turn]!.id : null,
      mayDraw: myTurn && !state.drawn,
      mayPass: myTurn && state.drawn !== null,
      rules: state.rules,
      pending: state.pending,
      step: state.step,
      events: state.events,
      exposed: state.exposed,
      winner: state.winner,
      won: state.won,
    };
  },
};

const order = (card: LastCard): number =>
  isWild(card) ? 1000 + (card === 'F' ? 1 : 0) : COLORS.indexOf(card[0] as LastCardColor) * 100 + '0123456789SRD'.indexOf(card[1]!);
