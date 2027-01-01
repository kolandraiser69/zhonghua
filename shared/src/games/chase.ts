import { CHASE_MAX, CHASE_MIN, chasePieces, TICKETS, type ChaseMove, type ChaseView, type PhantomRide, type Ticket } from '../chase.ts';
import { CITY_STOPS, cityNext } from '../city.ts';
import { shuffle } from './cards.ts';
import { hereIds, parsePartner } from './cardtable.ts';
import { copy, isRecord, type Ctx, type GameModule } from './module.ts';

interface Options {
  /** Wer flieht. `null`: Das Los entscheidet. */
  phantom: string | null;
}
export interface ChaseState {
  round: number;
  step: number;
  phase: ChaseView['phase'];
  /** Das Phantom steht immer vorn. */
  ids: string[];
  pieces: ChaseView['pieces'];
  nights: number;
  shows: number[];
  at: number;
  path: number[];
  log: PhantomRide[];
  hidden: number;
  twice: number;
  again: boolean;
  /** Platz in `pieces`, -1 ist das Phantom. */
  turn: number;
  result: ChaseView['result'];
}

/** Gemessen mit Computerpartien: Je weniger jagen, desto länger dauert die Flucht. */
export const NIGHTS: Record<number, number> = { 3: 13, 4: 11, 5: 8 };
const PURSE: Record<Ticket, number> = { taxi: 10, tram: 7, metro: 3 };

const taken = (s: ChaseState, but = -1) => s.pieces.filter((_, i) => i !== but).map((p) => p.at);

/** Was die Figur oder das Phantom gerade darf. */
function options(s: ChaseState): ChaseView['legal'] {
  const found = new Map<number, PhantomRide[]>();
  const add = (to: number, by: PhantomRide) => {
    const list = found.get(to) ?? [];
    if (!list.includes(by)) found.set(to, [...list, by]);
  };
  const piece = s.pieces[s.turn];
  const blocked = taken(s, s.turn);
  for (const { to, by } of cityNext(piece ? piece.at : s.at)) {
    if (blocked.includes(to)) continue;
    if (by !== 'ferry' && (!piece || piece.tickets[by] > 0)) add(to, by);
    if (!piece && s.hidden > 0) add(to, 'hidden');
  }
  return [...found].map(([to, by]) => ({ to, by })).sort((a, b) => a.to - b.to);
}

const end = (s: ChaseState, result: NonNullable<ChaseState['result']>) => Object.assign(s, { phase: 'done', result } satisfies Partial<ChaseState>);

/** Weiter zur nächsten Figur, die fahren kann, sonst zum Phantom. */
function pass(s: ChaseState): void {
  while (++s.turn < s.pieces.length) if (options(s).length > 0) return;
  s.turn = -1;
  if (s.log.length >= s.nights) end(s, 'escaped');
  else if (options(s).length === 0) end(s, 'stuck');
}

function begin(round: number, ids: string[], ctx: Ctx): ChaseState {
  const count = chasePieces(ids.length);
  const hunters = ids.slice(1);
  for (;;) {
    const spots = shuffle(CITY_STOPS.map((_, i) => i), ctx.random);
    const pieces = spots.slice(0, count).map((at, i) => ({ owner: hunters[i % hunters.length]!, at, tickets: { ...PURSE } }));
    // Niemand steht schon beim Start neben dem Phantom.
    const at = spots.slice(count).find((spot) => cityNext(spot).every(({ to }) => pieces.every((p) => p.at !== to && cityNext(to).every((n) => n.by !== 'taxi' || n.to !== p.at))));
    if (at === undefined) continue;
    const nights = NIGHTS[count]!;
    // Fünf Figuren sehen zusammen viel, darum zeigt es sich dann seltener.
    const shows = Array.from({ length: nights }, (_, i) => i + 1).filter((n) => n === nights || n % (count > 4 ? 4 : 3) === 0);
    return { round, step: 0, phase: 'play', ids, pieces, nights, shows, at, path: [at], log: [], hidden: count, twice: count > 4 ? 3 : 2, again: false, turn: -1, result: null };
  }
}

export const chase: GameModule<ChaseState, ChaseMove, Options, ChaseView> = {
  parseOptions: (input) => (isRecord(input) ? { phantom: parsePartner(input.phantom) } : null),
  start({ phantom }, ctx) {
    const here = hereIds(ctx, true);
    if (here.length < CHASE_MIN || here.length > CHASE_MAX) return null;
    const first = phantom ?? here[ctx.random(here.length)]!;
    if (!here.includes(first)) return null;
    return { state: begin(1, [first, ...here.filter((id) => id !== first)], ctx) };
  },
  parseMove(input) {
    if (!isRecord(input)) return null;
    if (input.type === 'next') return { type: 'next' };
    const { type, to, twice } = input;
    const by = ([...TICKETS, 'hidden'] as const).find((x) => x === input.by);
    if (type !== 'go' || !by || typeof to !== 'number' || !Number.isInteger(to) || (twice !== undefined && typeof twice !== 'boolean')) return null;
    return { type: 'go', to, by, twice: twice === true };
  },
  move(old, id, move, ctx) {
    if (move.type === 'next') {
      const here = hereIds(ctx, true);
      if (old.phase !== 'done' || !here.includes(id) || here.length < CHASE_MIN || here.length > CHASE_MAX) return null;
      // Reihum flieht die nächste Person.
      const order = [...old.ids.filter((x) => here.includes(x)), ...here.filter((x) => !old.ids.includes(x))];
      return { state: begin(old.round + 1, order[0] === old.ids[0] ? [...order.slice(1), order[0]!] : order, ctx) };
    }
    const s = copy(old);
    const piece = s.pieces[s.turn];
    if (s.phase === 'done' || id !== (piece ? piece.owner : s.ids[0])) return null;
    if (!options(s).some((o) => o.to === move.to && o.by.includes(move.by))) return null;
    s.step++;
    if (piece) {
      if (move.twice || move.by === 'hidden') return null;
      piece.at = move.to;
      piece.tickets[move.by]--;
      if (piece.at === s.at) end(s, 'caught');
      else pass(s);
      return { state: s };
    }
    if (move.twice) {
      if (s.again || s.twice === 0 || s.log.length + 2 > s.nights) return null;
      s.twice--;
    }
    if (move.by === 'hidden') s.hidden--;
    s.at = move.to;
    s.path.push(s.at);
    s.log.push(move.by);
    s.again = move.twice;
    if (!s.again) pass(s);
    else if (options(s).length === 0) end(s, 'stuck');
    return { state: s };
  },
  sync(old, ctx) {
    const here = hereIds(ctx);
    if (old.phase === 'done' || old.ids.every((id) => here.includes(id))) return { state: old };
    const s = copy(old);
    s.step++;
    const hunters = s.ids.slice(1).filter((id) => here.includes(id));
    if (!here.includes(s.ids[0]!) || hunters.length === 0) return { state: end(s, 'left') };
    // Die Figuren der Gegangenen führt jemand anderes weiter.
    s.ids = [s.ids[0]!, ...hunters];
    s.pieces.forEach((p, i) => (p.owner = hunters.includes(p.owner) ? p.owner : hunters[i % hunters.length]!));
    return { state: s };
  },
  key: (s) => `${s.round}:${s.step}`,
  wakeAt: () => null,
  wake: (state) => ({ state }),
  view(s, viewer) {
    const done = s.phase === 'done';
    const phantom = s.ids[0]!;
    const turn = done ? null : (s.pieces[s.turn]?.owner ?? phantom);
    const { phase, round, step, nights, shows, pieces, hidden, twice, again, result } = s;
    return {
      phase, round, step, nights, shows, pieces, hidden, twice, again, result, phantom, turn,
      seats: s.ids.map((id) => ({ id, phantom: id === phantom })),
      piece: done || s.turn < 0 ? null : s.turn,
      log: s.log.map((ride, i) => ({ ride, at: done || viewer === phantom || shows.includes(i + 1) ? s.path[i + 1]! : null })),
      at: done || viewer === phantom ? s.at : null,
      legal: turn === viewer ? options(s) : [],
      path: done ? s.path : [],
      winners: !done ? [] : result === 'escaped' ? [phantom] : result === 'left' ? [] : s.ids.slice(1),
    };
  },
};
