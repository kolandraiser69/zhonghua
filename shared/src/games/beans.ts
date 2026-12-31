import { BEAN_LENGTHS, beanKinds, BEANS, coinsFor, fieldPrice, mayHarvest } from '../beans.ts';
import type { BeanCard, BeansMove, BeansView } from '../views.ts';
import { cell } from './duel.ts';
import { copy, isRecord, type Ctx, type GameModule } from './module.ts';

interface BeanSeat {
  id: string;
  /** Reihenfolge ist Pflicht: Vorne wird gepflanzt, hinten kommt dazu. */
  hand: BeanCard[];
  /** Getauschte Karten, die noch auf ein Feld müssen. */
  pending: BeanCard[];
  fields: ({ kind: number; count: number } | null)[];
  coins: number;
}
interface Offer {
  id: number;
  from: string;
  give: number[];
  want: number[];
}
export interface BeansState {
  length: number;
  round: number;
  phase: BeansView['phase'];
  /** Zählt die Züge, damit ein alter Klick nicht im nächsten Zug landet. */
  step: number;
  turn: number;
  planted: number;
  /** So viele spielten beim Start. Danach richten sich Sorten und Preise. */
  size: number;
  seats: BeanSeat[];
  deck: BeanCard[];
  discard: BeanCard[];
  open: BeanCard[];
  offers: Offer[];
  offered: number;
  /** Nächste freie Kartennummer. */
  cards: number;
  /** Wie oft der Stapel schon leer war. */
  emptied: number;
  last: BeansView['last'];
}

const GIVE_MAX = 6;
const players = (ctx: Ctx) => ctx.seats.filter((s) => s.role === 'player');
const over = (state: BeansState): boolean => state.emptied >= state.length;

function shuffle<T>(cards: T[], ctx: Ctx): T[] {
  for (let i = cards.length - 1; i > 0; i--) {
    const k = ctx.random(i + 1);
    [cards[i], cards[k]] = [cards[k]!, cards[i]!];
  }
  return cards;
}

/** Ist der Stapel leer, wird die Ablage gemischt, außer es war das letzte Mal. */
function draw(state: BeansState, ctx: Ctx): BeanCard | null {
  if (state.deck.length === 0) {
    if (over(state)) return null;
    state.emptied++;
    if (state.discard.length === 0) state.emptied = state.length;
    if (over(state)) return null;
    state.deck = shuffle(state.discard, ctx);
    state.discard = [];
  }
  return state.deck.pop()!;
}

function begin(length: number, round: number, ctx: Ctx): BeansState | null {
  const ids = players(ctx).map((p) => p.id);
  if (ids.length < 2) return null;
  let n = 0;
  const deck = shuffle(BEANS.slice(0, beanKinds(ids.length)).flatMap(({ cards }, kind) => Array.from({ length: cards }, () => ({ id: n++, kind }))), ctx);
  // Nach dem Mischen neu zählen, sonst verrät die Nummer die Sorte.
  deck.forEach((card, i) => (card.id = i));
  const seats = ids.map((id) => ({ id, hand: deck.splice(-5), pending: [], fields: [null, null], coins: 0 }));
  return {
    length, round, phase: 'plant', step: 0, turn: ctx.random(seats.length), planted: 0, size: seats.length, seats, deck, discard: [], open: [], offers: [], offered: 0, cards: n, emptied: 0, last: null,
  };
}

function harvest(state: BeansState, seat: BeanSeat, at: number): void {
  const field = seat.fields[at]!;
  const coins = coinsFor(field.kind, field.count);
  seat.coins += coins;
  seat.fields[at] = null;
  // Verdiente Taler sind Karten, die aus dem Spiel kommen. Der Rest geht auf die Ablage.
  for (let i = coins; i < field.count; i++) state.discard.push({ id: state.cards++, kind: field.kind });
  state.last = { id: seat.id, kind: field.kind, count: field.count, coins };
}

function finish(state: BeansState): void {
  for (const seat of state.seats) {
    seat.fields.forEach((field, at) => field && harvest(state, seat, at));
    seat.pending = [];
  }
  state.last = null;
  state.phase = 'done';
  state.offers = [];
  state.open = [];
}

function nextTurn(state: BeansState): void {
  state.turn = (state.turn + 1) % state.seats.length;
  state.phase = 'plant';
  state.planted = 0;
  state.step++;
}

/** Alles gepflanzt: Karten nachziehen, dann ist die nächste Person dran. */
function closeTurn(state: BeansState, ctx: Ctx): void {
  if (state.phase !== 'lay' || state.seats.some((s) => s.pending.length > 0)) return;
  const seat = state.seats[state.turn]!;
  for (let i = 0; i < (state.size >= 6 ? 4 : 3); i++) {
    const card = draw(state, ctx);
    if (card) seat.hand.push(card);
  }
  if (over(state)) finish(state);
  else nextTurn(state);
}

/** Welche Karten jemand für diese Sorten hergäbe. Aufgedeckte zuerst, dann die vordersten der Hand. */
function find(state: BeansState, seat: BeanSeat, kinds: readonly number[]): BeanCard[] | null {
  const pool = [...(state.seats[state.turn] === seat ? state.open : []), ...seat.hand];
  const found: BeanCard[] = [];
  for (const kind of kinds) {
    const at = pool.findIndex((c) => c.kind === kind);
    if (at < 0) return null;
    found.push(pool.splice(at, 1)[0]!);
  }
  return found;
}
const holds = (state: BeansState, seat: BeanSeat, ids: readonly number[]): BeanCard[] | null => {
  const pool = [...(state.seats[state.turn] === seat ? state.open : []), ...seat.hand];
  const found = ids.map((id) => pool.find((c) => c.id === id));
  return found.every((c) => c !== undefined) ? found : null;
};
function take(state: BeansState, seat: BeanSeat, cards: readonly BeanCard[]): void {
  const gone = new Set(cards.map((c) => c.id));
  seat.hand = seat.hand.filter((c) => !gone.has(c.id));
  if (state.seats[state.turn] === seat) state.open = state.open.filter((c) => !gone.has(c.id));
}
/** Angebote, deren Karten weg sind, verschwinden. */
function tidy(state: BeansState): void {
  state.offers = state.offers.filter((o) => {
    const seat = state.seats.find((s) => s.id === o.from);
    return seat && holds(state, seat, o.give);
  });
}

function partner(state: BeansState, offer: Offer, id: string): boolean {
  const active = state.seats[state.turn]!.id;
  return offer.from === active ? id !== active : id === active;
}

export const beans: GameModule<BeansState, BeansMove, { length: number }, BeansView> = {
  parseOptions(input) {
    const length = isRecord(input) ? BEAN_LENGTHS.find((n) => n === input.length) : undefined;
    return length ? { length } : null;
  },
  start({ length }, ctx) {
    const state = begin(length, 1, ctx);
    return state && { state };
  },
  parseMove(input) {
    if (!isRecord(input)) return null;
    const { type } = input;
    if (type === 'buy' || type === 'flip' || type === 'withdraw' || type === 'finish' || type === 'next') return { type };
    if (type === 'harvest') {
      const field = cell(input.field, 3);
      return field === null ? null : { type, field };
    }
    if (type === 'plant') {
      const [card, field] = [cell(input.card, 1_000_000_000), cell(input.field, 3)];
      return card === null || field === null ? null : { type, card, field };
    }
    if (type === 'accept') {
      const offer = cell(input.offer, 1_000_000);
      return offer === null ? null : { type, offer };
    }
    if (type !== 'offer' || !Array.isArray(input.give) || !Array.isArray(input.want)) return null;
    const give = input.give.map((n: unknown) => cell(n, 1_000_000_000));
    const want = input.want.map((n: unknown) => cell(n, BEANS.length));
    const fits = (list: (number | null)[]): list is number[] => list.length <= GIVE_MAX && !list.includes(null);
    if (!fits(give) || !fits(want) || new Set(give).size !== give.length || give.length + want.length === 0) return null;
    return { type, give, want };
  },
  move(old, id, move, ctx) {
    if (move.type === 'next') {
      if (old.phase !== 'done' || !players(ctx).some((p) => p.id === id)) return null;
      const again = begin(old.length, old.round + 1, ctx);
      return again && { state: again };
    }
    if (old.phase === 'done') return null;
    const state = copy(old);
    const seat = state.seats.find((s) => s.id === id);
    if (!seat) return null;
    const active = state.seats[state.turn] === seat;
    switch (move.type) {
      case 'harvest':
        // Zu zweit nur im eigenen Zug, außer man muss Platz für getauschte Bohnen schaffen.
        if (!mayHarvest(seat.fields, move.field) || (state.size === 2 && !active && seat.pending.length === 0)) return null;
        harvest(state, seat, move.field);
        return { state };
      case 'buy': {
        const price = fieldPrice(state.size);
        if (seat.fields.length > 2 || seat.coins < price) return null;
        seat.coins -= price;
        seat.fields.push(null);
        return { state };
      }
      case 'plant': {
        if (move.field >= seat.fields.length) return null;
        const waiting = seat.pending.findIndex((c) => c.id === move.card);
        const first = active && state.phase === 'plant' && state.planted < 2 && seat.hand[0]?.id === move.card;
        if (waiting < 0 && !first) return null;
        const card = waiting >= 0 ? seat.pending[waiting]! : seat.hand[0]!;
        const field = seat.fields[move.field];
        if (field && field.kind !== card.kind) return null;
        if (field) field.count++;
        else seat.fields[move.field] = { kind: card.kind, count: 1 };
        if (waiting >= 0) seat.pending.splice(waiting, 1);
        else {
          seat.hand.shift();
          state.planted++;
        }
        state.last = null;
        closeTurn(state, ctx);
        return { state };
      }
      case 'flip':
        if (!active || state.phase !== 'plant' || (state.planted === 0 && seat.hand.length > 0)) return null;
        for (let i = 0; i < 2; i++) {
          const card = draw(state, ctx);
          if (card) state.open.push(card);
        }
        state.phase = 'trade';
        state.last = null;
        return { state };
      case 'offer': {
        if (state.phase !== 'trade' || !holds(state, seat, move.give)) return null;
        state.offers = state.offers.filter((o) => o.from !== id);
        state.offers.push({ id: ++state.offered, from: id, give: move.give, want: move.want });
        return { state };
      }
      case 'withdraw':
        if (!state.offers.some((o) => o.from === id)) return null;
        state.offers = state.offers.filter((o) => o.from !== id);
        return { state };
      case 'accept': {
        const offer = state.offers.find((o) => o.id === move.offer);
        if (state.phase !== 'trade' || !offer || !partner(state, offer, id)) return null;
        const giver = state.seats.find((s) => s.id === offer.from)!;
        const [given, back] = [holds(state, giver, offer.give), find(state, seat, offer.want)];
        if (!given || !back) return null;
        take(state, giver, given);
        take(state, seat, back);
        seat.pending.push(...given);
        giver.pending.push(...back);
        state.offers = state.offers.filter((o) => o !== offer);
        tidy(state);
        return { state };
      }
      case 'finish':
        if (!active || state.phase !== 'trade') return null;
        seat.pending.push(...state.open);
        state.open = [];
        state.offers = [];
        state.phase = 'lay';
        closeTurn(state, ctx);
        return { state };
    }
  },
  sync(old, ctx) {
    if (old.phase === 'done') return { state: old };
    const here = new Set(players(ctx).map((p) => p.id));
    if (old.seats.every((s) => here.has(s.id))) return { state: old };
    const state = copy(old);
    const active = state.seats[state.turn]!;
    // Wer als Nächstes dran wäre, falls die aktive Person geht.
    const order = [...state.seats.slice(state.turn + 1), ...state.seats.slice(0, state.turn)];
    for (const seat of state.seats) {
      if (here.has(seat.id)) continue;
      state.discard.push(...seat.hand, ...seat.pending);
    }
    state.seats = state.seats.filter((s) => here.has(s.id));
    if (state.seats.length < 2) {
      finish(state);
      return { state };
    }
    if (here.has(active.id)) {
      state.turn = state.seats.indexOf(active);
      tidy(state);
      closeTurn(state, ctx);
    } else {
      state.discard.push(...state.open);
      state.open = [];
      state.offers = [];
      const next = order.find((s) => here.has(s.id))!;
      state.turn = (state.seats.indexOf(next) + state.seats.length - 1) % state.seats.length;
      nextTurn(state);
    }
    return { state };
  },
  key: (state) => `${state.round}:${state.step}:${state.phase}`,
  wakeAt: () => null,
  wake: (state) => ({ state }),
  view(state, viewer) {
    const mine = state.seats.find((s) => s.id === viewer);
    const kindOf = (seat: BeanSeat, ids: number[]) => (holds(state, seat, ids) ?? []).map((c) => c.kind);
    const best = Math.max(...state.seats.map((s) => s.coins));
    return {
      phase: state.phase,
      round: state.round,
      turn: state.phase === 'done' ? null : state.seats[state.turn]!.id,
      planted: state.planted,
      kinds: beanKinds(state.size),
      price: fieldPrice(state.size),
      duel: state.size === 2,
      deck: state.deck.length,
      left: state.length - state.emptied,
      open: state.open,
      seats: state.seats.map((s) => ({ id: s.id, coins: s.coins, cards: s.hand.length, fields: s.fields, pending: s.pending.map((c) => c.kind) })),
      hand: mine?.hand ?? [],
      pending: mine?.pending ?? [],
      offers: state.offers.map((o) => {
        const giver = state.seats.find((s) => s.id === o.from)!;
        const can = mine !== undefined && partner(state, o, viewer);
        return { id: o.id, from: o.from, give: kindOf(giver, o.give), want: o.want, forYou: can, possible: can && find(state, mine, o.want) !== null };
      }),
      last: state.last,
      winners: state.phase === 'done' ? state.seats.filter((s) => s.coins === best).map((s) => s.id) : [],
    };
  },
};
