import { SKAT_BIDS, SKAT_GAMES, SKAT_RANKS, SKAT_ROUNDS, SKAT_SUITS, SKAT_BASE, nullWorth, skatTrumps, skatWorth, type SkatCall, type SkatGame } from '../cardgames.ts';
import type { SkatMove, SkatView } from '../views.ts';
import { shuffle } from './cards.ts';
import { hereIds, without } from './cardtable.ts';
import { copy, isRecord, type Ctx, type GameModule } from './module.ts';

interface Options {
  /** So oft gibt jede Person. */
  rounds: number;
}
export interface SkatState extends Options {
  round: number;
  deal: number;
  step: number;
  phase: SkatView['phase'];
  seats: { id: string; score: number }[];
  dealer: number;
  /** Vorhand, Mittelhand, Hinterhand. Zu viert setzt aus, wer gibt. */
  table: string[];
  hands: Record<string, string[]>;
  skat: string[];
  turn: string;
  bid: { speaker: string; hearer: string; value: number; asked: boolean; passed: string[] };
  declarer: string | null;
  call: SkatCall | null;
  /** Die zwölf Karten der Person, die allein spielt. Danach richten sich die Spitzen. */
  all: string[];
  trick: { id: string; card: string }[];
  last: SkatView['last'];
  taken: { eyes: number; tricks: number };
  played: number;
  result: SkatView['result'];
  winners: string[];
  said: SkatView['said'];
}

const DECK = SKAT_SUITS.flatMap((s) => SKAT_RANKS.map((r) => r + s));
const EYES: Record<string, number> = { A: 11, T: 10, K: 4, Q: 3, J: 2 };
export const eyesOf = (cards: readonly string[]): number => cards.reduce((n, c) => n + (EYES[c[0]!] ?? 0), 0);
const NULL_ORDER = 'AKQJT987';

/** Zu welcher Farbe eine Karte beim Bedienen zählt. `t` ist Trumpf. */
const group = (card: string, game: SkatGame) => (game !== 'null' && (card[0] === 'J' || card[1] === game) ? 't' : card[1]!);

export function skatLegal(hand: readonly string[], trick: readonly { card: string }[], game: SkatGame): string[] {
  const led = trick[0];
  const same = led ? hand.filter((c) => group(c, game) === group(led.card, game)) : [];
  return same.length ? same : [...hand];
}

export function skatWinner(trick: readonly { id: string; card: string }[], game: SkatGame): string {
  const led = group(trick[0]!.card, game);
  const trumps = game === 'null' ? [] : skatTrumps(game);
  const order = game === 'null' ? NULL_ORDER : SKAT_RANKS.join('');
  const power = trick.map(({ card }) => {
    const g = group(card, game);
    return g === 't' ? 100 - trumps.indexOf(card) : g === led ? 20 - order.indexOf(card[0]!) : 0;
  });
  return trick[power.indexOf(Math.max(...power))]!.id;
}

function deal(state: SkatState, ctx: Ctx): void {
  const deck = shuffle([...DECK], ctx.random);
  const n = state.seats.length;
  state.deal++;
  state.table = [1, 2, 3].map((i) => state.seats[(state.dealer + i) % n]!.id);
  state.hands = Object.fromEntries(state.table.map((id) => [id, deck.splice(0, 10)]));
  const [fore, middle] = state.table as [string, string, string];
  Object.assign(state, {
    skat: deck, phase: 'bid', turn: middle, bid: { speaker: middle, hearer: fore, value: 0, asked: false, passed: [] }, declarer: null, call: null, all: [],
    trick: [], last: null, taken: { eyes: 0, tricks: 0 }, played: 0, result: null,
  } satisfies Partial<SkatState>);
}

function begin(options: Options, round: number, order: string[], ctx: Ctx): SkatState | null {
  const here = hereIds(ctx, true);
  const known = order.filter((id) => here.includes(id));
  const ids = [...known, ...here.filter((id) => !known.includes(id))];
  if (ids.length < 3 || ids.length > 4) return null;
  const state: SkatState = {
    ...options, round, deal: 0, step: 0, phase: 'bid', seats: ids.map((id) => ({ id, score: 0 })), dealer: ctx.random(ids.length), table: [], hands: {}, skat: [], turn: '',
    bid: { speaker: '', hearer: '', value: 0, asked: false, passed: [] }, declarer: null, call: null, all: [], trick: [], last: null, taken: { eyes: 0, tricks: 0 }, played: 0,
    result: null, winners: [], said: null,
  };
  deal(state, ctx);
  return state;
}

/** Ende eines Spiels. Die Partie endet, wenn alle gleich oft gegeben haben. */
function close(state: SkatState): void {
  state.phase = 'over';
  if (state.deal < state.rounds * state.seats.length) return;
  state.phase = 'done';
  const best = Math.max(...state.seats.map((s) => s.score));
  state.winners = state.seats.filter((s) => s.score === best).map((s) => s.id);
}

/** Nach jedem Passen: Wer bleibt übrig, und wer ist als Nächstes dran? */
function passed(state: SkatState, id: string): void {
  const { bid, table } = state;
  const [fore, middle, rear] = table as [string, string, string];
  bid.passed.push(id);
  bid.asked = false;
  if (bid.passed.length === 3) {
    state.result = null;
    return close(state);
  }
  const winner = bid.speaker === id ? bid.hearer : bid.speaker;
  const open = bid.passed.length === 1 && !bid.passed.includes(rear);
  if (open && (bid.speaker === middle || bid.hearer === middle)) {
    bid.speaker = rear;
    bid.hearer = winner;
    state.turn = rear;
  } else if (bid.value === 0) {
    // Alle anderen haben gepasst. Vorhand darf noch selbst reizen.
    bid.speaker = bid.hearer = fore;
    state.turn = fore;
  } else take(state, winner);
}
function take(state: SkatState, id: string): void {
  state.declarer = id;
  state.turn = id;
  state.phase = 'skat';
}

function score(state: SkatState): void {
  const call = state.call!;
  const seat = state.seats.find((s) => s.id === state.declarer)!;
  const { eyes, tricks } = state.taken;
  const nul = call.game === 'null';
  const made = { schneider: !nul && (eyes >= 90 || eyes <= 30), schwarz: !nul && (tricks === 10 || tricks === 0) };
  let worth = skatWorth(state.all, call, made);
  const reached = nul ? tricks === 0 : eyes >= 61 && (!call.schneider || eyes >= 90) && (!call.schwarz || tricks === 10);
  const over = worth < state.bid.value;
  // Überreizt: Es zählt das nächste Vielfache des Grundwerts, das für das Gebot gereicht hätte.
  if (over && call.game !== 'null') worth = Math.ceil(state.bid.value / SKAT_BASE[call.game]) * SKAT_BASE[call.game];
  const won = reached && !over;
  const change = won ? worth : -2 * worth;
  seat.score += change;
  state.result = { won, over, worth, change, eyes, tricks, skat: state.skat };
  close(state);
}

export const skat: GameModule<SkatState, SkatMove, Options, SkatView> = {
  parseOptions(input) {
    const rounds = isRecord(input) && SKAT_ROUNDS.find((n) => n === input.rounds);
    return rounds ? { rounds } : null;
  },
  start(options, ctx) {
    const state = begin(options, 1, [], ctx);
    return state && { state };
  },
  parseMove(input) {
    if (!isRecord(input)) return null;
    const card = (v: unknown) => DECK.find((c) => c === v);
    switch (input.type) {
      case 'bid':
      case 'pass':
      case 'take':
      case 'next':
        return { type: input.type };
      case 'play': {
        const played = card(input.card);
        return played ? { type: 'play', card: played } : null;
      }
      case 'call': {
        const game = SKAT_GAMES.find((g) => g === input.game);
        const list = Array.isArray(input.push) ? input.push : [];
        const push = list.slice(0, 3).flatMap((c) => card(c) ?? []);
        if (!game || push.length !== list.length) return null;
        return { type: 'call', game, push, schneider: input.schneider === true, schwarz: input.schwarz === true, ouvert: input.ouvert === true };
      }
      default:
        return null;
    }
  },
  move(old, id, move, ctx) {
    const state = copy(old);
    state.step++;
    state.said = null;
    if (move.type === 'next') {
      if (old.phase === 'done') {
        const next = hereIds(ctx).includes(id) ? begin(old, old.round + 1, old.seats.map((s) => s.id), ctx) : null;
        return next && { state: next };
      }
      if (old.phase !== 'over' || !old.seats.some((s) => s.id === id)) return null;
      state.dealer = (state.dealer + 1) % state.seats.length;
      deal(state, ctx);
      return { state };
    }
    if (state.turn !== id || state.phase === 'over' || state.phase === 'done') return null;
    const hand = state.hands[id]!;
    const { bid } = state;
    switch (move.type) {
      case 'bid': {
        if (state.phase !== 'bid') return null;
        if (bid.asked) {
          bid.asked = false;
          state.turn = bid.speaker;
          state.said = { id, what: 'hold' };
          return { state };
        }
        const value = SKAT_BIDS.find((n) => n > bid.value);
        if (!value) return null;
        bid.value = value;
        state.said = { id, what: 'bid', n: value };
        if (bid.speaker === bid.hearer) take(state, id);
        else {
          bid.asked = true;
          state.turn = bid.hearer;
        }
        return { state };
      }
      case 'pass':
        if (state.phase !== 'bid') return null;
        passed(state, id);
        state.said = { id, what: 'pass' };
        return { state };
      case 'take':
        if (state.phase !== 'skat') return null;
        state.hands[id] = [...hand, ...state.skat];
        state.skat = [];
        state.phase = 'push';
        return { state };
      case 'call': {
        if (state.phase !== 'skat' && state.phase !== 'push') return null;
        const fromHand = state.phase === 'skat';
        if (move.push.length !== (fromHand ? 0 : 2) || new Set(move.push).size !== move.push.length || move.push.some((c) => !hand.includes(c))) return null;
        const nul = move.game === 'null';
        // Ansagen gibt es nur aus der Hand, und jede schließt die kleineren ein.
        if (!fromHand && (move.schneider || move.schwarz || (move.ouvert && !nul))) return null;
        if (nul && (move.schneider || move.schwarz)) return null;
        const call: SkatCall = {
          game: move.game, hand: fromHand, ouvert: move.ouvert, schwarz: !nul && (move.schwarz || move.ouvert), schneider: !nul && (move.schneider || move.schwarz || move.ouvert),
        };
        if (nul && nullWorth(call) < bid.value) return null;
        state.all = [...hand, ...state.skat];
        if (!fromHand) {
          state.skat = move.push;
          state.hands[id] = hand.filter((c) => !move.push.includes(c));
        }
        // Der Skat zählt am Ende zu den eigenen Augen.
        state.taken = { eyes: eyesOf(state.skat), tricks: 0 };
        state.call = call;
        state.phase = 'play';
        state.turn = state.table[0]!;
        state.said = { id, what: 'call' };
        return { state };
      }
      case 'play': {
        const game = state.call?.game;
        if (state.phase !== 'play' || !game || !hand.includes(move.card) || !skatLegal(hand, state.trick, game).includes(move.card)) return null;
        state.hands[id] = without(hand, move.card);
        state.trick.push({ id, card: move.card });
        if (state.trick.length < 3) {
          state.turn = state.table[(state.table.indexOf(id) + 1) % 3]!;
          return { state };
        }
        const winner = skatWinner(state.trick, game);
        state.last = { cards: state.trick, winner };
        if (winner === state.declarer) {
          state.taken.tricks++;
          state.taken.eyes += eyesOf(state.trick.map((t) => t.card));
        }
        state.trick = [];
        state.turn = winner;
        state.played++;
        if (state.played === 10 || (game === 'null' && winner === state.declarer)) score(state);
        return { state };
      }
    }
  },
  sync(old, ctx) {
    const here = hereIds(ctx);
    if (old.phase === 'done' || old.seats.every((s) => here.includes(s.id))) return { state: old };
    const state = copy(old);
    return { state: { ...state, step: state.step + 1, phase: 'done', result: null, said: null, winners: [] } };
  },
  key: (state) => `${state.round}:${state.step}`,
  wakeAt: () => null,
  wake: (state) => ({ state }),
  view(state, viewer) {
    const { phase, declarer, call, bid } = state;
    const open = phase === 'over' || phase === 'done';
    const hand = state.hands[viewer] ?? [];
    return {
      phase, round: state.round, deal: state.deal, deals: state.rounds * state.seats.length, step: state.step,
      seats: state.seats.map((s) => ({
        id: s.id, score: s.score, count: state.hands[s.id]?.length ?? 0, out: !state.table.includes(s.id), passed: bid.passed.includes(s.id),
      })),
      dealer: state.seats[state.dealer]!.id, turn: open ? null : state.turn, bid: bid.value, asked: bid.asked,
      next: SKAT_BIDS.find((n) => n > bid.value) ?? null, declarer, call, hand,
      legal: phase === 'play' && state.turn === viewer ? skatLegal(hand, state.trick, call!.game) : [],
      shown: phase === 'play' && call?.ouvert ? state.hands[declarer!]! : null,
      trick: state.trick, last: state.last, result: state.result, winners: state.winners, said: state.said,
    };
  },
};
