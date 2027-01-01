import { WATTEN_CRITICAL, WATTEN_GOALS, WATTEN_RANKS, WATTEN_SUITS, type WattenCard, type WattenRank, type WattenSuit } from '../cardgames.ts';
import type { WattenMove, WattenView } from '../views.ts';
import { shuffle } from './cards.ts';
import { hereIds, lineup, parsePartner, without } from './cardtable.ts';
import { copy, isRecord, type Ctx, type GameModule } from './module.ts';

interface Options {
  goal: number;
  partner: string | null;
}
interface Seat {
  id: string;
  hand: WattenCard[];
}
type Team = 0 | 1;
export interface WattenState extends Options {
  round: number;
  deal: number;
  step: number;
  phase: WattenView['phase'];
  /** In Zugreihenfolge. Gerade Plätze sind Team 0, ungerade Team 1. Zu dritt spielt Vorhand allein (Team 0), jedes Mal jemand anderes. */
  seats: Seat[];
  dealer: number;
  turn: number;
  rank: WattenRank | null;
  suit: WattenSuit | null;
  trick: { id: string; card: WattenCard }[];
  last: WattenView['last'];
  tricks: [number, number];
  worth: number;
  /** Wer zuletzt erhöht hat, darf nicht gleich noch einmal. */
  raiser: Team | null;
  /** Pro Team. Zu dritt sammelt jede Person für sich. */
  points: number[];
  /** Wer nach einer Antwort weiterspielt. */
  back: number;
  result: WattenView['result'];
  winners: string[];
  said: WattenView['said'];
}

const DECK = WATTEN_SUITS.flatMap((s) => WATTEN_RANKS.map((r) => `${s}${r}` as WattenCard));
type Table = Pick<WattenState, 'seats' | 'dealer'>;
const teamOf = (s: Table, seat: number): Team => (s.seats.length === 3 ? (seat === (s.dealer + 1) % 3 ? 0 : 1) : ((seat % 2) as Team));
/** Wessen Punkte ein Team gerade zählt. */
const scoresOf = (s: Table, team: Team): number[] => (s.seats.length === 3 ? [0, 1, 2].filter((i) => teamOf(s, i) === team) : [team]);
/** Die nächste Person der anderen Seite, sie antwortet aufs Erhöhen. */
function answerer(s: Table, seat: number): number {
  let next = (seat + 1) % s.seats.length;
  while (teamOf(s, next) === teamOf(s, seat)) next = (next + 1) % s.seats.length;
  return next;
}
const suitOf = (card: WattenCard) => card[0] as WattenSuit;
const rankOf = (card: WattenCard) => card[1] as WattenRank;

/** Wie stark eine Karte im Stich ist. Gleich starke Schläge: Die zuerst gespielte gewinnt. */
export function wattenPower(card: WattenCard, rank: WattenRank, suit: WattenSuit, led: WattenSuit): number {
  const critical = WATTEN_CRITICAL.indexOf(card);
  if (critical >= 0) return 100 - critical;
  if (rankOf(card) === rank) return suitOf(card) === suit ? 90 : 80;
  const height = WATTEN_RANKS.length - WATTEN_RANKS.indexOf(rankOf(card));
  return suitOf(card) === suit ? 40 + height : suitOf(card) === led ? 20 + height : 0;
}

/** Nur wenn der Hauptschlag ausgespielt wird, gilt „Trumpf oder Kritisch“, bis ihn ein Kritischer sticht. */
export function wattenLegal(hand: readonly WattenCard[], state: Pick<WattenState, 'trick' | 'rank' | 'suit'>): WattenCard[] {
  const led = state.trick[0]?.card;
  const bound = led === `${state.suit}${state.rank}` && !state.trick.some((t) => WATTEN_CRITICAL.includes(t.card));
  const fits = bound ? hand.filter((c) => suitOf(c) === state.suit || WATTEN_CRITICAL.includes(c)) : [];
  return fits.length ? fits : [...hand];
}

/** Zwei Punkte oder weniger vor dem Ziel. */
const tight = (s: WattenState, team: Team) => scoresOf(s, team).some((i) => s.points[i]! >= s.goal - 2);

function deal(state: WattenState, ctx: Ctx): void {
  const deck = shuffle([...DECK], ctx.random);
  state.deal++;
  for (const seat of state.seats) seat.hand = deck.splice(0, 5);
  Object.assign(state, {
    phase: 'rank', turn: (state.dealer + 1) % state.seats.length, rank: null, suit: null, trick: [], last: null, tricks: [0, 0],
    worth: tight(state, 0) || tight(state, 1) ? 3 : 2, raiser: null, result: null,
  } satisfies Partial<WattenState>);
}

function begin(options: Options, round: number, order: string[], ctx: Ctx): WattenState | null {
  const here = hereIds(ctx, true);
  // In der nächsten Partie bleiben alle sitzen, wenn noch dieselben da sind.
  const same = order.length === here.length && order.every((id) => here.includes(id));
  const ids = same ? order : lineup(here, options.partner);
  if (ids.length < 2 || ids.length > 4) return null;
  const state: WattenState = {
    ...options, round, deal: 0, step: 0, phase: 'rank', seats: ids.map((id) => ({ id, hand: [] })), dealer: ctx.random(ids.length), turn: 0,
    rank: null, suit: null, trick: [], last: null, tricks: [0, 0], worth: 2, raiser: null, points: ids.length === 3 ? [0, 0, 0] : [0, 0], back: 0, result: null, winners: [], said: null,
  };
  deal(state, ctx);
  return state;
}

function finish(state: WattenState, team: Team, worth: number, reason: 'tricks' | 'fold'): void {
  const scores = scoresOf(state, team);
  for (const i of scores) state.points[i]! += worth;
  state.result = { team, worth, reason };
  const there = scores.filter((i) => state.points[i]! >= state.goal);
  state.phase = there.length ? 'done' : 'over';
  if (there.length) state.winners = state.seats.filter((_, i) => (state.seats.length === 3 ? there.includes(i) : teamOf(state, i) === team)).map((s) => s.id);
}

const mayRaise = (s: WattenState, seat: number) => s.phase === 'play' && s.turn === seat && s.raiser !== teamOf(s, seat) && !tight(s, 0) && !tight(s, 1) && s.worth < s.goal;
/** Wer gespannt ist, kann vor der ersten eigenen Karte für 2 statt 3 Punkte aufgeben. */
const mayFold = (s: WattenState, seat: number) => s.phase === 'play' && s.turn === seat && s.seats[seat]!.hand.length === 5 && tight(s, teamOf(s, seat)) && !tight(s, teamOf(s, answerer(s, seat)));

export const watten: GameModule<WattenState, WattenMove, Options, WattenView> = {
  parseOptions(input) {
    const goal = isRecord(input) && WATTEN_GOALS.find((n) => n === input.goal);
    return goal && isRecord(input) ? { goal, partner: parsePartner(input.partner) } : null;
  },
  start(options, ctx) {
    const state = begin(options, 1, [], ctx);
    return state && { state };
  },
  parseMove(input) {
    if (!isRecord(input)) return null;
    switch (input.type) {
      case 'rank': {
        const rank = WATTEN_RANKS.find((r) => r === input.rank);
        return rank ? { type: 'rank', rank } : null;
      }
      case 'suit': {
        const suit = WATTEN_SUITS.find((s) => s === input.suit);
        return suit ? { type: 'suit', suit } : null;
      }
      case 'play': {
        const card = DECK.find((c) => c === input.card);
        return card ? { type: 'play', card } : null;
      }
      case 'raise':
      case 'accept':
      case 'fold':
      case 'next':
        return { type: input.type };
      default:
        return null;
    }
  },
  move(old, id, move, ctx) {
    const state = copy(old);
    const at = state.seats.findIndex((s) => s.id === id);
    state.step++;
    state.said = null;
    if (move.type === 'next') {
      if (old.phase === 'done') {
        const next = hereIds(ctx).includes(id) ? begin(old, old.round + 1, old.seats.map((s) => s.id), ctx) : null;
        return next && { state: next };
      }
      if (old.phase !== 'over' || at < 0) return null;
      state.dealer = (state.dealer + 1) % state.seats.length;
      deal(state, ctx);
      return { state };
    }
    if (at < 0 || at !== state.turn) return null;
    const seat = state.seats[at]!;
    const count = state.seats.length;
    const team = teamOf(state, at);
    if (move.type === 'rank') {
      if (state.phase !== 'rank') return null;
      state.rank = move.rank;
      state.phase = 'suit';
      // Zu dritt sagt Vorhand beides an und spielt allein.
      if (count !== 3) state.turn = state.dealer;
      return { state };
    }
    if (move.type === 'suit') {
      if (state.phase !== 'suit') return null;
      state.suit = move.suit;
      state.phase = 'play';
      state.turn = (state.dealer + 1) % count;
      return { state };
    }
    if (move.type === 'raise') {
      if (!mayRaise(state, at)) return null;
      state.raiser = team;
      state.phase = 'raise';
      state.back = at;
      state.turn = answerer(state, at);
      state.said = { id, what: 'raise', n: state.worth + 1 };
      return { state };
    }
    if (move.type === 'accept') {
      if (state.phase !== 'raise') return null;
      state.worth++;
      state.phase = 'play';
      state.turn = state.back;
      state.said = { id, what: 'accept' };
      return { state };
    }
    if (move.type === 'fold') {
      const given = state.phase === 'raise' ? state.worth : mayFold(state, at) ? 2 : 0;
      if (!given) return null;
      finish(state, teamOf(state, answerer(state, at)), given, 'fold');
      state.said = { id, what: 'fold' };
      return { state };
    }
    if (move.type !== 'play' || state.phase !== 'play' || !seat.hand.includes(move.card) || !wattenLegal(seat.hand, state).includes(move.card)) return null;
    seat.hand = without(seat.hand, move.card);
    state.trick.push({ id, card: move.card });
    if (state.trick.length < count) {
      state.turn = (at + 1) % count;
      return { state };
    }
    const led = suitOf(state.trick[0]!.card);
    const power = state.trick.map((t) => wattenPower(t.card, state.rank!, state.suit!, led));
    const best = state.trick[power.indexOf(Math.max(...power))]!.id;
    state.turn = state.seats.findIndex((s) => s.id === best);
    state.last = { cards: state.trick, winner: best };
    state.trick = [];
    const winner = teamOf(state, state.turn);
    if (++state.tricks[winner] === 3) finish(state, winner, state.worth, 'tricks');
    return { state };
  },
  sync(old, ctx) {
    const here = hereIds(ctx);
    if (old.phase === 'done' || old.seats.every((s) => here.includes(s.id))) return { state: old };
    const state = copy(old);
    state.step++;
    state.phase = 'done';
    state.said = null;
    state.result = null;
    const rest = state.seats.filter((s) => here.includes(s.id)).map((s) => s.id);
    state.winners = state.seats.length === 2 ? rest : [];
    return { state };
  },
  key: (state) => `${state.round}:${state.step}`,
  wakeAt: () => null,
  wake: (state) => ({ state }),
  view(state, viewer) {
    const at = state.seats.findIndex((s) => s.id === viewer);
    const hand = state.seats[at]?.hand ?? [];
    const open = state.phase === 'over' || state.phase === 'done';
    return {
      phase: state.phase, round: state.round, deal: state.deal, step: state.step, goal: state.goal,
      seats: state.seats.map((s, i) => ({ id: s.id, team: teamOf(state, i), count: s.hand.length, points: state.points[state.seats.length === 3 ? i : teamOf(state, i)]! })),
      dealer: state.seats[state.dealer]!.id,
      turn: open ? null : state.seats[state.turn]!.id,
      rank: state.rank, suit: state.suit, trick: state.trick, last: state.last, tricks: state.tricks, worth: state.worth, points: state.points, hand,
      legal: state.phase === 'play' && state.turn === at ? wattenLegal(hand, state) : [],
      mayRaise: at >= 0 && mayRaise(state, at), mayFold: at >= 0 && mayFold(state, at),
      tight: [tight(state, 0), tight(state, 1)], result: state.result, winners: state.winners, said: state.said,
    };
  },
};
