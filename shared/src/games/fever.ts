import {
  FEVER_CHARM_IDS, FEVER_CHARMS, FEVER_CRAFT, FEVER_CRAFT_MAX, FEVER_CRAFTS, FEVER_HAND, FEVER_KINDS, FEVER_LENGTHS, FEVER_MINUTES, FEVER_PAY, FEVER_PLAYS, FEVER_REROLL,
  FEVER_SCROLL, FEVER_SHOWN, FEVER_SLOTS, FEVER_START, FEVER_STEPS, FEVER_TOSSES, FEVER_TRIALS, feverGoal, feverHand, feverInterest, feverRefund, feverScore,
  type FeverCard, type FeverCharm, type FeverCraft, type FeverKind, type FeverMove, type FeverOwned, type FeverShop, type FeverStage, type FeverTrial, type FeverView,
} from '../fever.ts';
import { newDeck, shuffle } from './cards.ts';
import { hereIds } from './cardtable.ts';
import { copy, isRecord, type Ctx, type GameModule } from './module.ts';

interface Options {
  stages: number;
  minutes: number;
}
interface Seat {
  id: string;
  stage: FeverStage;
  hurdle: number;
  cards: FeverCard[];
  hand: number[];
  draw: number[];
  score: number;
  best: number;
  plays: number;
  tosses: number;
  coins: number;
  charms: FeverOwned[];
  levels: Record<FeverKind, number>;
  shop: FeverShop | null;
  /** Talismane, die der Laden dieser Hürde noch zeigen kann. */
  queue: FeverCharm[];
  rerolls: number;
  shown: number[];
  crafting: FeverCraft | null;
  kinds: FeverKind[];
  last: NonNullable<FeverView['mine']>['last'];
  gain: NonNullable<FeverView['mine']>['gain'];
}
export interface FeverState extends Options {
  phase: FeverView['phase'];
  round: number;
  /** Aus dieser Zahl folgen Karten und Laden für alle. Sie verlässt den Server nie. */
  seed: number;
  trials: FeverTrial[];
  until: number | null;
  seats: Seat[];
  winners: string[];
}

/** Immer dieselbe Zahl zum selben Text, für alle Personen gleich. */
function roll(seed: number, label: string): number {
  let h = seed ^ 0x9e3779b9;
  for (let i = 0; i < label.length; i++) h = Math.imul(h ^ label.charCodeAt(i), 0x5bd1e995) ^ (h >>> 15);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}
const ranked = <T extends string | number>(list: readonly T[], seed: number, label: string): T[] =>
  list.map((item) => [item, roll(seed, `${label}:${item}`)] as const).sort((a, b) => a[1] - b[1]).map(([item]) => item);
const oneOf = <T>(list: readonly T[], seed: number, label: string): T => list[roll(seed, label) % list.length]!;

const over = (seat: Seat) => seat.stage === 'out' || seat.stage === 'won';
const has = (seat: Seat, id: FeverCharm) => seat.charms.some((c) => c.id === id);
export const trialOf = (state: Pick<FeverState, 'trials'>, hurdle: number): FeverTrial | null =>
  hurdle % FEVER_STEPS === FEVER_STEPS - 1 ? state.trials[Math.floor(hurdle / FEVER_STEPS)]! : null;
const cardsOf = (seat: Seat, ids: readonly number[]): FeverCard[] => ids.map((id) => seat.cards.find((c) => c.id === id)!);

function refill(state: FeverState, seat: Seat): void {
  const size = FEVER_HAND + (has(seat, 'pouch') ? 1 : 0) - (trialOf(state, seat.hurdle) === 'narrow' ? 2 : 0);
  seat.hand.push(...seat.draw.splice(0, Math.max(0, size - seat.hand.length)));
}

function deal(state: FeverState, seat: Seat): void {
  Object.assign(seat, {
    stage: 'play', hand: [], draw: ranked(seat.cards.map((c) => c.id), state.seed, `deal${seat.hurdle}`), score: 0, kinds: [], last: null, shop: null, shown: [], crafting: null,
    plays: FEVER_PLAYS + (has(seat, 'seal') ? 1 : 0), tosses: trialOf(state, seat.hurdle) === 'keep' ? 0 : FEVER_TOSSES + (has(seat, 'gourd') ? 1 : 0),
  } satisfies Partial<Seat>);
  refill(state, seat);
}

function stock(state: FeverState, seat: Seat): void {
  const label = `${seat.hurdle}:${seat.rerolls}`;
  seat.queue = seat.queue.filter((id) => !has(seat, id));
  const charms = seat.queue.splice(0, 2);
  seat.shop = {
    charms: [charms[0] ?? null, charms[1] ?? null],
    scroll: oneOf(FEVER_KINDS, state.seed, `scroll${label}`),
    craft: oneOf(FEVER_CRAFTS, state.seed, `craft${label}`),
    reroll: FEVER_REROLL + seat.rerolls,
  };
}

/** Hürde geschafft: Geld und dann der Laden, nach der letzten ist Schluss. */
function pass(state: FeverState, seat: Seat): void {
  const gain = { pay: FEVER_PAY[seat.hurdle % FEVER_STEPS]!, rest: seat.plays, interest: feverInterest(seat.coins), coin: has(seat, 'coin') ? 4 : 0 };
  seat.coins += gain.pay + gain.rest + gain.interest + gain.coin;
  for (const charm of seat.charms) if (charm.id === 'bamboo') charm.n += 2;
  seat.hurdle++;
  Object.assign(seat, { gain, hand: [], draw: [] } satisfies Partial<Seat>);
  if (seat.hurdle >= state.stages * FEVER_STEPS) {
    seat.stage = 'won';
    return;
  }
  seat.stage = 'shop';
  seat.rerolls = 0;
  seat.queue = ranked(FEVER_CHARM_IDS, state.seed, `shop${seat.hurdle}`);
  stock(state, seat);
}

function settle(state: FeverState, late = false): FeverState {
  if (state.phase === 'done' || (!late && !state.seats.every(over))) return state;
  state.phase = 'done';
  state.until = null;
  for (const seat of state.seats) if (!over(seat)) seat.stage = 'out';
  const [best] = [...state.seats].sort((a, b) => b.hurdle - a.hurdle || b.score - a.score);
  // Allein gewinnt man nur, wenn man alle Hürden schafft.
  if (best && (state.seats.length > 1 ? best.hurdle > 0 || best.score > 0 : best.stage === 'won'))
    state.winners = state.seats.filter((s) => s.hurdle === best.hurdle && s.score === best.score).map((s) => s.id);
  return state;
}

function begin({ stages, minutes }: Options, round: number, ctx: Ctx): FeverState | null {
  const ids = hereIds(ctx, true);
  if (ids.length === 0) return null;
  const levels = Object.fromEntries(FEVER_KINDS.map((kind) => [kind, 1])) as Record<FeverKind, number>;
  const state: FeverState = {
    stages, minutes, phase: 'run', round, seed: ctx.random(2 ** 31), trials: shuffle([...FEVER_TRIALS], ctx.random).slice(0, stages),
    until: minutes > 0 ? ctx.now + minutes * 60_000 : null, winners: [],
    seats: ids.map((id) => ({
      id, stage: 'play', hurdle: 0, cards: newDeck().map((face, i) => ({ id: i, face, mark: null })), hand: [], draw: [], score: 0, best: 0, plays: 0, tosses: 0, coins: FEVER_START,
      charms: [], levels: { ...levels }, shop: null, queue: [], rerolls: 0, shown: [], crafting: null, kinds: [], last: null, gain: null,
    })),
  };
  for (const seat of state.seats) deal(state, seat);
  return state;
}

function play(state: FeverState, seat: Seat, ids: number[]): boolean {
  const trial = trialOf(state, seat.hurdle);
  const cards = cardsOf(seat, ids);
  const { kind } = feverHand(cards);
  if ((trial === 'five' && cards.length !== 5) || (trial === 'fresh' && seat.kinds.includes(kind))) return false;
  const score = feverScore(cards, { ...seat, trial, first: seat.kinds.length === 0, last: seat.plays === 1 });
  seat.last = { ...score, cards, n: (seat.last?.n ?? 0) + 1 };
  seat.kinds.push(kind);
  seat.score += score.total;
  seat.best = Math.max(seat.best, score.total);
  seat.plays--;
  seat.hand = seat.hand.filter((id) => !ids.includes(id));
  refill(state, seat);
  if (seat.score >= feverGoal(seat.hurdle)) pass(state, seat);
  else if (seat.plays === 0 || !canStill(seat, trial)) seat.stage = 'out';
  return true;
}
/** Geht noch ein Zug? Bei „fresh“ kann jede mögliche Handart schon verbraucht sein. */
function canStill(seat: Seat, trial: FeverTrial | null): boolean {
  if (seat.hand.length === 0 || (trial === 'five' && seat.hand.length < 5)) return false;
  if (trial !== 'fresh' || (seat.tosses > 0 && seat.draw.length > 0)) return true;
  const cards = cardsOf(seat, seat.hand);
  for (let mask = 1; mask < 1 << cards.length; mask++) {
    const some = cards.filter((_, i) => mask & (1 << i));
    if (some.length <= 5 && !seat.kinds.includes(feverHand(some).kind)) return true;
  }
  return false;
}

const pay = (seat: Seat, cost: number): boolean => {
  if (seat.coins < cost) return false;
  seat.coins -= cost;
  return true;
};

function trade(state: FeverState, seat: Seat, move: FeverMove): boolean {
  const shop = seat.shop!;
  switch (move.type) {
    case 'buy': {
      const at = shop.charms.indexOf(move.charm);
      if (at < 0 || seat.charms.length >= FEVER_SLOTS || !pay(seat, FEVER_CHARMS[move.charm])) return false;
      shop.charms[at] = null;
      seat.charms.push({ id: move.charm, n: move.charm === 'bamboo' ? 2 : 0 });
      return true;
    }
    case 'scroll':
      if (!shop.scroll || !pay(seat, FEVER_SCROLL)) return false;
      seat.levels[shop.scroll]++;
      shop.scroll = null;
      return true;
    case 'workshop':
      if (!shop.craft || !pay(seat, FEVER_CRAFT)) return false;
      seat.crafting = shop.craft;
      shop.craft = null;
      seat.shown = ranked(seat.cards.map((c) => c.id), state.seed, `bench${seat.hurdle}:${seat.rerolls}`).slice(0, FEVER_SHOWN);
      seat.stage = 'craft';
      return true;
    case 'reroll':
      if (!pay(seat, shop.reroll)) return false;
      seat.rerolls++;
      stock(state, seat);
      return true;
    case 'go':
      deal(state, seat);
      return true;
    default:
      return false;
  }
}

function craft(seat: Seat, ids: number[]): boolean {
  const what = seat.crafting!;
  if (ids.length > FEVER_CRAFT_MAX[what]) return false;
  if (what === 'burn') seat.cards = seat.cards.filter((c) => !ids.includes(c.id));
  else if (what === 'copy') seat.cards.push(...cardsOf(seat, ids).map((c) => ({ ...c, id: Math.max(...seat.cards.map((x) => x.id)) + 1 })));
  else for (const card of cardsOf(seat, ids)) card.mark = what;
  Object.assign(seat, { stage: 'shop', shown: [], crafting: null } satisfies Partial<Seat>);
  return true;
}

/** Alle spielen gleichzeitig dieselben Karten und sehen denselben Laden. Wer am weitesten kommt, gewinnt. */
export const fever: GameModule<FeverState, FeverMove, Options, FeverView> = {
  parseOptions(input) {
    if (!isRecord(input)) return null;
    const stages = FEVER_LENGTHS.find((n) => n === input.stages);
    const minutes = FEVER_MINUTES.find((n) => n === input.minutes);
    return stages && minutes !== undefined ? { stages, minutes } : null;
  },
  start(options, ctx) {
    const state = begin(options, 1, ctx);
    return state && { state };
  },
  parseMove(input) {
    if (!isRecord(input)) return null;
    const { type } = input;
    if (type === 'scroll' || type === 'workshop' || type === 'reroll' || type === 'go' || type === 'stop' || type === 'next') return { type };
    if (type === 'buy' || type === 'sell') {
      const charm = FEVER_CHARM_IDS.find((id) => id === input.charm);
      return charm ? { type, charm } : null;
    }
    const { cards } = input;
    if ((type !== 'play' && type !== 'toss' && type !== 'craft') || !Array.isArray(cards) || cards.length > 5) return null;
    if (!cards.every((c) => Number.isInteger(c) && c >= 0) || new Set(cards).size !== cards.length) return null;
    return { type, cards: cards as number[] };
  },
  move(old, id, move, ctx) {
    if (move.type === 'next') {
      const next = old.phase === 'done' && hereIds(ctx).includes(id) ? begin(old, old.round + 1, ctx) : null;
      return next && { state: next };
    }
    const state = copy(old);
    const seat = state.seats.find((s) => s.id === id);
    if (!seat || state.phase === 'done' || over(seat)) return null;
    let ok = false;
    if (move.type === 'stop') {
      seat.stage = 'out';
      ok = true;
    } else if (move.type === 'sell') {
      const own = seat.charms.find((c) => c.id === move.charm);
      if (own && (seat.stage === 'shop' || seat.stage === 'play')) {
        seat.charms = seat.charms.filter((c) => c !== own);
        seat.coins += feverRefund(own.id);
        ok = true;
      }
    } else if (move.type === 'play' || move.type === 'toss') {
      if (seat.stage !== 'play' || move.cards.length === 0 || !move.cards.every((c) => seat.hand.includes(c))) return null;
      if (move.type === 'play') ok = play(state, seat, move.cards);
      else if (seat.tosses > 0) {
        seat.tosses--;
        seat.hand = seat.hand.filter((c) => !move.cards.includes(c));
        refill(state, seat);
        if (!canStill(seat, trialOf(state, seat.hurdle))) seat.stage = 'out';
        ok = true;
      }
    } else if (move.type === 'craft') ok = seat.stage === 'craft' && move.cards.every((c) => seat.shown.includes(c)) && craft(seat, move.cards);
    else ok = seat.stage === 'shop' && trade(state, seat, move);
    return ok ? { state: settle(state) } : null;
  },
  /** Wer geht, hält die anderen nicht auf. */
  sync(old, ctx) {
    const here = hereIds(ctx);
    if (old.phase === 'done' || old.seats.every((s) => here.includes(s.id))) return { state: old };
    const state = copy(old);
    state.seats = state.seats.filter((s) => here.includes(s.id));
    return { state: settle(state) };
  },
  key: (state) => `${state.round}:${state.phase}`,
  wakeAt: (state) => state.until,
  wake: (state, ctx) => ({ state: state.until !== null && ctx.now >= state.until ? settle(copy(state), true) : state }),
  view(state, viewer) {
    const mine = state.seats.find((s) => s.id === viewer);
    return {
      phase: state.phase, round: state.round, stages: state.stages, until: state.until, winners: state.winners, trials: state.trials,
      seats: state.seats.map((s) => ({ id: s.id, hurdle: s.hurdle, score: s.score, stage: s.stage, best: s.best, charms: state.phase === 'done' ? s.charms.map((c) => c.id) : [] })),
      mine: mine
        ? {
            stage: mine.stage, hand: cardsOf(mine, mine.hand), deck: mine.draw.length, score: mine.score, plays: mine.plays, tosses: mine.tosses, coins: mine.coins, charms: mine.charms,
            levels: mine.levels, shop: mine.shop, shown: cardsOf(mine, mine.shown), crafting: mine.crafting, kinds: mine.kinds, last: mine.last, gain: mine.gain,
          }
        : null,
    };
  },
};
