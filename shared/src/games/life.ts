import {
  COURSE_COST, DUEL, GIFT, KID_WORTH, LIFE_EVENTS, LIFE_HOUSES, LIFE_JOBS, LIFE_MAX, LIFE_SPOTS, LIFE_STOPS, LOAN, LOAN_BACK, LUCKY_PAYS, MEMORY_WORTH, PAY_BONUS, RAISE, RAISES_MAX, RETIRE, RISK_WINS, RISKS,
  SPIN, STUDY_COST, WED_MEMORIES, type LifeAsk, type LifeLog, type LifeView,
} from '../life.ts';
import { cell } from './duel.ts';
import { copy, isRecord, type Ctx, type GameModule } from './module.ts';

interface Person {
  id: string;
  token: number;
  at: number;
  /** Welcher Weg an der nächsten Gabelung, sonst `null`. */
  way: number | null;
  cash: number;
  loans: number;
  degree: boolean;
  job: number | null;
  raises: number;
  house: number | null;
  partner: boolean;
  kids: number;
  /** Werte der Erinnerungen. Sie bleiben bis zum Ende auf dem Server. */
  memories: number[];
  lucky: number | null;
  retired: number | null;
  sale: number;
}
export interface LifeState {
  round: number;
  step: number;
  phase: LifeView['phase'];
  turn: number;
  seats: Person[];
  ask: LifeAsk | null;
  offers: number[];
  spin: number | null;
  spins: number;
  log: LifeLog[];
  result: LifeView['result'];
}
export type LifeMove =
  | { type: 'spin' | 'next' }
  | { type: 'way'; way: number }
  | { type: 'pick'; n: number | null }
  | { type: 'wed'; yes: boolean }
  | { type: 'duel'; id: string };

const START_CASH = 100;
const players = (ctx: Ctx) => ctx.seats.filter((s) => s.role === 'player');
const active = (s: LifeState): Person => s.seats[s.turn]!;
const salaryOf = (p: Person): number => (p.job === null ? 0 : LIFE_JOBS[p.job]!.pay + p.raises * RAISE);

function note(s: LifeState, id: string, type: LifeLog['type'], extra: Partial<LifeLog> = {}): void {
  s.log = [...s.log, { n: (s.log.at(-1)?.n ?? 0) + 1, id, type, ...extra }].slice(-24);
}
/** Reicht das Geld nicht, kommt der Kredit von selbst. */
function pay(s: LifeState, p: Person, amount: number): void {
  p.cash += amount;
  let taken = 0;
  while (p.cash < 0) {
    p.cash += LOAN;
    p.loans++;
    taken++;
  }
  if (taken) note(s, p.id, 'loan', { amount: taken * LOAN });
}
function remember(s: LifeState, p: Person, count: number, ctx: Ctx): void {
  for (let i = 0; i < count; i++) p.memories.push(MEMORY_WORTH[ctx.random(MEMORY_WORTH.length)]!);
  note(s, p.id, 'memory', { amount: count });
}
function raise(s: LifeState, p: Person): void {
  if (p.raises < RAISES_MAX) p.raises++;
  note(s, p.id, 'raise', { amount: RAISE });
}

function begin(ids: string[], first: number, round: number): LifeState {
  return {
    round, step: 0, phase: 'choose', turn: first, ask: 'way', offers: [], spin: null, spins: 0, log: [], result: null,
    seats: ids.map((id, token) => ({
      id, token, at: 0, way: null, cash: START_CASH, loans: 0, degree: false, job: null, raises: 0, house: null, partner: false, kids: 0, memories: [], lucky: null, retired: null, sale: 0,
    })),
  };
}

const total = (p: Person): number => p.cash + p.sale + p.kids * KID_WORTH + p.memories.reduce((a, b) => a + b, 0) - p.loans * LOAN_BACK;
const winnersOf = (s: LifeState): string[] => {
  if (s.result !== 'finished') return [];
  const best = Math.max(...s.seats.map(total));
  return s.seats.filter((p) => total(p) === best).map((p) => p.id);
};

function ask(s: LifeState, what: LifeAsk | null, offers: number[] = []): void {
  Object.assign(s, { phase: what ? 'choose' : 'spin', ask: what, offers });
  s.step++;
}
function nextTurn(s: LifeState): void {
  if (s.seats.every((p) => p.retired !== null)) {
    Object.assign(s, { phase: 'done', ask: null, offers: [], result: 'finished' });
    s.step++;
    return;
  }
  do s.turn = (s.turn + 1) % s.seats.length;
  while (active(s).retired !== null);
  // Ganz am Anfang steht die Wahl zwischen Lehre und Studium.
  ask(s, active(s).at === 0 && active(s).way === null ? 'way' : null);
}

function draw(all: number[], count: number, ctx: Ctx): number[] {
  const pool = [...all];
  const out: number[] = [];
  while (out.length < count && pool.length) out.push(pool.splice(ctx.random(pool.length), 1)[0]!);
  return out.sort((a, b) => a - b);
}
function askJob(s: LifeState, p: Person, ctx: Ctx): void {
  const taken = new Set(s.seats.map((x) => x.job));
  const open = LIFE_JOBS.flatMap((job, i) => (!taken.has(i) && 'degree' in job === p.degree ? [i] : []));
  ask(s, 'job', draw(open, 2, ctx));
}

function walk(s: LifeState, p: Person, steps: number, ctx: Ctx): void {
  for (let i = 0; i < steps; i++) {
    const { next } = LIFE_SPOTS[p.at]!;
    if (next.length === 0) break;
    p.at = next.length > 1 ? next[p.way ?? 0]! : next[0]!;
    p.way = null;
    const { type } = LIFE_SPOTS[p.at]!;
    if (type === 'pay') {
      const amount = salaryOf(p) + (i === steps - 1 ? PAY_BONUS : 0);
      pay(s, p, amount);
      note(s, p.id, 'pay', { amount });
    }
    if (LIFE_STOPS.includes(type)) break;
  }
  land(s, p, ctx);
}

function happen(s: LifeState, p: Person, index: number, ctx: Ctx): void {
  const event = LIFE_EVENTS[index]!;
  const others = s.seats.filter((x) => x !== p);
  const amount = event.type === 'kids' ? event.amount * p.kids : event.type === 'each' ? event.amount * others.length : event.type === 'cash' ? event.amount : 0;
  note(s, p.id, 'event', { what: index, amount: Math.abs(amount) });
  if (event.type === 'each') for (const other of others) pay(s, other, -event.amount);
  if (amount !== 0) pay(s, p, amount);
  if (event.type === 'memory') remember(s, p, 1, ctx);
  if (event.type === 'raise') raise(s, p);
  if (event.type === 'go') return walk(s, p, event.steps, ctx);
  nextTurn(s);
}

function land(s: LifeState, p: Person, ctx: Ctx): void {
  const { type } = LIFE_SPOTS[p.at]!;
  switch (type) {
    case 'event':
      return happen(s, p, ctx.random(LIFE_EVENTS.length), ctx);
    case 'kid':
    case 'twins':
      p.kids += type === 'kid' ? 1 : 2;
      note(s, p.id, type);
      break;
    case 'raise':
      raise(s, p);
      break;
    case 'tax': {
      const amount = Math.round(salaryOf(p) / 2);
      pay(s, p, -amount);
      note(s, p.id, 'tax', { amount });
      break;
    }
    case 'memory':
      remember(s, p, 1, ctx);
      break;
    case 'lucky':
      return ask(s, 'lucky', Array.from({ length: SPIN }, (_, i) => i + 1).filter((n) => !s.seats.some((x) => x !== p && x.lucky === n)));
    case 'risk':
      return ask(s, 'risk');
    case 'duel':
      return ask(s, 'duel');
    case 'wedding':
      return ask(s, 'wedding');
    case 'house':
      return ask(s, 'house', draw(LIFE_HOUSES.flatMap((_, i) => (s.seats.some((x) => x.house === i) ? [] : [i])), 2, ctx));
    case 'family':
    case 'course':
      return ask(s, 'way');
    case 'job':
      return askJob(s, p, ctx);
    case 'job2':
      p.degree = true;
      return askJob(s, p, ctx);
    case 'end': {
      const place = s.seats.filter((x) => x.retired !== null).length;
      const bonus = RETIRE[place] ?? 0;
      p.retired = place + 1;
      p.cash += bonus;
      if (p.house !== null) {
        const house = LIFE_HOUSES[p.house]!;
        p.sale = ctx.random(2) === 1 ? house.high : house.low;
      }
      note(s, p.id, 'retire', { what: place + 1, amount: bonus });
      break;
    }
    default:
  }
  nextTurn(s);
}

/** Wer diese Glückszahl hat, verdient mit, egal wer dreht. */
function luckyPays(s: LifeState, n: number): void {
  for (const p of s.seats) {
    if (p.lucky !== n) continue;
    p.cash += LUCKY_PAYS;
    note(s, p.id, 'luckyPaid', { amount: LUCKY_PAYS, what: n });
  }
}

function choose(s: LifeState, p: Person, move: LifeMove, ctx: Ctx): boolean {
  switch (s.ask) {
    case 'way': {
      if (move.type !== 'way') return false;
      p.way = move.way;
      const { type } = LIFE_SPOTS[p.at]!;
      if (type === 'start' && move.way === 1) {
        p.degree = true;
        pay(s, p, -STUDY_COST);
        note(s, p.id, 'study', { amount: STUDY_COST });
      }
      if (type === 'course' && move.way === 0) {
        pay(s, p, -COURSE_COST);
        note(s, p.id, 'course', { amount: COURSE_COST });
      }
      ask(s, null);
      return true;
    }
    case 'job':
      if (move.type !== 'pick') return false;
      // Bei der Weiterbildung darf man den alten Beruf behalten.
      if (move.n === null ? p.job === null : !s.offers.includes(move.n)) return false;
      if (move.n !== null) {
        p.job = move.n;
        note(s, p.id, 'job', { what: move.n });
      }
      ask(s, null);
      return true;
    case 'house':
      if (move.type !== 'pick' || (move.n !== null && !s.offers.includes(move.n))) return false;
      if (move.n === null) note(s, p.id, 'rent');
      else {
        p.house = move.n;
        pay(s, p, -LIFE_HOUSES[move.n]!.price);
        note(s, p.id, 'house', { what: move.n });
      }
      ask(s, null);
      return true;
    case 'wedding':
      if (move.type !== 'wed') return false;
      if (move.yes) {
        p.partner = true;
        const guests = s.seats.filter((x) => x !== p);
        for (const guest of guests) pay(s, guest, -GIFT);
        pay(s, p, GIFT * guests.length);
        note(s, p.id, 'wed', { amount: GIFT * guests.length });
        // Zu zweit wäre das Fest sonst ein schlechter Tausch.
        remember(s, p, 1, ctx);
      } else {
        note(s, p.id, 'single');
        remember(s, p, WED_MEMORIES, ctx);
      }
      ask(s, null);
      return true;
    case 'lucky':
      if (move.type !== 'pick' || move.n === null || !s.offers.includes(move.n)) return false;
      p.lucky = move.n;
      note(s, p.id, 'lucky', { what: move.n });
      nextTurn(s);
      return true;
    case 'risk': {
      const stake = move.type === 'pick' ? RISKS.find((x) => x === move.n) : undefined;
      if (stake === undefined || stake > p.cash) return false;
      if (stake > 0) {
        const n = ctx.random(SPIN) + 1;
        const won = n >= RISK_WINS;
        pay(s, p, won ? stake : -stake);
        note(s, p.id, won ? 'riskWon' : 'riskLost', { amount: stake, what: n });
      }
      nextTurn(s);
      return true;
    }
    case 'duel': {
      const other = move.type === 'duel' ? s.seats.find((x) => x.id === move.id && x !== p) : undefined;
      if (!other) return false;
      let [a, b] = [0, 0];
      while (a === b) [a, b] = [ctx.random(SPIN) + 1, ctx.random(SPIN) + 1];
      const won = a > b;
      pay(s, won ? other : p, -DUEL);
      pay(s, won ? p : other, DUEL);
      note(s, p.id, won ? 'duelWon' : 'duelLost', { to: other.id, amount: DUEL });
      nextTurn(s);
      return true;
    }
    default:
      return false;
  }
}

export const life: GameModule<LifeState, LifeMove, Record<string, never>, LifeView> = {
  parseOptions: (input) => (isRecord(input) ? {} : null),
  start(_options, ctx) {
    const ids = players(ctx).map((p) => p.id);
    return ids.length < 2 || ids.length > LIFE_MAX ? null : { state: begin(ids, ctx.random(ids.length), 1) };
  },
  parseMove(input) {
    if (!isRecord(input)) return null;
    const { type } = input;
    if (type === 'spin' || type === 'next') return { type };
    if (type === 'way') return input.way === 0 || input.way === 1 ? { type, way: input.way } : null;
    if (type === 'wed') return typeof input.yes === 'boolean' ? { type, yes: input.yes } : null;
    if (type === 'duel') return typeof input.id === 'string' ? { type, id: input.id } : null;
    if (type !== 'pick') return null;
    if (input.n === null) return { type, n: null };
    const n = cell(input.n, 100);
    return n === null ? null : { type, n };
  },
  move(old, id, move, ctx) {
    if (move.type === 'next') {
      const ids = players(ctx).map((p) => p.id);
      if (old.phase !== 'done' || !ids.includes(id) || ids.length < 2 || ids.length > LIFE_MAX) return null;
      return { state: begin(ids, old.round % ids.length, old.round + 1) };
    }
    if (old.phase === 'done' || active(old).id !== id) return null;
    const s = copy(old);
    const p = active(s);
    if (s.phase === 'choose') return choose(s, p, move, ctx) ? { state: s } : null;
    if (move.type !== 'spin') return null;
    const n = ctx.random(SPIN) + 1;
    s.spin = n;
    s.spins++;
    note(s, id, 'spin', { what: n });
    luckyPays(s, n);
    walk(s, p, n, ctx);
    return { state: s };
  },
  sync(old, ctx) {
    if (old.phase === 'done') return { state: old };
    const here = old.seats.filter((p) => ctx.seats.some((x) => x.id === p.id));
    if (here.length === old.seats.length) return { state: old };
    const s = copy(old);
    const turn = active(s);
    const stays = here.some((p) => p.id === turn.id);
    const order = [...s.seats.slice(s.turn + 1), ...s.seats.slice(0, s.turn)];
    const keep = (p: Person) => here.some((x) => x.id === p.id);
    s.seats = s.seats.filter(keep);
    if (s.seats.length < 2) {
      Object.assign(s, { phase: 'done', ask: null, offers: [], result: 'left', turn: 0 });
      s.step++;
      return { state: s };
    }
    if (stays) s.turn = s.seats.findIndex((p) => p.id === turn.id);
    else {
      const next = order.find((p) => keep(p))!;
      s.turn = (s.seats.findIndex((p) => p.id === next.id) + s.seats.length - 1) % s.seats.length;
      nextTurn(s);
    }
    return { state: s };
  },
  key: (s) => `${s.round}:${s.step}`,
  wakeAt: () => null,
  wake: (state) => ({ state }),
  view(s) {
    const done = s.phase === 'done';
    return {
      phase: s.phase, round: s.round, step: s.step, turn: done ? null : active(s).id, ask: s.ask, offers: s.offers, spin: s.spin, spins: s.spins, log: s.log, result: s.result, winners: winnersOf(s),
      seats: s.seats.map((p) => ({
        id: p.id, token: p.token, at: p.at, cash: p.cash, loans: p.loans, degree: p.degree, job: p.job, salary: salaryOf(p), house: p.house, partner: p.partner, kids: p.kids, memories: p.memories.length, lucky: p.lucky, retired: p.retired,
        final: done && s.result === 'finished' ? { house: p.sale, kids: p.kids * KID_WORTH, memories: p.memories.reduce((a, b) => a + b, 0), loans: p.loans * LOAN_BACK, total: total(p) } : null,
      })),
    };
  },
};
