import {
  anyFit, BUILDING_ROW, cityLines, cityQuarters, emptyPurse, eraCard, ERA_IDS, filledCells, FIND_POINTS, GOODS_T, HOME_CORNERS, inventionCard, INVENTION_IDS, isBuilding, LAND_POINTS, LATE_POINTS, LOST_POINTS, MARKET_SIZE,
  NOTHING_POINTS, PATHS, PATH_STEPS, payFits, peopleCard, PEOPLE_IDS, pieceCells, pieceFits, THREAD_LENGTHS, THREAD_MAX, THREAD_MIN, THREAD_STEPS, threadMap, wonderAt,
  type CityPiece, type Purse, type ThreadBuilding, type ThreadCard, type ThreadCount, type ThreadEra, type ThreadFx, type ThreadInvention, type ThreadLand, type ThreadMove, type ThreadPath, type ThreadPeople,
  type ThreadSaid, type ThreadTask, type ThreadView, type ThreadWhen, type ThreadWonder,
} from '../thread.ts';
import { shuffle } from './cards.ts';
import { hereIds, without } from './cardtable.ts';
import { copy, isRecord, type Ctx, type GameModule } from './module.ts';

interface Options {
  length: number;
}
interface Seat {
  id: string;
  token: number;
  people: ThreadPeople | null;
  offer: ThreadPeople[];
  age: number;
  done: boolean;
  points: number;
  goods: Purse;
  paths: Record<ThreadPath, number>;
  built: Record<ThreadBuilding, number>;
  city: CityPiece[];
  inventions: ThreadInvention[];
  eras: (ThreadEra | null)[];
  hand: ThreadEra[];
  finds: number;
}
type Todo = ThreadFx | readonly ['wonder', ThreadWonder];
export interface ThreadState extends Options {
  phase: ThreadView['phase'];
  result: ThreadView['result'];
  game: number;
  step: number;
  /** Wie viele Plätze die Karte hat, auch wenn jemand geht. */
  size: number;
  seats: Seat[];
  turn: string | null;
  /** Was von diesem Zug noch offen ist, der Reihe nach. */
  todo: Todo[];
  lands: (ThreadLand & { hidden: ThreadLand['find'] })[];
  market: ThreadInvention[];
  stock: ThreadInvention[];
  deck: ThreadEra[];
  pile: ThreadEra[];
  wonders: ThreadView['wonders'];
  said: ThreadSaid | null;
  winners: string[];
}

const seatOf = (state: ThreadState, id: string | null) => state.seats.find((s) => s.id === id);
const near = (state: ThreadState, at: number) => threadMap(state.size).near[at]!;
const known = (land: ThreadLand) => land.find !== null;

/** Aufdecken geht neben allem, was schon bekannt ist, erobern nur neben eigenem Land. */
export const findable = (state: ThreadState): number[] => state.lands.flatMap((l, i) => (!known(l) && near(state, i).some((n) => known(state.lands[n]!)) ? [i] : []));
export const conquerable = (state: ThreadState, id: string): number[] =>
  state.lands.flatMap((l, i) => (known(l) && !l.safe && l.owner !== id && near(state, i).some((n) => state.lands[n]!.owner === id) ? [i] : []));

function count(state: ThreadState, seat: Seat, what: ThreadCount): number {
  if (what === 'lands') return state.lands.filter((l) => l.owner === seat.id).length;
  return what === 'lines' ? cityLines(filledCells(seat.city)) : what === 'finds' ? seat.finds : seat.inventions.length;
}

function drawCards(state: ThreadState, seat: Seat, n: number, ctx: Ctx): void {
  if (state.deck.length < n) state.deck.push(...shuffle(state.pile.splice(0), ctx.random));
  seat.hand.push(...state.deck.splice(0, n));
}

/** Karten, die gerade wirken: das Volk und das laufende Zeitalter. */
function active(seat: Seat): ThreadCard[] {
  const era = seat.eras.at(-1);
  return [...(seat.people ? [peopleCard(seat.people)] : []), ...(era && !seat.done ? [eraCard(era)] : [])];
}
const triggered = (seat: Seat, when: ThreadWhen): ThreadFx[] => active(seat).flatMap((c) => (c.on === when ? [...(c.fx ?? [])] : []));
const cheaper = (seat: Seat, path: ThreadPath): number => active(seat).filter((c) => c.cheap === path).length;

/** Einen Schritt gehen. Wer als Erstes ankommt, baut das Wunder, auch ohne Wirkung des Felds. */
function stepOn(state: ThreadState, seat: Seat, path: ThreadPath, effect: boolean): Todo[] {
  const at = seat.paths[path]++;
  const wonder = wonderAt(path, at);
  const todo: Todo[] = effect ? [...THREAD_STEPS[path][at]!] : [];
  if (wonder && !state.wonders[wonder]) {
    state.wonders[wonder] = seat.id;
    todo.push(['wonder', wonder], ...triggered(seat, 'wonder'));
  }
  return todo;
}

/** Was jetzt entschieden werden muss. `null`: nichts mehr möglich, dafür gibt es Punkte. */
function taskOf(state: ThreadState, seat: Seat, todo: Todo): ThreadTask | null {
  const [what, arg] = todo;
  if (what === 'any') return { kind: 'any' };
  if (what === 'find') return findable(state).length > 0 ? { kind: 'find' } : null;
  if (what === 'conquer') return conquerable(state, seat.id).length > 0 ? { kind: 'conquer' } : null;
  if (what === 'invent') return state.market.length > 0 ? { kind: 'invent' } : null;
  const piece = arg as ThreadBuilding | ThreadWonder;
  if (isBuilding(piece) && seat.built[piece] >= BUILDING_ROW[piece].length) return null;
  return anyFit(piece, filledCells(seat.city)) ? { kind: 'place', piece } : null;
}
const ASKS = new Set(['any', 'find', 'conquer', 'invent', 'build', 'wonder']);

/** Erledigt alles, was keine Entscheidung braucht. Ist nichts mehr offen, kommt die nächste Person. */
function run(state: ThreadState, ctx: Ctx): void {
  const seat = seatOf(state, state.turn)!;
  for (let first = state.todo[0]; first; first = state.todo[0]) {
    const [what, n] = first;
    if (ASKS.has(what)) {
      if (n !== 0 && taskOf(state, seat, first)) return;
      state.todo.shift();
      if (n !== 0) seat.points += NOTHING_POINTS;
      continue;
    }
    state.todo.shift();
    if (what === 'pts') seat.points += n as number;
    else if (what === 'per') seat.points += count(state, seat, n as ThreadCount) * (first[2] as number);
    else if (what === 'card') drawCards(state, seat, n as number, ctx);
    else if (what === 'roll') {
      const path = PATHS[ctx.random(PATHS.length)]!;
      state.said = { id: seat.id, what: 'roll', path };
      if (seat.paths[path] >= PATH_STEPS) seat.points += NOTHING_POINTS;
      else state.todo.unshift(...stepOn(state, seat, path, n === 1));
    } else seat.goods[what as keyof Purse] += n as number;
  }
  pass(state);
}

function pass(state: ThreadState): void {
  const at = state.seats.findIndex((s) => s.id === state.turn);
  const next = [...state.seats.slice(at + 1), ...state.seats.slice(0, at + 1)].find((s) => !s.done);
  if (next) state.turn = next.id;
  else finish(state);
}
function finish(state: ThreadState): void {
  const best = Math.max(...state.seats.map((s) => s.points));
  Object.assign(state, { phase: 'done', result: 'full', turn: null, todo: [], winners: state.seats.filter((s) => s.points === best).map((s) => s.id) } satisfies Partial<ThreadState>);
}

/** Ein bezahltes Stück der Aufgabe ist erledigt, der Rest bleibt stehen. */
function settle(state: ThreadState, more: readonly Todo[]): void {
  const [what, n] = state.todo.shift()!;
  if (typeof n === 'number' && n > 1) state.todo.unshift([what, n - 1] as unknown as Todo);
  state.todo.unshift(...more);
}

function begin(length: number, game: number, order: string[], ctx: Ctx): ThreadState | null {
  const here = hereIds(ctx, true);
  const ids = order.length === here.length && order.every((id) => here.includes(id)) ? order : shuffle(here, ctx.random);
  if (ids.length < THREAD_MIN || ids.length > THREAD_MAX) return null;
  const map = threadMap(ids.length);
  const finds = [...GOODS_T, 'pts'] as const;
  const hidden = shuffle(map.cells.map((_, i) => finds[i % finds.length]!), ctx.random);
  const lands: ThreadState['lands'] = hidden.map((find) => ({ find: null, owner: null, safe: false, hidden: find }));
  ids.forEach((id, i) => {
    const home = map.corners[HOME_CORNERS[ids.length]![i]!]!;
    lands[home] = { ...lands[home]!, find: lands[home]!.hidden, owner: id, safe: true };
    // Zwei Nachbarn am Rand sind von Anfang an bekannt, damit jede Person erobern kann.
    for (const n of map.near[home]!.filter((c) => map.near[c]!.length < 6)) lands[n] = { ...lands[n]!, find: lands[n]!.hidden };
  });
  const deck = shuffle([...ERA_IDS, ...ERA_IDS], ctx.random);
  const stock = shuffle([...INVENTION_IDS], ctx.random);
  const peoples = shuffle([...PEOPLE_IDS], ctx.random);
  return {
    length, phase: 'people', result: null, game, step: 0, size: ids.length, turn: null, todo: [], lands, market: stock.splice(0, MARKET_SIZE), stock,
    seats: ids.map((id, i) => ({
      id, token: i, people: null, offer: peoples.splice(0, 2), age: 1, done: false, points: i * LATE_POINTS, goods: { grain: 1, folk: 1, gold: 1, idea: 1 }, paths: { travel: 0, science: 0, craft: 0, might: 0 },
      built: { farm: 0, school: 0, market: 0, home: 0 }, city: [], inventions: [], eras: [], hand: deck.splice(0, 2), finds: 0,
    })),
    deck, pile: [], wonders: {}, said: null, winners: [],
  };
}

/** Was ein neues Zeitalter bringt, ohne die neue Karte. */
function income(seat: Seat): ThreadFx[] {
  return [
    ['per', 'lands', LAND_POINTS], ['per', 'lines', 1],
    ...GOODS_T.map((g) => [g, 1] as const),
    ...(Object.keys(BUILDING_ROW) as ThreadBuilding[]).flatMap((b) => BUILDING_ROW[b].slice(0, seat.built[b])),
    ...seat.inventions.flatMap((id) => [...(inventionCard(id).fx ?? [])]),
    ...(seat.people && peopleCard(seat.people).on === 'era' ? (peopleCard(seat.people).fx ?? []) : []),
  ];
}

function newAge(state: ThreadState, seat: Seat, card: ThreadEra | null): boolean {
  if (card === null ? seat.hand.length > 0 && seat.age < state.length : !seat.hand.includes(card) || seat.age >= state.length) return false;
  if (seat.age >= state.length) {
    // Am Ende zählen nur noch die Punkte.
    state.todo = income(seat).filter(([what]) => what === 'pts' || what === 'per');
    state.said = { id: seat.id, what: 'finish' };
    seat.done = true;
    return true;
  }
  const gain = income(seat);
  seat.age++;
  seat.eras.push(card);
  if (card) {
    seat.hand = without(seat.hand, card);
    state.pile.push(card);
  }
  state.todo = [...gain, ['card', 1], ...(card ? (eraCard(card).now ?? []) : [])];
  state.said = { id: seat.id, what: 'era', n: seat.age };
  return true;
}

function act(state: ThreadState, seat: Seat, move: ThreadMove): boolean {
  const say = (said: Omit<ThreadSaid, 'id'>) => (state.said = { id: seat.id, ...said });
  const first = state.todo[0];
  if (!first) {
    if (move.type === 'era') return newAge(state, seat, move.card);
    if (move.type !== 'step') return false;
    const at = seat.paths[move.path];
    if (at >= PATH_STEPS || !payFits(move.pay, seat.goods, move.path, at, cheaper(seat, move.path))) return false;
    for (const good of GOODS_T) seat.goods[good] -= move.pay[good];
    say({ what: 'step', path: move.path });
    state.todo = [...stepOn(state, seat, move.path, true), ...triggered(seat, move.path)];
    return true;
  }
  const task = taskOf(state, seat, first);
  if (!task) return false;
  switch (task.kind) {
    case 'any':
      if (move.type !== 'good') return false;
      seat.goods[move.good]++;
      settle(state, []);
      return true;
    case 'find': {
      if (move.type !== 'land' || !findable(state).includes(move.at)) return false;
      const land = state.lands[move.at]!;
      land.find = land.hidden;
      seat.finds++;
      say({ what: 'find' });
      settle(state, [land.find === 'pts' ? ['pts', FIND_POINTS] : [land.find!, 1], ...triggered(seat, 'find')]);
      return true;
    }
    case 'conquer': {
      if (move.type !== 'land' || !conquerable(state, seat.id).includes(move.at)) return false;
      const land = state.lands[move.at]!;
      const loser = seatOf(state, land.owner);
      if (loser) loser.points += LOST_POINTS;
      say(loser ? { what: 'took', about: loser.id } : { what: 'land' });
      land.owner = seat.id;
      land.safe = loser !== undefined;
      settle(state, [['pts', near(state, move.at).filter((n) => known(state.lands[n]!)).length], ...triggered(seat, 'land')]);
      return true;
    }
    case 'invent': {
      if (move.type !== 'invent' || !state.market.includes(move.invention)) return false;
      const at = state.market.indexOf(move.invention);
      state.market.splice(at, 1, ...state.stock.splice(0, 1));
      seat.inventions.push(move.invention);
      say({ what: 'invent' });
      settle(state, [...(inventionCard(move.invention).now ?? []), ...triggered(seat, 'invent')]);
      return true;
    }
    case 'place': {
      const before = filledCells(seat.city);
      if (move.type !== 'place' || !pieceFits(task.piece, move.at, move.turn, before)) return false;
      seat.city.push({ piece: task.piece, cells: pieceCells(task.piece, move.at, move.turn)! });
      const full = cityQuarters(filledCells(seat.city)).length - cityQuarters(before).length;
      if (isBuilding(task.piece)) seat.built[task.piece]++;
      say({ what: isBuilding(task.piece) ? 'build' : 'wonder' });
      state.todo.shift();
      state.todo.unshift(...(full > 0 ? [['any', full] as const] : []), ...(isBuilding(task.piece) ? triggered(seat, 'build') : []));
      return true;
    }
  }
}

const within = (v: unknown, max: number): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) < max;

export const thread: GameModule<ThreadState, ThreadMove, Options, ThreadView> = {
  parseOptions(input) {
    const length = isRecord(input) && THREAD_LENGTHS.find((n) => n === input.length);
    return length ? { length } : null;
  },
  start({ length }, ctx) {
    const state = begin(length, 1, [], ctx);
    return state && { state };
  },
  parseMove(input) {
    if (!isRecord(input)) return null;
    switch (input.type) {
      case 'next':
        return { type: 'next' };
      case 'people': {
        const people = PEOPLE_IDS.find((p) => p === input.people);
        return people ? { type: 'people', people } : null;
      }
      case 'era': {
        const card = input.card === null ? null : ERA_IDS.find((c) => c === input.card);
        return card === undefined ? null : { type: 'era', card };
      }
      case 'good': {
        const good = GOODS_T.find((g) => g === input.good);
        return good ? { type: 'good', good } : null;
      }
      case 'invent': {
        const invention = INVENTION_IDS.find((i) => i === input.invention);
        return invention ? { type: 'invent', invention } : null;
      }
      case 'land':
        return within(input.at, 37) ? { type: 'land', at: input.at } : null;
      case 'place':
        return within(input.at, 36) && within(input.turn, 4) ? { type: 'place', at: input.at, turn: input.turn } : null;
      case 'step': {
        const path = PATHS.find((p) => p === input.path);
        if (!path || !isRecord(input.pay)) return null;
        const pay = emptyPurse();
        for (const good of GOODS_T) {
          const n = input.pay[good];
          if (!within(n, 5)) return null;
          pay[good] = n;
        }
        return { type: 'step', path, pay };
      }
      default:
        return null;
    }
  },
  move(old, id, move, ctx) {
    if (move.type === 'next') {
      if (old.phase !== 'done' || !hereIds(ctx).includes(id)) return null;
      const ids = old.seats.map((s) => s.id);
      const next = begin(old.length, old.game + 1, [...ids.slice(1), ...ids.slice(0, 1)], ctx);
      return next && { state: next };
    }
    const state = copy(old);
    state.step++;
    state.said = null;
    const seat = seatOf(state, id);
    if (!seat) return null;
    if (state.phase === 'people') {
      if (move.type !== 'people' || seat.people || !seat.offer.includes(move.people)) return null;
      seat.people = move.people;
      if (state.seats.every((s) => s.people)) open(state, ctx);
      return { state };
    }
    if (state.turn !== id || !act(state, seat, move)) return null;
    run(state, ctx);
    return { state };
  },
  /** Wer geht, lässt die eigenen Länder leer zurück. */
  sync(old, ctx) {
    const here = hereIds(ctx);
    if (old.phase === 'done' || old.seats.every((s) => here.includes(s.id))) return { state: old };
    const state = copy(old);
    state.step++;
    state.said = null;
    if (state.turn && !here.includes(state.turn)) {
      const at = state.seats.findIndex((s) => s.id === state.turn);
      state.todo = [];
      state.turn = [...state.seats.slice(at + 1), ...state.seats.slice(0, at)].find((s) => !s.done && here.includes(s.id))?.id ?? null;
    }
    for (const land of state.lands) if (land.owner && !here.includes(land.owner)) Object.assign(land, { owner: null, safe: false });
    for (const gone of state.seats.filter((s) => !here.includes(s.id))) state.pile.push(...gone.hand);
    state.seats = state.seats.filter((s) => here.includes(s.id));
    if (state.seats.length < THREAD_MIN) return { state: { ...state, phase: 'done', result: 'left', turn: null, todo: [], winners: [] } };
    if (state.phase === 'people' && state.seats.every((s) => s.people)) open(state, ctx);
    else if (state.phase !== 'people' && state.seats.every((s) => s.done)) finish(state);
    return { state };
  },
  // Beim Wählen der Völker tippen alle gleichzeitig, darum bleibt der Schlüssel dort gleich.
  key: (state) => `${state.game}:${state.phase === 'people' ? 'people' : state.step}`,
  wakeAt: () => null,
  wake: (state) => ({ state }),
  view(state, viewer) {
    const mine = seatOf(state, viewer);
    const acting = seatOf(state, state.turn);
    const first = state.todo[0];
    const task = acting && first ? taskOf(state, acting, first) : null;
    return {
      phase: state.phase, result: state.result, game: state.game, step: state.step, length: state.length,
      seats: state.seats.map((s) => ({
        id: s.id, token: s.token, people: s.people, age: s.age, done: s.done, points: s.points, goods: s.goods, paths: s.paths, built: s.built, city: s.city, inventions: s.inventions, eras: s.eras,
        cards: s.hand.length, lands: count(state, s, 'lands'), lines: count(state, s, 'lines'), finds: s.finds,
      })),
      turn: state.turn, task, more: state.todo.filter(([what]) => ASKS.has(what)).length - 1 + (typeof first?.[1] === 'number' ? first[1] - 1 : 0),
      lands: state.lands.map(({ find, owner, safe }) => ({ find, owner, safe })),
      targets: task?.kind === 'find' ? findable(state) : task?.kind === 'conquer' ? conquerable(state, acting!.id) : [],
      market: state.market, wonders: state.wonders, said: state.said, winners: state.winners,
      hand: mine?.hand ?? [],
      offer: state.phase === 'people' && mine && !mine.people ? mine.offer : null,
    };
  },
};

function open(state: ThreadState, ctx: Ctx): void {
  state.phase = 'play';
  state.turn = state.seats[0]!.id;
  for (const seat of state.seats) if (seat.people === 'saga') drawCards(state, seat, 1, ctx);
}
