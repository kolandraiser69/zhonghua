import { WIRE_LEVELS, WIRE_MIX, WIRE_TOOLS, WIRE_TOP, WIRES_MAX, WIRES_MIN, type WireLevel, type WireName, type WiresMove, type WiresView, type WireTool } from '../wires.ts';
import { shuffle } from './cards.ts';
import { hereIds } from './cardtable.ts';
import { copy, isRecord, type Ctx, type GameModule } from './module.ts';

interface Options {
  level: WireLevel;
}
interface Wire {
  name: WireName;
  after: number | null;
  cut: boolean;
  hint: boolean;
}
interface Seat {
  id: string;
  wires: Wire[];
  has: WireName[];
  probe: boolean;
}
export interface WiresState extends Options {
  round: number;
  step: number;
  phase: WiresView['phase'];
  seats: Seat[];
  turn: number;
  /** Wer noch einen ersten Zettel legt. */
  hints: number;
  mistakes: number;
  limit: number;
  yellow: WiresView['yellow'];
  red: WiresView['red'];
  tools: { tool: WireTool; number: number; used: boolean }[];
  pairs: WiresView['pairs'];
  last: WiresView['last'];
  result: WiresView['result'];
}

const place = (w: Wire) => (typeof w.name === 'number' ? w.name : w.after! + (w.name === 'yellow' ? 0.1 : 0.5));
const open = (seat: Seat) => seat.wires.filter((w) => !w.cut);
const allOpen = (s: WiresState) => s.seats.flatMap(open);
/** Gemessen mit Computerpartien. Ab fünf Personen hat jede wenig Drähte, darum zwei Zettel. */
const LIMIT: Record<number, number> = { 3: 3, 4: 4, 5: 4, 6: 5 };
const hintsFor = (people: number) => (people > 4 ? 2 : 1);

function begin({ level }: Options, round: number, order: string[], ctx: Ctx): WiresState | null {
  const here = hereIds(ctx, true);
  const ids = order.length === here.length && order.every((id) => here.includes(id)) ? [...order.slice(1), order[0]!] : here;
  if (ids.length < WIRES_MIN || ids.length > WIRES_MAX) return null;
  const mix = WIRE_MIX[level];
  const pick = (name: 'yellow' | 'red') => {
    const spots = shuffle(Array.from({ length: WIRE_TOP - 1 }, (_, i) => i + 1), ctx.random).slice(0, mix[name][1]);
    return { wires: spots.slice(0, mix[name][0]).map((after): Wire => ({ name, after, cut: false, hint: false })), spots: [...spots].sort((a, b) => a - b), count: mix[name][0] };
  };
  const [yellow, red] = [pick('yellow'), pick('red')];
  const blue = Array.from({ length: WIRE_TOP * 4 }, (_, i): Wire => ({ name: Math.floor(i / 4) + 1, after: null, cut: false, hint: false }));
  const all = shuffle([...blue, ...yellow.wires, ...red.wires], ctx.random);
  const numbers = shuffle(Array.from({ length: WIRE_TOP }, (_, i) => i + 1), ctx.random);
  return {
    level, round, step: 0, phase: 'hint', turn: 0, hints: ids.length * hintsFor(ids.length), mistakes: 0, limit: LIMIT[ids.length]!,
    seats: ids.map((id, i) => ({ id, wires: all.filter((_, n) => n % ids.length === i).sort((a, b) => place(a) - place(b)), has: [], probe: true })),
    yellow: { spots: yellow.spots, count: yellow.count }, red: { spots: red.spots, count: red.count },
    tools: WIRE_TOOLS.map((tool, i) => ({ tool, number: numbers[i]!, used: false })),
    pairs: [], last: null, result: null,
  };
}

const end = (s: WiresState, result: NonNullable<WiresView['result']>) => Object.assign(s, { phase: 'done', result } satisfies Partial<WiresState>);

/** Weiter zur nächsten Person mit Drähten. Wer nur noch rote hat, sichert sie dabei. */
function pass(s: WiresState): void {
  for (;;) {
    if (allOpen(s).length === 0) return void end(s, 'won');
    s.turn = (s.turn + 1) % s.seats.length;
    const rest = open(s.seats[s.turn]!);
    if (rest.length === 0) continue;
    if (rest.some((w) => w.name !== 'red')) return;
    for (const w of rest) w.cut = true;
  }
}

/** Was nach dem Schneiden nicht mehr stimmen kann, verschwindet von der Notiz. */
function tidy(s: WiresState, name: WireName, by: Seat): void {
  const gone = !allOpen(s).some((w) => w.name === name);
  for (const seat of s.seats) if (gone || seat === by) seat.has = seat.has.filter((n) => n !== name);
}

const isReady = (s: WiresState, number: number) => s.seats.flatMap((x) => x.wires).filter((w) => w.cut && w.name === number).length >= 2;
const isIndex = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < 32;

export const wires: GameModule<WiresState, WiresMove, Options, WiresView> = {
  parseOptions(input) {
    const level = isRecord(input) && WIRE_LEVELS.find((l) => l === input.level);
    return level ? { level } : null;
  },
  start(options, ctx) {
    const state = begin(options, 1, [], ctx);
    return state && { state };
  },
  parseMove(input) {
    if (!isRecord(input)) return null;
    const { type, at, mine, id } = input;
    if (type === 'next' || type === 'fuse') return { type };
    if (type === 'hint' || type === 'lamp') return isIndex(at) ? { type, at } : null;
    if (type === 'solo') return isIndex(mine) ? { type, mine } : null;
    if (typeof id !== 'string') return null;
    if (type === 'meter') return isIndex(at) ? { type, id, at } : null;
    if (type !== 'cut' || !isIndex(mine) || !Array.isArray(at) || at.length < 1 || at.length > 2 || !at.every(isIndex) || at[0] === at[1]) return null;
    return { type, id, mine, at: [...(at as number[])].sort((a, b) => a - b) };
  },
  move(old, id, move, ctx) {
    if (move.type === 'next') {
      if (old.phase !== 'done' || !hereIds(ctx).includes(id)) return null;
      const next = begin(old, old.round + 1, old.seats.map((s) => s.id), ctx);
      return next && { state: next };
    }
    const s = copy(old);
    const me = s.seats[s.turn]!;
    if (s.phase === 'done' || me.id !== id) return null;
    s.step++;
    /** Ein eigener Draht, der noch steckt und nicht rot ist. */
    const own = (at: number) => {
      const w = me.wires[at];
      return w && !w.cut && w.name !== 'red' ? w : null;
    };
    if (move.type === 'hint') {
      const w = own(move.at);
      if (s.phase !== 'hint' || !w || w.hint || typeof w.name !== 'number') return null;
      w.hint = true;
      s.turn = (s.turn + 1) % s.seats.length;
      if (--s.hints === 0) s.phase = 'play';
      return { state: s };
    }
    if (s.phase !== 'play') return null;
    if (move.type === 'lamp' || move.type === 'fuse' || move.type === 'meter') {
      const tool = s.tools.find((x) => x.tool === move.type)!;
      if (tool.used || !isReady(s, tool.number)) return null;
      if (move.type === 'fuse') {
        if (s.mistakes === 0) return null;
        s.mistakes--;
      } else if (move.type === 'lamp') {
        const w = own(move.at);
        if (!w || w.hint) return null;
        w.hint = true;
      } else {
        const seat = s.seats.find((x) => x.id === move.id);
        const [a, b] = [seat?.wires[move.at], seat?.wires[move.at + 1]];
        if (!a || !b || a.cut || b.cut || seat === me || s.pairs.some((p) => p.id === move.id && p.at === move.at)) return null;
        s.pairs.push({ id: move.id, at: move.at, same: a.name === b.name });
      }
      tool.used = true;
      s.last = { kind: 'tool', by: id, tool: move.type };
      return { state: s };
    }
    const mine = own(move.mine);
    if (!mine) return null;
    const { name } = mine;
    if (move.type === 'solo') {
      const rest = allOpen(s).filter((w) => w.name === name);
      const held = open(me).filter((w) => w.name === name);
      if (rest.length !== held.length) return null;
      for (const w of held) w.cut = true;
      s.last = { kind: 'solo', by: id, name, count: held.length };
      tidy(s, name, me);
      pass(s);
      return { state: s };
    }
    const seat = s.seats.find((x) => x.id === move.id);
    const aims = move.at.map((at) => seat?.wires[at]);
    if (!seat || seat === me || aims.some((w) => !w || w.cut)) return null;
    if (aims.length === 2) {
      if (!me.probe) return null;
      me.probe = false;
    }
    const hit = aims.find((w) => w!.name === name);
    s.last = { kind: hit ? 'cut' : 'miss', by: id, id: seat.id, at: hit ? [seat.wires.indexOf(hit)] : move.at, name };
    if (hit) {
      hit.cut = mine.cut = true;
      tidy(s, name, me);
      pass(s);
      return { state: s };
    }
    const safe = aims.find((w) => w!.name !== 'red');
    if (!safe) return { state: end(s, 'red') };
    safe.hint = true;
    if (!me.has.includes(name)) me.has.push(name);
    if (++s.mistakes >= s.limit) end(s, 'mistakes');
    else pass(s);
    return { state: s };
  },
  sync(old, ctx) {
    const here = hereIds(ctx);
    if (old.phase === 'done' || old.seats.every((s) => here.includes(s.id))) return { state: old };
    return { state: { ...end(copy(old), 'left'), step: old.step + 1 } };
  },
  key: (s) => `${s.round}:${s.step}`,
  wakeAt: () => null,
  wake: (state) => ({ state }),
  view(s, viewer) {
    const { phase, round, step, level, mistakes, limit, yellow, red, pairs, last, result } = s;
    return {
      phase, round, step, level, mistakes, limit, yellow, red, pairs, last, result,
      turn: phase === 'done' ? null : s.seats[s.turn]!.id,
      tools: s.tools.map((x) => ({ ...x, ready: isReady(s, x.number) })),
      seats: s.seats.map(({ id, wires: all, has, probe }) => ({
        id, has, probe,
        wires: all.map((w) => {
          const seen = w.cut || w.hint || id === viewer || phase === 'done';
          return { name: seen ? w.name : null, after: seen ? w.after : null, cut: w.cut, hint: w.hint };
        }),
      })),
    };
  },
};
