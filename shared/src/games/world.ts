import type { CardSign, Mission, WorldMove, WorldView } from '../views.ts';
import { CONTINENT_IDS, CONTINENTS, LANDS, neighbours, reachable, type ContinentId, type LandId } from '../worldmap.ts';
import { shuffle } from './cards.ts';
import { copy, isRecord, type Ctx, type GameModule, type Step } from './module.ts';

interface Options {
  missions: boolean;
}
interface Seat {
  id: string;
  cards: CardSign[];
  mission: Mission;
  out: boolean;
}
export interface WorldState extends Options {
  phase: WorldView['phase'];
  step: number;
  seats: Seat[];
  lands: WorldView['lands'];
  /** Platz, der am Zug ist. */
  turn: number;
  toPlace: number;
  occupy: WorldView['occupy'];
  battle: WorldView['battle'];
  /** In diesem Zug etwas erobert: gibt am Ende eine Karte. */
  conquered: boolean;
  deck: CardSign[];
  used: CardSign[];
  trades: number;
  result: WorldView['result'];
}

/** Startzahlen pro Person, je nach Anzahl der Personen. */
const TROOPS: Record<number, number> = { 3: 26, 4: 22, 5: 18, 6: 15 };
const GOALS: Record<number, { many: number; strong: number }> = {
  3: { many: 19, strong: 16 },
  4: { many: 17, strong: 14 },
  5: { many: 16, strong: 13 },
  6: { many: 15, strong: 12 },
};
const PAIRS: [ContinentId, ContinentId][] = [
  ['northamerica', 'africa'],
  ['northamerica', 'europe'],
  ['asia', 'southamerica'],
  ['asia', 'oceania'],
  ['europe', 'africa'],
  ['northamerica', 'southamerica'],
];
const TRADES = [4, 6, 8, 10, 12, 15];
/** Ab so vielen Karten muss man tauschen. */
const CARD_LIMIT = 5;

const isLand = (v: unknown): v is LandId => LANDS.includes(v as LandId);
const owned = (state: WorldState, seat: number): LandId[] => LANDS.filter((id) => state.lands[id].seat === seat);
const tradeValue = (trades: number): number => TRADES[trades] ?? 15 + (trades - TRADES.length + 1) * 5;

export function income(state: Pick<WorldState, 'lands'>, seat: number): number {
  const mine = LANDS.filter((id) => state.lands[id].seat === seat);
  const bonus = CONTINENT_IDS.filter((c) => CONTINENTS[c].lands.every((id) => state.lands[id].seat === seat));
  return Math.max(3, Math.floor(mine.length / 3)) + bonus.reduce((n, c) => n + CONTINENTS[c].bonus, 0);
}

/** Drei gleiche oder drei verschiedene. Der Stern ersetzt jedes Zeichen und wird zuletzt genommen. */
export function findSet(cards: CardSign[]): CardSign[] | null {
  const signs = ['circle', 'square', 'triangle'] as const;
  const stars = cards.filter((c) => c === 'star').length;
  const count = (sign: CardSign) => cards.filter((c) => c === sign).length;
  const sets: CardSign[][] = [];
  for (const sign of signs) {
    const own = Math.min(3, count(sign));
    if (own + stars >= 3) sets.push([...Array<CardSign>(own).fill(sign), ...Array<CardSign>(3 - own).fill('star')]);
  }
  const kinds = signs.filter((s) => count(s) > 0);
  if (kinds.length + stars >= 3) sets.push([...kinds, ...Array<CardSign>(3 - kinds.length).fill('star')]);
  const cost = (set: CardSign[]) => set.filter((c) => c === 'star').length;
  return sets.sort((a, b) => cost(a) - cost(b))[0] ?? null;
}

function achieved(state: WorldState, seat: number): boolean {
  const { mission } = state.seats[seat]!;
  const mine = owned(state, seat);
  if (mission.type === 'world') return mine.length === LANDS.length;
  if (mission.type === 'lands') return mine.filter((id) => state.lands[id].troops >= mission.troops).length >= mission.lands;
  return mission.continents.every((c) => CONTINENTS[c].lands.every((id) => state.lands[id].seat === seat));
}

function finish(state: WorldState, winner: number | null, reason: 'mission' | 'left' | 'last'): void {
  // Ein gerade erobertes Gebiet darf nicht leer zurückbleiben.
  if (state.occupy) moveIn(state, state.occupy.min);
  const seat = winner === null ? null : state.seats[winner]!;
  state.phase = 'done';
  state.toPlace = 0;
  state.result = { winner: seat?.id ?? null, reason, mission: reason === 'mission' ? seat!.mission : null };
}

/** Nach jeder Handlung am eigenen Zug: Auftrag erfüllt oder niemand mehr übrig? */
function checkWin(state: WorldState): void {
  if (state.result) return;
  if (state.seats.filter((s) => !s.out).length === 1) finish(state, state.turn, 'last');
  else if (achieved(state, state.turn)) finish(state, state.turn, 'mission');
}

function beginTurn(state: WorldState): void {
  state.phase = 'place';
  state.toPlace = income(state, state.turn);
  state.conquered = false;
  state.occupy = null;
  // Der letzte Kampf gehört zum vorigen Zug.
  state.battle = null;
}

function nextTurn(state: WorldState): void {
  do state.turn = (state.turn + 1) % state.seats.length;
  while (state.seats[state.turn]!.out);
  beginTurn(state);
}

function drawCard(state: WorldState, ctx: Ctx): void {
  if (state.deck.length === 0) {
    state.deck = shuffle(state.used, ctx.random);
    state.used = [];
  }
  const card = state.deck.pop();
  if (card) state.seats[state.turn]!.cards.push(card);
}

function endTurn(state: WorldState, ctx: Ctx): void {
  if (state.conquered) drawCard(state, ctx);
  nextTurn(state);
}

const dice = (n: number, ctx: Ctx): number[] => Array.from({ length: n }, () => ctx.random(6) + 1).sort((a, b) => b - a);

function fight(state: WorldState, from: LandId, to: LandId, all: boolean, ctx: Ctx): void {
  const mine = state.lands[from];
  const theirs = state.lands[to];
  let attack: number[];
  do {
    attack = dice(Math.min(3, mine.troops - 1), ctx);
    const defend = dice(Math.min(2, theirs.troops), ctx);
    defend.forEach((d, i) => {
      const a = attack[i];
      if (a === undefined) return;
      if (a > d) theirs.troops--;
      else mine.troops--;
    });
    state.battle = { from, to, attack, defend, conquered: theirs.troops === 0 };
  } while (all && theirs.troops > 0 && mine.troops > 1);
  if (theirs.troops > 0) return;

  const loser = theirs.seat;
  theirs.seat = state.turn;
  state.conquered = true;
  if (loser !== null && owned(state, loser).length === 0) {
    const out = state.seats[loser]!;
    out.out = true;
    state.seats[state.turn]!.cards.push(...out.cards);
    out.cards = [];
  }
  // Mindestens so viele Truppen rücken ein, wie zuletzt gewürfelt haben.
  const min = Math.min(attack.length, mine.troops - 1);
  state.occupy = { from, to, min, max: mine.troops - 1 };
  state.phase = 'occupy';
  if (state.occupy.min === state.occupy.max) moveIn(state, min);
}

function moveIn(state: WorldState, count: number): void {
  const { from, to } = state.occupy!;
  state.lands[from].troops -= count;
  state.lands[to].troops += count;
  state.occupy = null;
  state.phase = 'attack';
}

export const world: GameModule<WorldState, WorldMove, Options, WorldView> = {
  parseOptions: (input) => (isRecord(input) && typeof input.missions === 'boolean' ? { missions: input.missions } : null),

  start({ missions }, ctx) {
    const players = shuffle(
      ctx.seats.filter((s) => s.role === 'player' && s.connected).map((s) => s.id),
      ctx.random,
    );
    const n = players.length;
    const goals = GOALS[n];
    if (!goals) return null;
    const tasks = shuffle<Mission>(
      [
        ...PAIRS.map((continents): Mission => ({ type: 'continents', continents })),
        { type: 'lands', lands: goals.many, troops: 1 },
        { type: 'lands', lands: goals.strong, troops: 2 },
      ],
      ctx.random,
    );
    const lands = {} as WorldState['lands'];
    shuffle([...LANDS], ctx.random).forEach((id, i) => (lands[id] = { seat: i % n, troops: 1 }));
    const state: WorldState = {
      missions,
      phase: 'place',
      step: 0,
      seats: players.map((id, i) => ({ id, cards: [], mission: missions ? tasks[i]! : { type: 'world' }, out: false })),
      lands,
      turn: 0,
      toPlace: 0,
      occupy: null,
      battle: null,
      conquered: false,
      deck: shuffle<CardSign>(
        [...(['circle', 'square', 'triangle'] as const).flatMap((s) => Array<CardSign>(10).fill(s)), 'star', 'star'],
        ctx.random,
      ),
      used: [],
      trades: 0,
      result: null,
    };
    players.forEach((_, seat) => {
      const mine = owned(state, seat);
      for (let i = mine.length; i < TROOPS[n]!; i++) lands[mine[ctx.random(mine.length)]!].troops++;
    });
    beginTurn(state);
    return { state };
  },

  parseMove(input) {
    if (!isRecord(input)) return null;
    const { type, from, to, count, land } = input;
    if (type === 'trade' || type === 'endAttack' || type === 'endTurn' || type === 'rematch') return { type };
    if (type === 'attack') {
      return isLand(from) && isLand(to) && typeof input.all === 'boolean' ? { type, from, to, all: input.all } : null;
    }
    if (!Number.isSafeInteger(count) || (count as number) < 1) return null;
    const n = count as number;
    if (type === 'occupy') return { type, count: n };
    if (type === 'place') return isLand(land) ? { type, land, count: n } : null;
    return type === 'move' && isLand(from) && isLand(to) ? { type, from, to, count: n } : null;
  },

  move(old, id, move, ctx) {
    if (move.type === 'rematch') {
      if (!old.result || !ctx.seats.some((s) => s.id === id && s.role === 'player')) return null;
      const next = world.start({ missions: old.missions }, ctx);
      return next && { state: { ...next.state, step: old.step + 1 } };
    }
    if (old.result || old.seats[old.turn]!.id !== id) return null;
    const state = copy(old);
    const { lands, turn } = state;
    const seat = state.seats[turn]!;
    state.step++;

    switch (move.type) {
      case 'trade': {
        const set = state.phase === 'place' ? findSet(seat.cards) : null;
        if (!set) return null;
        for (const card of set) seat.cards.splice(seat.cards.indexOf(card), 1);
        state.used.push(...set);
        state.toPlace += tradeValue(state.trades++);
        return { state };
      }
      case 'place':
        if (state.phase !== 'place' || seat.cards.length >= CARD_LIMIT) return null;
        if (lands[move.land].seat !== turn || move.count > state.toPlace) return null;
        lands[move.land].troops += move.count;
        state.toPlace -= move.count;
        if (state.toPlace === 0) state.phase = 'attack';
        break;
      case 'attack':
        if (state.phase !== 'attack' || !neighbours(move.from).includes(move.to)) return null;
        if (lands[move.from].seat !== turn || lands[move.to].seat === turn || lands[move.from].troops < 2) return null;
        fight(state, move.from, move.to, move.all, ctx);
        break;
      case 'occupy':
        if (state.phase !== 'occupy' || move.count < state.occupy!.min || move.count > state.occupy!.max) return null;
        moveIn(state, move.count);
        break;
      case 'endAttack':
        if (state.phase !== 'attack') return null;
        state.phase = 'move';
        return { state };
      case 'move':
        if (state.phase !== 'move' || lands[move.from].seat !== turn || move.count >= lands[move.from].troops) return null;
        if (!reachable(move.from, (l) => lands[l].seat === turn).includes(move.to)) return null;
        lands[move.from].troops -= move.count;
        lands[move.to].troops += move.count;
        checkWin(state);
        if (!state.result) endTurn(state, ctx);
        return { state };
      case 'endTurn':
        if (state.phase !== 'move') return null;
        endTurn(state, ctx);
        return { state };
    }
    checkWin(state);
    return { state };
  },

  /** Wer geht, dessen Gebiete werden neutral. Sie verteidigen sich, greifen aber nie an. */
  sync(old, ctx): Step<WorldState> {
    const here = new Set(ctx.seats.map((s) => s.id));
    if (old.result || old.seats.every((s) => s.out || here.has(s.id))) return { state: old };
    const state = copy(old);
    state.step++;
    state.seats.forEach((seat, i) => {
      if (seat.out || here.has(seat.id)) return;
      // Ein gerade erobertes Gebiet darf nicht leer zurückbleiben.
      if (state.turn === i && state.occupy) moveIn(state, state.occupy.min);
      seat.out = true;
      state.used.push(...seat.cards);
      seat.cards = [];
      for (const id of owned(state, i)) state.lands[id].seat = null;
    });
    const left = state.seats.flatMap((s, i) => (s.out ? [] : [i]));
    if (left.length < 2) finish(state, left[0] ?? null, 'left');
    else if (state.seats[state.turn]!.out) nextTurn(state);
    return { state };
  },

  key: (state) => String(state.step),
  wakeAt: () => null,
  wake: (state) => ({ state }),

  view(state, viewer) {
    const index = state.seats.findIndex((s) => s.id === viewer);
    const mine = state.seats[index];
    const placing = state.phase === 'place' && index === state.turn;
    return {
      phase: state.phase,
      seats: state.seats.map(({ id, cards, out }, i) => {
        const own = owned(state, i);
        return { id, lands: own.length, troops: own.reduce((n, l) => n + state.lands[l].troops, 0), cards: cards.length, out };
      }),
      lands: state.lands,
      turn: state.result ? null : state.seats[state.turn]!.id,
      toPlace: state.toPlace,
      occupy: state.occupy,
      battle: state.battle,
      cards: mine?.cards ?? [],
      tradeFor: placing && findSet(mine!.cards) ? tradeValue(state.trades) : null,
      mustTrade: placing && mine!.cards.length >= CARD_LIMIT,
      mission: mine?.mission ?? null,
      result: state.result,
    };
  },
};
