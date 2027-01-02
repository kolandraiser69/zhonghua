import {
  houseCost, PABLO_COINS, PABLO_DECK, PABLO_FLEA, PABLO_GOALS, PABLO_HOUSES, PABLO_MAX, PABLO_MIN, PABLO_PRESS, PABLO_ROLES, PABLO_START,
  pabloIncome, pabloPoints, razeCost, type PabloHouse, type PabloMove, type PabloRole, type PabloView,
} from '../pablo.ts';
import { shuffle } from './cards.ts';
import { hereIds, without } from './cardtable.ts';
import { copy, isRecord, type Ctx, type GameModule } from './module.ts';

interface Options {
  goal: number;
}
interface Seat {
  id: string;
  hand: PabloHouse[];
  coins: number;
  row: PabloHouse[];
  roles: PabloRole[];
}
export interface PabloState extends Options {
  phase: PabloView['phase'];
  result: PabloView['result'];
  game: number;
  round: number;
  step: number;
  seats: Seat[];
  hat: string;
  /** Wer als Nächstes wählt oder weglegt. */
  steps: { id: string; drop: boolean }[];
  pool: PabloRole[];
  down: PabloRole[];
  open: PabloRole[];
  turn: string | null;
  role: PabloRole | null;
  called: PabloView['called'];
  silenced: PabloRole | null;
  robbed: PabloRole | null;
  first: string | null;
  deck: PabloHouse[];
  pile: PabloHouse[];
  took: boolean;
  built: number;
  paid: boolean;
  power: boolean;
  used: PabloHouse[];
  drawn: PabloHouse[] | null;
  said: PabloView['said'];
  winners: string[];
}

const ACTIVE: readonly PabloRole[] = ['shadow', 'thief', 'juggler', 'wrecker'];
const seatOf = (state: PabloState, id: string | null) => state.seats.find((s) => s.id === id);

function draw(state: PabloState, n: number, ctx: Ctx): PabloHouse[] {
  if (state.deck.length < n) {
    state.deck.push(...shuffle(state.pile, ctx.random));
    state.pile = [];
  }
  return state.deck.splice(0, n);
}

/** Rollen mischen und festlegen, wer wann wählt. Zu zweit und zu dritt spielt jede Person zwei Rollen. */
function draft(state: PabloState, ctx: Ctx): void {
  const n = state.seats.length;
  const roles = shuffle([...PABLO_ROLES], ctx.random);
  const open: PabloRole[] = [];
  // Der Patron liegt nie offen, sonst wandert der Hut nicht mehr.
  for (let i = n === 4 ? 2 : n === 5 ? 1 : 0; i > 0; i--) open.push(...roles.splice(roles.findIndex((r) => r !== 'patron'), 1));
  const at = Math.max(0, state.seats.findIndex((s) => s.id === state.hat));
  const ids = [...state.seats.slice(at), ...state.seats.slice(0, at)].map((s) => s.id);
  const [a, b] = ids as [string, string];
  const keep = (id: string) => ({ id, drop: false });
  const drop = (id: string) => ({ id, drop: true });
  for (const seat of state.seats) seat.roles = [];
  Object.assign(state, {
    phase: 'draft', open, down: roles.splice(0, 1), pool: roles, called: [], silenced: null, robbed: null, role: null, drawn: null,
    steps: n === 2 ? [keep(a), keep(b), drop(b), keep(a), drop(a), keep(b)] : n === 3 ? [...ids, ...ids].map(keep) : ids.map(keep),
  } satisfies Partial<PabloState>);
  ready(state);
}

function ready(state: PabloState): void {
  state.turn = state.steps[0]?.id ?? null;
  // Zu siebt wählt die letzte Person auch aus der verdeckten Rolle.
  if (state.seats.length === PABLO_MAX && state.steps.length === 1) state.pool.push(...state.down.splice(0));
}

/** Ruft die Rollen der Reihe nach auf. Wer ausgesetzt ist, meldet sich nicht, und niemand erfährt warum. */
function call(state: PabloState, ctx: Ctx): void {
  state.phase = 'play';
  state.turn = null;
  for (let i = state.called.length; i < PABLO_ROLES.length; i++) {
    const role = PABLO_ROLES[i]!;
    const seat = role === state.silenced ? undefined : state.seats.find((s) => s.roles.includes(role));
    state.called.push({ role, id: seat?.id ?? null });
    if (!seat) continue;
    Object.assign(state, { turn: seat.id, role, took: false, built: 0, paid: false, power: ACTIVE.includes(role), used: [], drawn: null } satisfies Partial<PabloState>);
    if (role === 'patron') state.hat = seat.id;
    if (role === state.robbed) {
      const thief = state.seats.find((s) => s.roles.includes('thief'));
      if (thief && thief !== seat) {
        state.said = { id: seat.id, what: 'robbed', n: seat.coins };
        thief.coins += seat.coins;
        seat.coins = 0;
      }
    }
    return;
  }
  // Der ausgesetzte Patron bekommt den Hut trotzdem, erst jetzt.
  if (state.silenced === 'patron') state.hat = state.seats.find((s) => s.roles.includes('patron'))?.id ?? state.hat;
  state.role = null;
  if (state.first) return finish(state);
  state.round++;
  draft(state, ctx);
}

const pointsOf = (state: PabloState, seat: Seat) => pabloPoints(seat.row, seat.coins, seat.hand.length, state.goal, state.first === seat.id);

function finish(state: PabloState): void {
  Object.assign(state, { phase: 'done', result: 'full', turn: null } satisfies Partial<PabloState>);
  const best = Math.max(...state.seats.map((s) => pointsOf(state, s).total));
  state.winners = state.seats.filter((s) => pointsOf(state, s).total === best).map((s) => s.id);
}

function begin(goal: number, game: number, order: string[], ctx: Ctx): PabloState | null {
  const here = hereIds(ctx, true);
  const ids = order.length === here.length && order.every((id) => here.includes(id)) ? order : here;
  if (ids.length < PABLO_MIN || ids.length > PABLO_MAX) return null;
  const deck = shuffle([...PABLO_DECK], ctx.random);
  const state: PabloState = {
    goal, phase: 'draft', result: null, game, round: 1, step: 0, hat: ids[ctx.random(ids.length)]!,
    seats: ids.map((id) => ({ id, hand: deck.splice(0, PABLO_START.cards), coins: PABLO_START.coins, row: [], roles: [] })),
    steps: [], pool: [], down: [], open: [], turn: null, role: null, called: [], silenced: null, robbed: null, first: null,
    deck, pile: [], took: false, built: 0, paid: false, power: false, used: [], drawn: null, said: null, winners: [],
  };
  draft(state, ctx);
  return state;
}

function collect(state: PabloState, seat: Seat): number {
  if (state.paid) return 0;
  state.paid = true;
  const n = pabloIncome(state.role!, seat.row);
  seat.coins += n;
  return n;
}

function taken(state: PabloState, seat: Seat, ctx: Ctx): void {
  state.took = true;
  state.drawn = null;
  if (state.role === 'trader') seat.coins++;
  if (state.role === 'builder') seat.hand.push(...draw(state, 2, ctx));
}

/** Was der Langfinger und der Schatten nennen dürfen. */
export const nameable = (by: PabloRole, silenced: PabloRole | null): PabloRole[] =>
  PABLO_ROLES.filter((role) => role !== 'shadow' && (by === 'shadow' || (role !== 'thief' && role !== silenced)));

/** Geschützt ist, wer fertig ist oder die Wirtin spielt, solange sie nicht aussetzt. */
const shielded = (state: PabloState, seat: Seat): boolean => seat.row.length >= state.goal || (seat.roles.includes('keeper') && state.silenced !== 'keeper');

function act(state: PabloState, seat: Seat, move: PabloMove, ctx: Ctx): boolean {
  const say = (said: Omit<NonNullable<PabloView['said']>, 'id'>) => (state.said = { id: seat.id, ...said });
  const has = (house: PabloHouse) => seat.row.includes(house);
  if (state.drawn) {
    if (move.type !== 'keep' || !state.drawn.includes(move.house)) return false;
    seat.hand.push(move.house);
    state.pile.push(...without(state.drawn, move.house));
    taken(state, seat, ctx);
    return true;
  }
  switch (move.type) {
    case 'coins':
      if (state.took) return false;
      seat.coins += PABLO_COINS;
      say({ what: 'coins', n: PABLO_COINS });
      taken(state, seat, ctx);
      return true;
    case 'cards': {
      if (state.took) return false;
      const cards = draw(state, has('lookout') ? 3 : 2, ctx);
      if (cards.length === 0) return false;
      say({ what: 'cards' });
      if (cards.length > 1 && !has('archive')) state.drawn = cards;
      else {
        seat.hand.push(...cards);
        taken(state, seat, ctx);
      }
      return true;
    }
    case 'income': {
      const n = pabloIncome(state.role!, seat.row);
      if (state.paid || n === 0) return false;
      collect(state, seat);
      say({ what: 'income', n });
      return true;
    }
    case 'build': {
      const { house } = move;
      const cost = houseCost(house);
      if (!state.took || state.built >= (state.role === 'builder' ? 3 : 1) || !seat.hand.includes(house) || has(house) || seat.coins < cost) return false;
      seat.coins -= cost;
      seat.hand = without(seat.hand, house);
      seat.row.push(house);
      state.built++;
      if (seat.row.length >= state.goal) state.first ??= seat.id;
      say({ what: 'build', house });
      return true;
    }
    case 'press':
      if (!has('press') || state.used.includes('press') || seat.coins < PABLO_PRESS.cost) return false;
      seat.coins -= PABLO_PRESS.cost;
      seat.hand.push(...draw(state, PABLO_PRESS.cards, ctx));
      state.used.push('press');
      say({ what: 'press' });
      return true;
    case 'flea':
      if (!has('flea') || state.used.includes('flea') || !seat.hand.includes(move.house)) return false;
      seat.hand = without(seat.hand, move.house);
      state.pile.push(move.house);
      seat.coins += PABLO_FLEA;
      state.used.push('flea');
      say({ what: 'flea', n: PABLO_FLEA });
      return true;
    case 'end': {
      if (!state.took) return false;
      // Vergessenes Einkommen kommt am Ende des Zugs von selbst.
      const n = collect(state, seat);
      if (n > 0) say({ what: 'income', n });
      call(state, ctx);
      return true;
    }
  }
  if (!state.power) return false;
  state.power = false;
  switch (move.type) {
    case 'name':
      if ((state.role !== 'shadow' && state.role !== 'thief') || !nameable(state.role, state.silenced).includes(move.role)) return false;
      if (state.role === 'shadow') state.silenced = move.role;
      else state.robbed = move.role;
      say({ what: state.role === 'shadow' ? 'silence' : 'rob', role: move.role });
      return true;
    case 'swap': {
      const other = seatOf(state, move.id);
      if (state.role !== 'juggler' || !other || other === seat) return false;
      [seat.hand, other.hand] = [other.hand, seat.hand];
      say({ what: 'swap', about: other.id });
      return true;
    }
    case 'redraw': {
      if (state.role !== 'juggler' || move.houses.length === 0) return false;
      for (const house of move.houses) {
        if (!seat.hand.includes(house)) return false;
        seat.hand = without(seat.hand, house);
      }
      const fresh = draw(state, move.houses.length, ctx);
      seat.hand.push(...fresh);
      state.pile.push(...move.houses);
      say({ what: 'redraw', n: move.houses.length });
      return true;
    }
    case 'raze': {
      const other = seatOf(state, move.id);
      const cost = razeCost(move.house);
      if (state.role !== 'wrecker' || !other || other === seat || !other.row.includes(move.house) || cost === null || seat.coins < cost || shielded(state, other)) return false;
      seat.coins -= cost;
      other.row = without(other.row, move.house);
      state.pile.push(move.house);
      say({ what: 'raze', house: move.house, about: other.id });
      return true;
    }
  }
  return false;
}

export const pablo: GameModule<PabloState, PabloMove, Options, PabloView> = {
  parseOptions(input) {
    const goal = isRecord(input) && PABLO_GOALS.find((n) => n === input.goal);
    return goal ? { goal } : null;
  },
  start({ goal }, ctx) {
    const state = begin(goal, 1, [], ctx);
    return state && { state };
  },
  parseMove(input) {
    if (!isRecord(input)) return null;
    const { type } = input;
    if (type === 'coins' || type === 'cards' || type === 'income' || type === 'press' || type === 'end' || type === 'next') return { type };
    const house = PABLO_HOUSES.find((h) => h === input.house);
    if (type === 'keep' || type === 'build' || type === 'flea') return house ? { type, house } : null;
    if (type === 'pick' || type === 'name') {
      const role = PABLO_ROLES.find((r) => r === input.role);
      return role ? { type, role } : null;
    }
    if (type === 'swap') return typeof input.id === 'string' ? { type, id: input.id } : null;
    if (type === 'raze') return typeof input.id === 'string' && house ? { type, id: input.id, house } : null;
    if (type !== 'redraw' || !Array.isArray(input.houses) || input.houses.length > PABLO_DECK.length) return null;
    const houses = input.houses.filter((h): h is PabloHouse => PABLO_HOUSES.includes(h as PabloHouse));
    return houses.length === input.houses.length ? { type, houses } : null;
  },
  move(old, id, move, ctx) {
    const state = copy(old);
    state.step++;
    state.said = null;
    if (move.type === 'next') {
      if (old.phase !== 'done' || !hereIds(ctx).includes(id)) return null;
      const next = begin(old.goal, old.game + 1, old.seats.map((s) => s.id), ctx);
      return next && { state: next };
    }
    const seat = seatOf(state, id);
    if (!seat || state.turn !== id) return null;
    if (state.phase === 'draft') {
      if (move.type !== 'pick' || !state.pool.includes(move.role)) return null;
      const { drop } = state.steps.shift()!;
      state.pool = without(state.pool, move.role);
      (drop ? state.down : seat.roles).push(move.role);
      if (state.steps.length > 0) ready(state);
      else {
        state.down.push(...state.pool.splice(0));
        call(state, ctx);
      }
      return { state };
    }
    return state.phase === 'play' && act(state, seat, move, ctx) ? { state } : null;
  },
  /** Wer geht, nimmt Häuser und Rollen mit. Wird gerade gewählt, beginnt die Wahl neu. */
  sync(old, ctx) {
    const here = hereIds(ctx);
    if (old.phase === 'done' || old.seats.every((s) => here.includes(s.id))) return { state: old };
    const state = copy(old);
    state.step++;
    state.said = null;
    const at = Math.max(0, state.seats.findIndex((s) => s.id === state.hat));
    const order = [...state.seats.slice(at), ...state.seats.slice(0, at)];
    for (const gone of state.seats.filter((s) => !here.includes(s.id))) state.pile.push(...gone.hand, ...gone.row);
    state.seats = state.seats.filter((s) => here.includes(s.id));
    if (state.seats.length < PABLO_MIN) return { state: { ...state, phase: 'done', result: 'left', turn: null, winners: [] } };
    state.hat = order.find((s) => here.includes(s.id))!.id;
    if (state.first && !here.includes(state.first)) state.first = state.seats.find((s) => s.row.length >= state.goal)?.id ?? null;
    if (state.phase === 'draft') draft(state, ctx);
    else if (!here.includes(state.turn!)) {
      state.pile.push(...(state.drawn ?? []));
      call(state, ctx);
    }
    return { state };
  },
  key: (state) => `${state.game}:${state.step}`,
  wakeAt: () => null,
  wake: (state) => ({ state }),
  view(state, viewer) {
    const done = state.phase === 'done';
    const mine = seatOf(state, viewer);
    const acting = seatOf(state, state.turn);
    const playing = state.phase === 'play' && acting !== undefined;
    const has = (house: PabloHouse) => playing && acting.row.includes(house) && !state.used.includes(house);
    const shown = (seat: Seat) => (done ? seat.roles : state.called.filter((c) => c.id === seat.id).map((c) => c.role));
    return {
      phase: state.phase, result: state.result, game: state.game, round: state.round, step: state.step, goal: state.goal,
      seats: state.seats.map((s) => ({ id: s.id, cards: s.hand.length, coins: s.coins, row: s.row, roles: shown(s), points: done ? pointsOf(state, s) : null })),
      hat: state.hat, turn: state.turn, role: state.role, open: state.open, called: state.called, silenced: state.silenced, robbed: state.robbed,
      first: state.first, deck: state.deck.length, took: state.took,
      builds: playing && state.took && !state.drawn ? (state.role === 'builder' ? 3 : 1) - state.built : 0,
      income: playing && !state.paid ? pabloIncome(state.role!, acting.row) : 0,
      power: playing && state.power,
      press: has('press'), flea: has('flea'),
      said: state.said, winners: state.winners,
      hand: mine?.hand ?? [],
      mine: mine?.roles ?? [],
      pool: state.phase === 'draft' && state.turn === viewer ? [...state.pool].sort((a, b) => PABLO_ROLES.indexOf(a) - PABLO_ROLES.indexOf(b)) : null,
      drop: state.phase === 'draft' && (state.steps[0]?.drop ?? false),
      drawn: playing && state.turn === viewer ? state.drawn : null,
    };
  },
};
