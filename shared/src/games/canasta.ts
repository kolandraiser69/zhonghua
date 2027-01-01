import { CANASTA_CARDS, CANASTA_GOALS, canastaRank, canastasNeeded, canastaValue, isBlackThree, isRedThree, isWild, openingFor } from '../cardgames.ts';
import type { CanastaGroup, CanastaMove, CanastaView } from '../views.ts';
import { shuffle } from './cards.ts';
import { hereIds, lineup, parsePartner } from './cardtable.ts';
import { copy, isRecord, type Ctx, type GameModule } from './module.ts';

interface Options {
  goal: number;
  partner: string | null;
}
interface Seat {
  id: string;
  team: number;
  hand: number[];
  /** Hat in diesem Spiel schon etwas ausgelegt. Sonst zählt Ausmachen doppelt. */
  laid: boolean;
}
interface Team {
  points: number;
  /** Nach Wert. Dreien nur schwarz und nur beim Ausmachen. */
  melds: Record<string, number[]>;
  reds: number[];
}
export interface CanastaState extends Options {
  round: number;
  deal: number;
  step: number;
  phase: CanastaView['phase'];
  seats: Seat[];
  teams: Team[];
  dealer: number;
  turn: number;
  stock: number[];
  pile: number[];
  frozen: boolean;
  /** Erst in diesem Zug zum ersten Mal ausgelegt. */
  fresh: boolean;
  result: CanastaView['result'];
  winners: string[];
  said: CanastaView['said'];
}

const sum = (cards: readonly number[]) => cards.reduce((n, c) => n + canastaValue(c), 0);
const opened = (team: Team) => Object.keys(team.melds).length > 0;
const canastas = (team: Team) => Object.values(team.melds).filter((m) => m.length >= 7).length;

/** Mindestens drei Karten, davon zwei echte, und höchstens drei wilde. */
export function meldOk(rank: string, cards: readonly number[]): boolean {
  const wild = cards.filter(isWild).length;
  if (cards.length < 3 || cards.some((c) => !isWild(c) && canastaRank(c) !== rank) || isWild(cards.find((c) => !isWild(c)) ?? 0) ) return false;
  if (rank === '3') return wild === 0 && cards.every(isBlackThree);
  return rank !== '2' && rank !== '*' && cards.length - wild >= 2 && wild <= 3;
}

/** Zieht Karten. Rote Dreien liegen sofort aus und werden ersetzt. `false`: Der Stapel ist leer. */
function draw(state: CanastaState, seat: Seat, count: number): boolean {
  for (let n = 0; n < count; ) {
    const card = state.stock.pop();
    if (card === undefined) return false;
    if (isRedThree(card)) state.teams[seat.team]!.reds.push(card);
    else {
      seat.hand.push(card);
      n++;
    }
  }
  return true;
}

function deal(state: CanastaState, ctx: Ctx): void {
  const people = state.seats.length;
  state.deal++;
  state.stock = shuffle(Array.from({ length: CANASTA_CARDS }, (_, i) => i), ctx.random);
  for (const team of state.teams) Object.assign(team, { melds: {}, reds: [] });
  for (const seat of state.seats) {
    Object.assign(seat, { hand: [], laid: false });
    draw(state, seat, people === 2 ? 15 : people === 3 ? 13 : 11);
  }
  state.pile = [];
  // Liegt eine wilde Karte oder eine rote Drei offen, kommt noch eine darauf, und der Haufen ist gesperrt.
  do state.pile.push(state.stock.pop()!);
  while (isWild(state.pile.at(-1)!) || isRedThree(state.pile.at(-1)!));
  Object.assign(state, { frozen: state.pile.length > 1, phase: 'draw', turn: (state.dealer + 1) % people, fresh: false, result: null } satisfies Partial<CanastaState>);
}

function begin(options: Options, round: number, order: string[], ctx: Ctx): CanastaState | null {
  const here = hereIds(ctx, true);
  const same = order.length === here.length && order.every((id) => here.includes(id));
  const ids = same ? order : lineup(here, options.partner);
  if (ids.length < 2 || ids.length > 4) return null;
  const teams = ids.length === 4 ? 2 : ids.length;
  const state: CanastaState = {
    ...options, round, deal: 0, step: 0, phase: 'draw', seats: ids.map((id, i) => ({ id, team: i % teams, hand: [], laid: false })),
    teams: Array.from({ length: teams }, () => ({ points: 0, melds: {}, reds: [] })), dealer: ctx.random(ids.length), turn: 0, stock: [], pile: [], frozen: false, fresh: false,
    result: null, winners: [], said: null,
  };
  deal(state, ctx);
  return state;
}

function finish(state: CanastaState, out: Seat | null): void {
  state.result = state.teams.map((team, i) => {
    const melded = Object.values(team.melds);
    const open = melded.length > 0;
    const reds = team.reds.length === 4 ? 800 : team.reds.length * 100;
    const row = {
      cards: melded.reduce((n, m) => n + sum(m), 0),
      canastas: melded.filter((m) => m.length >= 7).reduce((n, m) => n + (m.some(isWild) ? 300 : 500), 0),
      reds: open ? reds : -reds,
      out: out?.team === i ? (out.laid && !state.fresh ? 100 : 200) : 0,
      left: -state.seats.filter((s) => s.team === i).reduce((n, s) => n + sum(s.hand), 0),
    };
    const total = row.cards + row.canastas + row.reds + row.out + row.left;
    team.points += total;
    return { ...row, total, outBy: out?.team === i ? out.id : null };
  });
  const best = Math.max(...state.teams.map((t) => t.points));
  state.phase = best >= state.goal ? 'done' : 'over';
  if (state.phase === 'done') state.winners = state.seats.filter((s) => state.teams[s.team]!.points === best).map((s) => s.id);
}

/** Legt Gruppen aus der Hand aus. `extra` ist die oberste Karte des Haufens und gehört zur ersten Gruppe. */
function lay(state: CanastaState, seat: Seat, groups: readonly CanastaGroup[], extra: number | null): boolean {
  const team = state.teams[seat.team]!;
  const used = groups.flatMap((g) => g.cards);
  if (groups.length === 0 || new Set(used).size !== used.length || used.some((c) => !seat.hand.includes(c)) || new Set(groups.map((g) => g.rank)).size !== groups.length) return false;
  const first = !opened(team);
  for (const [i, { rank, cards }] of groups.entries()) {
    const added = i === 0 && extra !== null ? [extra, ...cards] : cards;
    const meld = [...(Object.hasOwn(team.melds, rank) ? team.melds[rank]! : []), ...added];
    if (added.length === 0 || !meldOk(rank, meld)) return false;
    team.melds[rank] = meld;
  }
  if (first && sum(used) + (extra === null ? 0 : canastaValue(extra)) < openingFor(team.points)) return false;
  seat.hand = seat.hand.filter((c) => !used.includes(c));
  if (!seat.laid) {
    seat.laid = true;
    state.fresh = true;
  }
  return true;
}

/** Ohne genug Canastas muss nach dem Ablegen noch eine Karte übrig sein. */
const mayEnd = (state: CanastaState, seat: Seat) => canastas(state.teams[seat.team]!) >= canastasNeeded(state.seats.length);
/** Schwarze Dreien darf man nur auslegen, wenn man damit ausmacht. */
function handOk(state: CanastaState, seat: Seat): boolean {
  if (Object.hasOwn(state.teams[seat.team]!.melds, '3')) return seat.hand.length <= 1 && mayEnd(state, seat);
  return seat.hand.length >= 2 || mayEnd(state, seat);
}

export const canasta: GameModule<CanastaState, CanastaMove, Options, CanastaView> = {
  parseOptions(input) {
    const goal = isRecord(input) && CANASTA_GOALS.find((n) => n === input.goal);
    return goal && isRecord(input) ? { goal, partner: parsePartner(input.partner) } : null;
  },
  start(options, ctx) {
    const state = begin(options, 1, [], ctx);
    return state && { state };
  },
  parseMove(input) {
    if (!isRecord(input)) return null;
    const isCard = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) < CANASTA_CARDS;
    switch (input.type) {
      case 'draw':
      case 'next':
        return { type: input.type };
      case 'discard':
        return isCard(input.card) ? { type: 'discard', card: input.card } : null;
      case 'meld':
      case 'take': {
        if (!Array.isArray(input.groups) || input.groups.length === 0 || input.groups.length > 14) return null;
        const groups: CanastaGroup[] = [];
        for (const g of input.groups as unknown[]) {
          if (!isRecord(g) || typeof g.rank !== 'string' || !/^[3-9TJQKA]$/.test(g.rank) || !Array.isArray(g.cards) || g.cards.length > 60 || !g.cards.every(isCard)) return null;
          groups.push({ rank: g.rank, cards: g.cards as number[] });
        }
        return { type: input.type, groups };
      }
      default:
        return null;
    }
  },
  move(old, id, move, ctx) {
    const state = copy(old);
    state.step++;
    state.said = null;
    const at = state.seats.findIndex((s) => s.id === id);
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
    const team = state.teams[seat.team]!;
    switch (move.type) {
      case 'draw':
        if (state.phase !== 'draw') return null;
        state.phase = 'play';
        state.said = { id, what: 'draw' };
        if (state.stock.length === 0 || !draw(state, seat, Math.min(state.stock.length, state.seats.length === 2 ? 2 : 1))) finish(state, null);
        return { state };
      case 'take': {
        const top = state.pile.at(-1);
        if (state.phase !== 'draw' || top === undefined || isWild(top) || canastaRank(top) === '3') return null;
        const [group] = move.groups;
        const rank = canastaRank(top);
        if (group!.rank !== rank) return null;
        const naturals = group!.cards.filter((c) => !isWild(c)).length;
        const wilds = group!.cards.length - naturals;
        const pair = naturals >= 2;
        // Ohne Sperre genügt eine echte mit einer wilden Karte oder eine eigene Meldung mit diesem Wert.
        const easy = opened(team) && !state.frozen && (Object.hasOwn(team.melds, rank) || (naturals === 1 && wilds >= 1));
        if ((!pair && !easy) || !lay(state, seat, move.groups, top)) return null;
        for (const card of state.pile.slice(0, -1)) (isRedThree(card) ? team.reds : seat.hand).push(card);
        state.said = { id, what: 'take', n: state.pile.length };
        state.pile = [];
        state.frozen = false;
        state.phase = 'play';
        if (!handOk(state, seat)) return null;
        if (seat.hand.length === 0) finish(state, seat);
        return { state };
      }
      case 'meld': {
        const before = canastas(team);
        if (state.phase !== 'play' || !lay(state, seat, move.groups, null) || !handOk(state, seat)) return null;
        if (canastas(team) > before) state.said = { id, what: 'canasta' };
        if (seat.hand.length === 0) finish(state, seat);
        return { state };
      }
      case 'discard':
        if (state.phase !== 'play' || !seat.hand.includes(move.card) || (seat.hand.length === 1 && !mayEnd(state, seat))) return null;
        seat.hand = seat.hand.filter((c) => c !== move.card);
        state.pile.push(move.card);
        if (isWild(move.card)) state.frozen = true;
        if (seat.hand.length === 0) {
          finish(state, seat);
          state.said = { id, what: 'out' };
          return { state };
        }
        state.turn = (at + 1) % state.seats.length;
        state.fresh = false;
        state.phase = 'draw';
        return { state };
    }
  },
  sync(old, ctx) {
    const here = hereIds(ctx);
    if (old.phase === 'done' || old.seats.every((s) => here.includes(s.id))) return { state: old };
    const state = copy(old);
    const rest = state.seats.filter((s) => here.includes(s.id)).map((s) => s.id);
    return { state: { ...state, step: state.step + 1, phase: 'done', result: null, said: null, winners: state.seats.length === 2 ? rest : [] } };
  },
  key: (state) => `${state.round}:${state.step}`,
  wakeAt: () => null,
  wake: (state) => ({ state }),
  view(state, viewer) {
    const open = state.phase === 'over' || state.phase === 'done';
    return {
      phase: state.phase, round: state.round, deal: state.deal, step: state.step, goal: state.goal,
      seats: state.seats.map((s) => ({ id: s.id, team: s.team, count: s.hand.length })),
      teams: state.teams.map((t) => ({
        points: t.points, reds: t.reds, opening: opened(t) ? 0 : openingFor(t.points), melds: Object.entries(t.melds).map(([rank, cards]) => ({ rank, cards })),
      })),
      needed: canastasNeeded(state.seats.length),
      dealer: state.seats[state.dealer]!.id, turn: open ? null : state.seats[state.turn]!.id, stock: state.stock.length, pile: state.pile.length, top: state.pile.at(-1) ?? null,
      frozen: state.frozen, hand: state.seats.find((s) => s.id === viewer)?.hand ?? [], result: state.result, winners: state.winners, said: state.said,
    };
  },
};
