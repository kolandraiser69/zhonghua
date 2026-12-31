import {
  BAIL, cityRent, EVENTS, groupOf, HOTEL, housePrice, JAIL, LOTS, pledgeOf, priceOf, redeemOf, START_BONUS, START_CASH, stationRent, STREET_ROUNDS, STREETS_MAX, TAX, worksRent,
} from '../streets.ts';
import type { StreetsDeal, StreetsMove, StreetsView } from '../views.ts';
import { cell } from './duel.ts';
import { copy, isRecord, type Ctx, type GameModule } from './module.ts';

interface StreetSeat {
  id: string;
  /** Farbe und Form, bleibt gleich, auch wenn andere gehen. */
  token: number;
  cash: number;
  at: number;
  /** 0 frei, sonst der wievielte Versuch im Gefängnis ansteht. */
  jail: number;
  out: boolean;
}
interface Deed {
  owner: string;
  houses: number;
  pledged: boolean;
}
export interface StreetsState {
  limit: number;
  game: number;
  phase: StreetsView['phase'];
  round: number;
  step: number;
  turn: number;
  seats: StreetSeat[];
  deeds: Record<number, Deed>;
  dice: [number, number] | null;
  rolls: number;
  doubles: number;
  again: boolean;
  debt: { to: string | null; amount: number } | null;
  bids: Record<string, number>;
  offers: { id: number; from: string; to: string; give: StreetsDeal; want: StreetsDeal }[];
  offered: number;
  log: StreetsView['log'];
}

const CASH_MAX = 100_000;
const players = (ctx: Ctx) => ctx.seats.filter((s) => s.role === 'player');
const alive = (state: StreetsState) => state.seats.filter((s) => !s.out);
const active = (state: StreetsState): StreetSeat => state.seats[state.turn]!;

function note(state: StreetsState, entry: Omit<StreetsView['log'][number], 'n'>): void {
  state.log = [...state.log, { n: (state.log.at(-1)?.n ?? 0) + 1, ...entry }].slice(-8);
}

function begin(limit: number, game: number, ctx: Ctx): StreetsState | null {
  const ids = players(ctx).map((p) => p.id);
  if (ids.length < 2 || ids.length > STREETS_MAX) return null;
  return {
    limit, game, phase: 'roll', round: 1, step: 0, turn: ctx.random(ids.length),
    seats: ids.map((id, token) => ({ id, token, cash: START_CASH, at: 0, jail: 0, out: false })),
    deeds: {}, dice: null, rolls: 0, doubles: 0, again: false, debt: null, bids: {}, offers: [], offered: 0, log: [],
  };
}

export const worth = (state: StreetsState, id: string): number =>
  Object.entries(state.deeds).reduce(
    (sum, [at, deed]) => (deed.owner !== id ? sum : sum + (deed.pledged ? pledgeOf(+at) : priceOf(+at)) + deed.houses * housePrice(+at)),
    state.seats.find((s) => s.id === id)?.cash ?? 0,
  );

const ownsAll = (state: StreetsState, at: number, id: string): boolean => groupOf(at).every((i) => state.deeds[i]?.owner === id);

export function rentAt(state: StreetsState, at: number, dice: number): number {
  const deed = state.deeds[at];
  const lot = LOTS[at]!;
  if (!deed || deed.pledged) return 0;
  if (lot.type === 'city') return cityRent(at, deed.houses, ownsAll(state, at, deed.owner));
  const owned = groupOf(at).filter((i) => state.deeds[i]?.owner === deed.owner).length;
  return lot.type === 'station' ? stationRent(owned) : worksRent(owned, dice);
}

/** Nach allem, was das Feld ausgelöst hat: noch einmal würfeln oder den Zug beenden. */
function resolved(state: StreetsState): void {
  if (state.phase === 'done') return;
  state.phase = state.again ? 'roll' : 'end';
  state.step++;
}

/** Zahlt sofort, wenn das Geld reicht. Sonst muss erst etwas zu Geld werden. */
function pay(state: StreetsState, amount: number, to: string | null): void {
  const seat = active(state);
  if (seat.cash < amount) {
    state.debt = { to, amount };
    state.phase = 'debt';
    state.step++;
    return;
  }
  seat.cash -= amount;
  const other = state.seats.find((s) => s.id === to);
  if (other) other.cash += amount;
  state.debt = null;
  resolved(state);
}
function settle(state: StreetsState): void {
  if (state.phase === 'debt' && state.debt && active(state).cash >= state.debt.amount) pay(state, state.debt.amount, state.debt.to);
}

function jail(state: StreetsState, seat: StreetSeat): void {
  seat.at = JAIL;
  seat.jail = 1;
  state.again = false;
  note(state, { id: seat.id, type: 'jail' });
  resolved(state);
}

function go(state: StreetsState, seat: StreetSeat, to: number, ctx: Ctx): void {
  if (to < seat.at) {
    seat.cash += START_BONUS;
    note(state, { id: seat.id, type: 'start', amount: START_BONUS });
  }
  seat.at = to;
  land(state, ctx);
}

function land(state: StreetsState, ctx: Ctx): void {
  const seat = active(state);
  const lot = LOTS[seat.at]!;
  const deed = state.deeds[seat.at];
  if (lot.type === 'toJail') return jail(state, seat);
  if (lot.type === 'tax') {
    note(state, { id: seat.id, type: 'tax', amount: TAX });
    return pay(state, TAX, null);
  }
  if (lot.type === 'event') return happen(state, seat, ctx.random(EVENTS.length), ctx);
  if (!('price' in lot)) return resolved(state);
  if (!deed) {
    state.phase = 'buy';
    state.step++;
    return;
  }
  const rent = deed.owner === seat.id ? 0 : rentAt(state, seat.at, state.dice ? state.dice[0] + state.dice[1] : 7);
  if (rent === 0) return resolved(state);
  note(state, { id: seat.id, type: 'rent', amount: rent, to: deed.owner, at: seat.at });
  pay(state, rent, deed.owner);
}

export function happen(state: StreetsState, seat: StreetSeat, index: number, ctx: Ctx): void {
  const event = EVENTS[index]!;
  const others = alive(state).filter((s) => s !== seat);
  let amount = 'amount' in event ? event.amount : 0;
  if (event.type === 'repairs') {
    for (const deed of Object.values(state.deeds)) if (deed.owner === seat.id) amount -= deed.houses === HOTEL ? event.hotel : deed.houses * event.house;
  }
  note(state, { id: seat.id, type: 'event', event: index, amount: Math.abs(amount) });
  switch (event.type) {
    case 'cash':
    case 'repairs':
      if (amount < 0) return pay(state, -amount, null);
      seat.cash += amount;
      return resolved(state);
    case 'each':
      // Wer weniger hat, zahlt, was da ist. Verschuldet wird dabei niemand außer der Person am Zug.
      if (amount > 0) {
        for (const other of others) {
          const part = Math.min(amount, other.cash);
          other.cash -= part;
          seat.cash += part;
        }
        return resolved(state);
      }
      if (seat.cash < -amount * others.length) return pay(state, -amount * others.length, null);
      for (const other of others) other.cash -= amount;
      seat.cash += amount * others.length;
      return resolved(state);
    case 'go':
      return go(state, seat, event.to, ctx);
    case 'station': {
      const stations = groupOf(4);
      return go(state, seat, stations.find((at) => at > seat.at) ?? stations[0]!, ctx);
    }
    case 'back':
      seat.at = (seat.at + LOTS.length - 3) % LOTS.length;
      return land(state, ctx);
    case 'jail':
      return jail(state, seat);
  }
}

function richest(state: StreetsState): void {
  state.phase = 'done';
  state.offers = [];
  state.debt = null;
  state.step++;
}

function nextTurn(state: StreetsState): void {
  if (alive(state).length < 2) return richest(state);
  const before = state.turn;
  do state.turn = (state.turn + 1) % state.seats.length;
  while (active(state).out);
  if (state.turn <= before) {
    if (state.limit > 0 && state.round >= state.limit) return richest(state);
    state.round++;
  }
  Object.assign(state, { phase: 'roll', doubles: 0, again: false, debt: null, bids: {} });
  state.step++;
}

/** Häuser gehen zum halben Preis zurück. Der Rest an den Gläubiger, sonst wird alles wieder frei. */
function bankrupt(state: StreetsState, seat: StreetSeat, to: string | null): void {
  const heir = state.seats.find((s) => s.id === to && !s.out);
  for (const [at, deed] of Object.entries(state.deeds)) {
    if (deed.owner !== seat.id) continue;
    seat.cash += (deed.houses * housePrice(+at)) / 2;
    if (heir) state.deeds[+at] = { ...deed, owner: heir.id, houses: 0 };
    else delete state.deeds[+at];
  }
  if (heir) heir.cash += seat.cash;
  seat.cash = 0;
  seat.out = true;
  state.offers = state.offers.filter((o) => o.from !== seat.id && o.to !== seat.id);
  delete state.bids[seat.id];
}

/** Geheime Gebote, einmal pro Person. Bei Gleichstand entscheidet das Los. */
function closeAuction(state: StreetsState, ctx: Ctx): void {
  if (state.phase !== 'auction' || alive(state).some((s) => !(s.id in state.bids))) return;
  const top = Math.max(...Object.values(state.bids));
  const { at } = active(state);
  if (top > 0) {
    const best = alive(state).filter((s) => state.bids[s.id] === top);
    const winner = best[ctx.random(best.length)]!;
    winner.cash -= top;
    state.deeds[at] = { owner: winner.id, houses: 0, pledged: false };
    note(state, { id: winner.id, type: 'won', amount: top, at });
  } else note(state, { id: active(state).id, type: 'unsold', at });
  state.bids = {};
  resolved(state);
}

const free = (state: StreetsState, at: number): boolean => groupOf(at).every((i) => !state.deeds[i]?.houses);
const covers = (state: StreetsState, id: string, deal: StreetsDeal): boolean =>
  (state.seats.find((s) => s.id === id)?.cash ?? 0) >= deal.cash && deal.lots.every((at) => state.deeds[at]?.owner === id && free(state, at));
const tidy = (state: StreetsState): void => {
  state.offers = state.offers.filter((o) => covers(state, o.from, o.give) && o.want.lots.every((at) => state.deeds[at]?.owner === o.to && free(state, at)));
};

function readDeal(input: unknown): StreetsDeal | null {
  if (!isRecord(input) || !Array.isArray(input.lots) || input.lots.length > LOTS.length) return null;
  const cash = cell(input.cash, CASH_MAX);
  const lots = input.lots.map((n: unknown) => cell(n, LOTS.length));
  return cash === null || lots.includes(null) || new Set(lots).size !== lots.length ? null : { cash, lots: lots as number[] };
}

/** Bauen, verkaufen, beleihen, auslösen. */
function manage(state: StreetsState, seat: StreetSeat, type: 'build' | 'sell' | 'pledge' | 'redeem', at: number): boolean {
  const deed = state.deeds[at];
  if (!deed || deed.owner !== seat.id) return false;
  const group = groupOf(at).map((i) => state.deeds[i]);
  const houses = group.map((d) => d?.houses ?? 0);
  if (type === 'build') {
    const price = housePrice(at);
    if (price === 0 || seat.cash < price || deed.houses >= HOTEL || !ownsAll(state, at, seat.id) || group.some((d) => d!.pledged)) return false;
    // Gleichmäßig bauen: Kein Haus Vorsprung vor den anderen.
    if (deed.houses > Math.min(...houses)) return false;
    seat.cash -= price;
    deed.houses++;
  } else if (type === 'sell') {
    if (deed.houses === 0 || deed.houses < Math.max(...houses)) return false;
    deed.houses--;
    seat.cash += housePrice(at) / 2;
  } else if (type === 'pledge') {
    if (deed.pledged || !free(state, at)) return false;
    deed.pledged = true;
    seat.cash += pledgeOf(at);
  } else {
    if (!deed.pledged || seat.cash < redeemOf(at)) return false;
    deed.pledged = false;
    seat.cash -= redeemOf(at);
  }
  return true;
}

export const streets: GameModule<StreetsState, StreetsMove, { rounds: number }, StreetsView> = {
  parseOptions(input) {
    const rounds = isRecord(input) ? STREET_ROUNDS.find((n) => n === input.rounds) : undefined;
    return rounds === undefined ? null : { rounds };
  },
  start({ rounds }, ctx) {
    const state = begin(rounds, 1, ctx);
    return state && { state };
  },
  parseMove(input) {
    if (!isRecord(input)) return null;
    const { type } = input;
    if (type === 'roll' || type === 'bail' || type === 'buy' || type === 'pass' || type === 'finish' || type === 'bankrupt' || type === 'next') return { type };
    if (type === 'build' || type === 'sell' || type === 'pledge' || type === 'redeem') {
      const at = cell(input.at, LOTS.length);
      return at === null ? null : { type, at };
    }
    if (type === 'bid') {
      const amount = cell(input.amount, CASH_MAX);
      return amount === null ? null : { type, amount };
    }
    if (type === 'accept' || type === 'decline') {
      const offer = cell(input.offer, 1_000_000);
      return offer === null ? null : { type, offer };
    }
    if (type !== 'offer' || typeof input.to !== 'string') return null;
    const [give, want] = [readDeal(input.give), readDeal(input.want)];
    if (!give || !want || give.cash + give.lots.length + want.cash + want.lots.length === 0) return null;
    return { type, to: input.to, give, want };
  },
  move(old, id, move, ctx) {
    if (move.type === 'next') {
      if (old.phase !== 'done' || !players(ctx).some((p) => p.id === id)) return null;
      const again = begin(old.limit, old.game + 1, ctx);
      return again && { state: again };
    }
    if (old.phase === 'done') return null;
    const state = copy(old);
    const seat = state.seats.find((s) => s.id === id);
    if (!seat || seat.out) return null;
    const mine = active(state) === seat;
    switch (move.type) {
      case 'bid':
        if (state.phase !== 'auction' || id in state.bids || move.amount > seat.cash) return null;
        state.bids[id] = move.amount;
        closeAuction(state, ctx);
        return { state };
      case 'offer': {
        if (state.phase === 'auction' || move.to === id || !alive(state).some((s) => s.id === move.to)) return null;
        // Gehandelt wird mit der Person am Zug, sonst redet jeder mit jedem durcheinander.
        if (!mine && move.to !== active(state).id) return null;
        if (!covers(state, id, move.give) || !move.want.lots.every((at) => state.deeds[at]?.owner === move.to && free(state, at))) return null;
        state.offers = state.offers.filter((o) => o.from !== id);
        state.offers.push({ id: ++state.offered, from: id, to: move.to, give: move.give, want: move.want });
        return { state };
      }
      case 'decline':
        if (!state.offers.some((o) => o.id === move.offer && (o.from === id || o.to === id))) return null;
        state.offers = state.offers.filter((o) => o.id !== move.offer);
        return { state };
      case 'accept': {
        const offer = state.offers.find((o) => o.id === move.offer && o.to === id);
        if (!offer || state.phase === 'auction' || !covers(state, offer.from, offer.give) || !covers(state, id, offer.want)) return null;
        const from = state.seats.find((s) => s.id === offer.from)!;
        from.cash += offer.want.cash - offer.give.cash;
        seat.cash += offer.give.cash - offer.want.cash;
        for (const at of offer.give.lots) state.deeds[at]!.owner = id;
        for (const at of offer.want.lots) state.deeds[at]!.owner = from.id;
        state.offers = state.offers.filter((o) => o !== offer);
        note(state, { id: from.id, type: 'deal', to: id });
        tidy(state);
        settle(state);
        return { state };
      }
    }
    if (!mine) return null;
    switch (move.type) {
      case 'roll': {
        if (state.phase !== 'roll') return null;
        const dice: [number, number] = [ctx.random(6) + 1, ctx.random(6) + 1];
        const same = dice[0] === dice[1];
        state.dice = dice;
        state.rolls++;
        state.offers = [];
        state.again = false;
        if (seat.jail > 0) {
          if (same) seat.jail = 0;
          else if (seat.jail < 3) {
            seat.jail++;
            resolved(state);
            return { state };
          } else {
            // Nach dem dritten Versuch kostet es. Wer nicht zahlen kann, zahlt, was da ist.
            seat.cash -= Math.min(seat.cash, BAIL);
            seat.jail = 0;
          }
        } else if (same) {
          state.doubles++;
          if (state.doubles === 3) {
            jail(state, seat);
            return { state };
          }
          state.again = true;
        }
        go(state, seat, (seat.at + dice[0] + dice[1]) % LOTS.length, ctx);
        return { state };
      }
      case 'bail':
        if (state.phase !== 'roll' || seat.jail === 0 || seat.cash < BAIL) return null;
        seat.cash -= BAIL;
        seat.jail = 0;
        state.step++;
        return { state };
      case 'buy': {
        const price = priceOf(seat.at);
        if (state.phase !== 'buy' || seat.cash < price) return null;
        seat.cash -= price;
        state.deeds[seat.at] = { owner: id, houses: 0, pledged: false };
        note(state, { id, type: 'bought', amount: price, at: seat.at });
        resolved(state);
        return { state };
      }
      case 'pass':
        if (state.phase !== 'buy') return null;
        state.phase = 'auction';
        state.offers = [];
        state.step++;
        return { state };
      case 'finish':
        if (state.phase !== 'end') return null;
        state.offers = [];
        nextTurn(state);
        return { state };
      case 'bankrupt': {
        if (state.phase !== 'debt' || !state.debt) return null;
        note(state, { id, type: 'bankrupt' });
        bankrupt(state, seat, state.debt.to);
        nextTurn(state);
        return { state };
      }
      default:
        if (state.phase === 'auction' || (state.phase === 'debt' && move.type !== 'sell' && move.type !== 'pledge')) return null;
        if (!manage(state, seat, move.type, move.at)) return null;
        tidy(state);
        settle(state);
        return { state };
    }
  },
  sync(old, ctx) {
    if (old.phase === 'done') return { state: old };
    const here = new Set(players(ctx).map((p) => p.id));
    if (old.seats.every((s) => s.out || here.has(s.id))) return { state: old };
    const state = copy(old);
    const left = active(state);
    for (const seat of alive(state)) if (!here.has(seat.id)) bankrupt(state, seat, null);
    if (alive(state).length < 2) richest(state);
    else if (left.out) nextTurn(state);
    else {
      if (state.debt?.to && !here.has(state.debt.to)) state.debt.to = null;
      closeAuction(state, ctx);
    }
    return { state };
  },
  key: (state) => `${state.game}:${state.step}`,
  wakeAt: () => null,
  wake: (state) => ({ state }),
  view(state, viewer) {
    const best = Math.max(...alive(state).map((s) => worth(state, s.id)), 0);
    return {
      phase: state.phase,
      round: state.round,
      limit: state.limit,
      turn: state.phase === 'done' ? null : active(state).id,
      seats: state.seats.map((s) => ({ ...s, worth: worth(state, s.id), bid: s.id in state.bids })),
      deeds: Object.entries(state.deeds).map(([at, deed]) => ({ at: +at, ...deed })),
      dice: state.dice,
      rolls: state.rolls,
      again: state.again,
      debt: state.debt,
      yourBid: state.bids[viewer] ?? null,
      offers: state.offers,
      log: state.log,
      winners: state.phase === 'done' ? alive(state).filter((s) => worth(state, s.id) === best).map((s) => s.id) : [],
    };
  },
};
