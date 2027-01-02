import { describe, expect, it } from 'vitest';
import { GAMES, type GameId } from '../protocol.ts';
import type { TableView } from '../views.ts';
import { waitingFor } from '../waiting.ts';
import { JADE_CARDS, JADE_PLACES, JADE_TOOLS, JADE_WHO } from '../jade.ts';
import { canastaRank, isWild } from '../cardgames.ts';
import { BUILDS, canBuild, geoOf, GOODS, openSpot } from '../isles.ts';
import { markWord } from '../lock.ts';
import { PABLO_ROLES } from '../pablo.ts';
import { PLAYERS_OF, suits } from '../players.ts';
import { GOODS_T, PATHS, payFor } from '../thread.ts';
import { chainOf } from './chains.ts';
import { categoryOf, WORD_COUNT } from './words.ts';
import { GAME_MODULES, type Ctx } from './index.ts';
import { ALLOWED, ANSWERS } from './lockwords.ts';
import { copy } from './module.ts';
import { rng } from './testing.ts';

/**
 * Spielt jedes Spiel mit wahllos gebauten Zügen und prüft in jeder erreichten Stellung:
 * Fremde können nichts tun, Chips entstehen nicht aus dem Nichts, und Geheimes ändert keine fremde Sicht.
 */
type Rnd = Ctx['random'];
// Die Zustände sind außerhalb der Module undurchsichtig. Dieser Test greift bewusst hinein.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;

const PLAYERS = ['ana', 'ben', 'cem', 'dia', 'eli'];
const [A, B] = PLAYERS as [string, string];
const WATCHER = 'zuschauer';
const STRANGER = 'fremd';
const COUNT: Partial<Record<GameId, number>> = { mahjong: 4, mist: 4, ludo: 4, watten: 4, skat: 3, canasta: 4, drakes: 4, wires: 4, chase: 4, isles: 4, life: 4, pablo: 4, thread: 4 };
const TWO = new Set<GameId>(['chess', 'backgammon', 'go', 'shogi', 'checkers', 'connect', 'tictactoe', 'ships', 'mill', 'xiangqi', 'lantern']);
const OPTIONS: Partial<Record<GameId, unknown[]>> = {
  chess: [{ white: A, black: B, minutes: 5, increment: 0 }],
  go: [{ black: A, white: B, size: 9, komi: 7.5 }],
  poker: [{ small: 5, seconds: 0 }, { small: 10, seconds: 30 }],
  lastcard: [{}, { stack: true, jump: true, multi: true, sevenZero: true, drawUntil: true }],
  mahjong: [{ players: PLAYERS.slice(0, 4) }, { players: PLAYERS.slice(0, 4), variant: 'riichi' }, { players: PLAYERS.slice(0, 4), variant: 'sichuan' }, ...['hk', 'riichi', 'sichuan'].map((variant) => ({ players: PLAYERS.slice(0, 2), variant }))],
  blanks: [{ goal: 3, own: false }, { goal: 3, own: true }],
  songs: [{ theme: 'Sommer', perPerson: 1 }],
  world: [{ missions: true }],
  wolves: [{ extras: [] }, { extras: ['witch', 'hunter', 'cupid', 'girl', 'guard'] }, { extras: ['witch'] }],
  code: [{ length: 4 }],
  mist: [{ lead: A }],
  bluff: [{ rounds: 5, seconds: 45 }],
  flags: [{ rounds: 10, seconds: 10, set: 'all' }, { rounds: 10, seconds: 10, set: 'old' }],
  runes: [{ rounds: 10, seconds: 10 }],
  doodles: [{ language: 'de', seconds: 60 }],
  tales: [{ language: 'de', seconds: 60, parts: 3 }, { language: 'de', seconds: 60, parts: 8 }],
  songspy: [{ language: 'de', perPerson: 1 }, { language: 'de', perPerson: 2 }],
  beans: [{ length: 1 }],
  lock: [{ mode: 'race', language: 'en' }, { mode: 'daily', language: 'de' }],
  sudoku: [{ level: 'easy' }],
  jade: [{}],
  watten: [{ goal: 11 }, { goal: 15, partner: B }],
  skat: [{ rounds: 1 }, { rounds: 4 }],
  wires: [{ level: 'easy' }, { level: 'medium' }, { level: 'hard' }],
  chase: [{ phantom: A }, { phantom: null }],
  isles: [{ mode: 'base' }, { mode: 'sea' }, { mode: 'guards' }],
  life: [{}],
  pablo: [{ goal: 6 }, { goal: 8 }],
  fever: [{ stages: 4, minutes: 0 }, { stages: 8, minutes: 10 }],
  thread: [{ length: 3 }, { length: 4 }],
  drakes: [{ length: 'short' }, { length: 'full' }],
  canasta: [{ goal: 1500 }, { goal: 5000, partner: B }],
  memes: [{ rounds: 1, seconds: 60, source: 'known' }, { rounds: 2, seconds: 60, source: 'own' }],
};
const GUESSES = [
  {}, { white: A, black: B, minutes: 0 }, { white: A, black: B }, { first: A, second: B }, { sente: A, gote: B }, { language: 'de' }, { rounds: 5 }, { count: 12 }, { count: 10 },
  { length: 2 }, { length: 1 }, { language: 'de', rounds: 2, seconds: 60 }, { language: 'de', rounds: 2, seconds: 80 }, { rounds: 5, seconds: 60 }, { rounds: 3, seconds: 60 }, { rounds: 2, seconds: 60 }, { rounds: 15 },
  { rounds: 5, seconds: 0 }, { rounds: 3, seconds: 0 }, { rounds: 2, seconds: 0 }, { rounds: 1, seconds: 0 }, { categories: ['Stadt', 'Land', 'Fluss'], rounds: 3, seconds: 60 }, { categories: ['Stadt', 'Land', 'Fluss'], rounds: 3, seconds: 0 },
  { fields: ['Eins', 'Zwei', 'Drei'] }, { entries: ['Eins', 'Zwei', 'Drei'] }, { items: ['Eins', 'Zwei', 'Drei'] }, { labels: ['Eins', 'Zwei', 'Drei'] },
];

const context = (game: GameId, chips: Record<string, number>, random: Rnd, now: number): Ctx => {
  const seats: Ctx['seats'][number][] = PLAYERS.slice(0, TWO.has(game) ? 2 : (COUNT[game] ?? 5)).map((id, i) => ({
    id, role: 'player', connected: true, chips: chips[id] ?? 0, host: i === 0,
  }));
  seats.push({ id: WATCHER, role: 'spectator', connected: true, chips: 1_000 });
  return { now, random, seats, photos: seats.flatMap(({ id, role }) => (role === 'player' ? [0, 1, 2].map((n) => ({ id: `bild-${id}-${n}`, by: id })) : [])), memes: Array.from({ length: 20 }, (_, i) => `m-${i}`) };
};

const chainShape = (r: Rnd) =>
  some<unknown>(r, [
    { type: 'ready', text: `Quark ${r(99)}` }, { type: 'ready', text: 'Quark' }, { type: 'draft', text: `Quark ${r(99)}` }, { type: 'next' }, { type: 'look', chain: r(6) }, r(5) ? null : { type: 'clear' }, r(5) ? null : { type: 'undo' },
    { type: 'ink', fresh: r(2) === 0, stroke: { c: r(7), w: r(3), p: [r(1000), r(750), r(1000), r(750)] } },
  ]);

/** Die richtige Antwort und die Wahl der anderen bleiben bis zur Auflösung geheim. */
function hideQuiz(s: Any, v: string): void {
  if (s.phase !== 'ask') return;
  s.truth = (s.truth + 1) % 4;
  s.used = s.used.map(() => 'x');
  for (const seat of s.seats) if (seat.id !== v && seat.pick !== null) Object.assign(seat, { pick: (seat.pick + 1) % 4, spare: 1 });
}

function begin(game: GameId, seed: number, ctx: Ctx) {
  const module = GAME_MODULES[game];
  const sets = OPTIONS[game] ?? GUESSES;
  for (let i = 0; i < sets.length; i++) {
    const options = module.parseOptions(sets[OPTIONS[game] ? (seed + i) % sets.length : i]);
    const step = options === null ? null : module.start(options, ctx);
    if (step) return step;
  }
  throw new Error(`${game} startet nicht`);
}

const WORDS = (source: string) => [...source.matchAll(/["'](\w+)["']/g)].map((m) => m[1]!).filter((w) => !['string', 'number', 'boolean', 'object'].includes(w));
const KEYS = (source: string) => [
  ...[...source.matchAll(/input\.(\w+)/g)].map((m) => m[1]!),
  ...[...source.matchAll(/\{([^{}]*)\}\s*=\s*input/g)].flatMap((m) => m[1]!.split(',').map((k) => k.split(':')[0]!.trim())),
].filter((k) => k && k !== 'type');

/** Alles, was die Person sieht: Karten, Felder, Kennungen. Daraus entstehen die Züge. */
function leaves(value: unknown, into: unknown[] = []): unknown[] {
  if (Array.isArray(value)) {
    if (value.length > 0 && value.length < 9) into.push(value);
    for (const v of value) leaves(v, into);
  } else if (value && typeof value === 'object') {
    into.push(value);
    for (const [k, v] of Object.entries(value)) {
      into.push(k);
      leaves(v, into);
    }
  } else into.push(value);
  return into;
}

function forge(source: string, view: unknown, random: Rnd): unknown {
  const words = WORDS(source);
  const seen = leaves(view);
  const pick = <T>(list: readonly T[]): T => list[random(list.length)]!;
  const value = (key: string): unknown => {
    if (key === 'text' || key === 'word') return pick(['Quark', 'Apfel', 'Ist es rot?', 'Zug', `Wort${pick(['a', 'b', 'c', 'd', 'e', 'f'])}`]);
    if (key === 'bets') return Array.from({ length: pick([6, 3, 49, 46, 43]) }, () => (random(6) ? 0 : 50));
    switch (random(9)) {
      case 0: return random(2) === 0;
      case 1: return random(4);
      case 2: return random(100);
      case 3: return pick([10, 20, 50, 100, -10, 1e9, 0.5, NaN]);
      case 4: return [pick(seen)];
      case 5: return [pick(seen), pick(seen)];
      case 6: return pick(words);
      default: return pick(seen);
    }
  };
  const move: Record<string, unknown> = { type: pick(words) };
  for (const key of KEYS(source)) if (random(8)) move[key] = value(key);
  return move;
}

const some = <T>(r: Rnd, list: readonly T[]): T => list[r(list.length)]!;
const talk = (r: Rnd) => ({ type: some(r, ['offerDraw', 'draw', 'decline', 'rematch', 'next']) });
const steps = (size: number) => (r: Rnd) => (r(30) ? { type: 'move', from: r(size), to: r(size) } : talk(r));
const spin = (moves: object[]) => (r: Rnd, v: Any) => ({
  n: r(5) ? v.mine?.n : r(9), stake: some(r, [v.mine?.stake, v.mine?.stake, 10, 50, 15, 1e6]), ...some(r, moves),
});
/** Wo wahlloses Raten zu selten trifft, stehen die Zugformen hier. */
const SHAPES: Partial<Record<GameId, (r: Rnd, view: Any, who: string) => unknown>> = {
  lock: (r, v) => (r(9) ? { type: 'guess', word: some(r, [...ALLOWED[v.language as 'de']]) } : { type: 'next' }),
  sudoku(r, v) {
    if (!r(60)) return { type: some(r, ['quit', 'next']) };
    const cells = [...(v.mine?.cells ?? v.puzzle)];
    const free = cells.map((_, i) => i).filter((i) => v.puzzle[i] === '0');
    cells[some(r, r(9) ? free : [0, 40, 80])] = String(r(10));
    return { type: 'save', cells: cells.join(''), notes: cells.map(() => r(512)) };
  },
  jade(r, v, who) {
    const tip = { who: some(r, JADE_WHO), tool: some(r, JADE_TOOLS), place: some(r, JADE_PLACES) };
    return some<unknown>(r, [
      { type: 'ask', ...tip }, { type: 'ask', ...tip }, { type: 'show', card: some(r, v.mine?.choices.length ? v.mine.choices : JADE_CARDS) }, { type: 'end' }, { type: 'next' },
      r(6) ? { type: 'notes', marks: { [some(r, PLAYERS)]: 'x?o'.padEnd(JADE_CARDS.length) } } : { type: 'accuse', ...tip }, { type: 'show', card: some(r, v.seats.find((x: Any) => x.id === who)?.count ? v.mine.hand : JADE_CARDS) },
    ]);
  },
  watten: (r, v) => some<unknown>(r, [
    { type: 'rank', rank: some(r, ['7', 'K', 'O']) }, { type: 'suit', suit: some(r, ['E', 'H']) }, ...[0, 1, 2, 3].map(() => ({ type: 'play', card: some(r, v.hand) })), { type: some(r, ['raise', 'accept', 'fold', 'next']) },
  ]),
  wires(r, v, who) {
    const me = v.seats.find((x: Any) => x.id === who);
    const mine = some(r, me.wires.map((_: Any, i: number) => i).filter((i: number) => !me.wires[i].cut));
    const other = some<Any>(r, v.seats.filter((x: Any) => x.id !== who));
    const at = r(other.wires.length);
    // Meist richtig geraten, sonst wäre nach wenigen Zügen Schluss.
    if (v.phase === 'hint') return { type: 'hint', at: mine };
    return some<unknown>(r, [{ type: 'cut', id: other.id, at: [at], mine }, { type: 'cut', id: other.id, at: [at, at + 1], mine }, { type: 'solo', mine }, { type: 'solo', mine }, { type: 'solo', mine }, { type: 'next' }, { type: 'lamp', at: mine }, { type: 'fuse' }, { type: 'meter', id: other.id, at }]);
  },
  isles(r, v, who) {
    const me = v.seats.find((x: Any) => x.id === who);
    const geo = geoOf(v.mode);
    const spots = geo.spots.map((_, i) => i);
    const edges = geo.edges.map((_, i) => i);
    const any = some(r, v.seats as Any[]).id;
    const take = (n: number, from: Any) => {
      const left = { ...from };
      const out: Any = {};
      for (let i = 0; i < n; i++) {
        const good = some(r, GOODS.filter((g) => left[g] > 0));
        left[good]--;
        out[good] = (out[good] ?? 0) + 1;
      }
      return out;
    };
    if (v.phase === 'place') return v.setup.part === 'town' ? { type: 'build', what: 'town', at: some(r, spots.filter((i) => openSpot(v, i) && geo.spots[i]!.isle === 0)) } : { type: 'build', what: some(r, ['road', 'ship']), at: some(r, geo.spots[v.setup.at]!.edges) };
    if (who in v.owed) return { type: v.phase, goods: take(v.owed[who], v.phase === 'gold' ? { ...v.bank, paper: 0, cloth: 0, coin: 0 } : v.hand) };
    if (v.phase === 'robber') return { type: 'robber', at: r(v.tiles.length), from: r(2) ? any : null };
    if (v.phase === 'roll') return r(4) ? { type: 'roll' } : { type: 'play', card: some(r, ['watch', 'stars']), with: { dice: [1 + r(6), 1 + r(6)] } };
    const what = some(r, BUILDS);
    const able = (what === 'road' || what === 'ship' ? edges : spots).filter((i) => canBuild(v, me, what, i));
    const good = some(r, GOODS);
    return some<unknown>(r, [
      ...(able.length ? [0, 1, 2, 3].map(() => ({ type: 'build', what, at: some(r, able) })) : []), { type: 'scroll' }, { type: 'improve', track: some(r, ['craft', 'trade', 'court']) }, { type: 'bank', give: good, want: some(r, GOODS) },
      { type: 'offer', to: r(2) ? null : any, give: { [good]: 1 }, want: { [some(r, GOODS)]: 1 } }, ...v.offers.map((o: Any) => ({ type: 'accept', offer: o.id })), { type: 'end' },
      ...[...v.scrolls.map((x: Any) => x.kind), ...v.progress].map((card) => ({ type: 'play', card, with: { good, goods: { rice: 2 }, to: any, at: r(54), track: 'craft' } })),
      ...me.guards.map((g: Any) => ({ type: some(r, ['wake', 'train', 'chase']), at: g.at })), ...me.ships.map((e: number) => ({ type: 'sail', from: e, to: some(r, edges) })),
    ]);
  },
  life(r, v, who) {
    if (v.phase === 'done') return { type: 'next' };
    if (v.phase === 'spin') return { type: 'spin' };
    if (v.ask === 'way') return { type: 'way', way: r(2) };
    if (v.ask === 'wedding') return { type: 'wed', yes: r(2) === 1 };
    if (v.ask === 'duel') return { type: 'duel', id: some<Any>(r, v.seats.filter((x: Any) => x.id !== who)).id };
    return { type: 'pick', n: v.ask === 'risk' ? some(r, [0, 20, 50]) : some(r, v.offers) };
  },
  chase(r, v) {
    if (!v.legal.length) return { type: 'next' };
    const o = some<Any>(r, v.legal);
    return { type: 'go', to: o.to, by: some(r, o.by), twice: r(4) === 0 };
  },
  pablo: (r, v) => {
    const house = some(r, [...v.hand, ...(v.drawn ?? ['well'])]);
    const other = some<Any>(r, v.seats);
    return some<unknown>(r, [
      v.phase === 'draft' ? { type: 'pick', role: some(r, v.pool ?? ['thief']) } : { type: some(r, ['coins', 'cards', 'income', 'press', 'end', 'end']) },
      { type: 'build', house }, { type: 'build', house: some(r, v.hand) }, { type: 'keep', house: some(r, v.drawn ?? ['well']) }, { type: 'flea', house },
      { type: 'name', role: some(r, PABLO_ROLES) }, { type: 'swap', id: other.id }, { type: 'redraw', houses: v.hand.slice(0, r(3)) }, { type: 'raze', id: other.id, house: some(r, other.row.length ? other.row : ['well']) }, { type: 'next' },
    ]);
  },
  thread: (r, v) => {
    const me = v.seats.find((s: Any) => s.id === v.turn) ?? v.seats[0];
    const path = some(r, PATHS);
    return some<unknown>(r, [
      v.phase === 'people' ? { type: 'people', people: some(r, v.offer ?? ['river']) } : { type: 'step', path, pay: payFor(me.goods, path, Math.min(11, me.paths[path]), 0) ?? me.goods },
      { type: 'step', path, pay: { grain: r(2), folk: r(2), gold: r(2), idea: r(2) } }, { type: 'good', good: some(r, GOODS_T) }, { type: 'land', at: some(r, v.targets.length ? v.targets : [0]) },
      { type: 'invent', invention: some(r, v.market.length ? v.market : ['wheel']) }, { type: 'place', at: r(36), turn: r(4) }, { type: 'place', at: r(36), turn: r(4) }, { type: 'next' },
      r(4) ? null : { type: 'era', card: v.hand.length ? some(r, v.hand) : null }, r(4) ? null : { type: 'era', card: null },
    ]);
  },
  fever: (r, v) => {
    const ids = (v.mine?.stage === 'craft' ? v.mine.shown : (v.mine?.hand ?? [])).map((c: Any) => c.id).slice(0, 1 + r(5));
    const charm = some(r, [...(v.mine?.shop?.charms ?? []), ...(v.mine?.charms ?? []).map((c: Any) => c.id), 'fan']);
    return some<unknown>(r, [{ type: 'play', cards: ids }, { type: 'toss', cards: ids }, { type: 'craft', cards: ids.slice(0, 1) }, { type: 'buy', charm }, { type: some(r, ['scroll', 'workshop', 'reroll', 'go', 'next']) }, r(4) ? null : { type: 'sell', charm }]);
  },
  drakes: (r, v) => some<unknown>(r, [{ type: 'bid', n: r(v.cards + 1) }, { type: 'trump', suit: some(r, ['r', 'b', 'g', 'y']) }, { type: 'next' }, ...[0, 1, 2].map(() => ({ type: 'play', card: some(r, v.hand) }))]),
  skat: (r, v) => some<unknown>(r, [
    { type: 'bid' }, { type: r(3) ? 'bid' : 'pass' }, { type: 'take' }, { type: 'next' }, ...[0, 1, 2].map(() => ({ type: 'play', card: some(r, v.hand) })),
    { type: 'call', game: some(r, ['c', 's', 'h', 'd', 'grand', 'null']), push: v.phase === 'push' ? v.hand.slice(0, 2) : [], ouvert: r(6) === 0 },
  ]),
  canasta(r, v) {
    const byRank = new Map<string, number[]>();
    for (const c of v.hand as number[]) if (!isWild(c)) byRank.set(canastaRank(c), [...(byRank.get(canastaRank(c)) ?? []), c]);
    const wild = (v.hand as number[]).filter(isWild);
    const groups = [...byRank].filter(([k, l]) => k !== '3' && l.length >= 2).map(([rank, l]) => ({ rank, cards: l.length > 2 ? l : [...l, ...wild.splice(0, 1)] })).filter((g) => g.cards.length > 2);
    const top = v.top === null ? '' : canastaRank(v.top);
    return some<unknown>(r, [
      { type: 'draw' }, { type: 'next' }, { type: 'discard', card: some(r, v.hand) }, { type: 'meld', groups }, { type: 'meld', groups: groups.slice(0, 1) },
      { type: 'take', groups: [{ rank: top, cards: byRank.get(top) ?? [] }, ...groups.filter((g) => g.rank !== top)] },
    ]);
  },
  gems: spin([{ type: 'spin' }, { type: 'skip' }]),
  rings: spin([{ type: 'spin' }, { type: 'skip' }, { type: 'cash' }, { type: 'cash', ring: 0 }, { type: 'cash', ring: 1 }]),
  chicken: spin([{ type: 'go', level: 'easy' }, { type: 'go', level: 0 }, { type: 'step' }, { type: 'cash' }, { type: 'skip' }]),
  pegs: spin([{ type: 'drop', risk: 'low', balls: 1 }, { type: 'drop', risk: 'high', balls: 10 }, { type: 'drop', risk: 'x', balls: 2 }, { type: 'skip' }]),
  fives: (r) => some<unknown>(r, [{ type: 'roll', keep: [0, 1, 2, 3, 4].map(() => r(2) === 0) }, { type: 'write', kind: some(r, ['ones', 'twos', 'threes', 'fours', 'fives', 'sixes', 'three', 'four', 'full', 'small', 'large', 'chance', 'five']) }, { type: 'next' }]),
  halma(r, v) {
    const from = some(r, Object.keys(v.legal));
    return from && r(9) ? { type: 'move', from: +from, to: some(r, v.legal[from] as number[]) } : steps(121)(r);
  },
  blackjack: (r) => some<unknown>(r, [{ type: 'bet', amount: some(r, [0, 10, 50, 1e6, -10, 15]) }, { type: 'bet', amount: 50 }, ...['hit', 'stand', 'double', 'split', 'next'].map((type) => ({ type }))]),
  mahjong(r, v, who) {
    const hand: string[] = v.seats.find((x: Any) => x.id === who)?.tiles ?? ['m1'];
    return some<unknown>(r, [
      { type: 'void', suit: some(r, ['m', 'p', 's']) }, { type: 'riichi', tile: v.riichi[0] ?? 'm1' }, ...(v.only ?? []).map((tile: string) => ({ type: 'discard', tile })),
      { type: 'discard', tile: some(r, hand) }, { type: 'discard', tile: some(r, hand) }, { type: 'kong', tile: some(r, hand) }, { type: 'chow', tiles: v.chows[0] ?? [hand[0], hand[1]] },
      ...['pass', 'pass', 'pong', 'win', 'next'].map((type) => ({ type })),
    ]);
  },
  blanks: (r, v) => some<unknown>(r, [
    { type: r(5) ? 'begin' : 'next' }, { type: 'next' }, { type: 'choose', at: r(4) }, { type: 'play', cards: [r(7)] }, { type: 'play', cards: [r(3), 3 + r(4)] },
    { type: 'write', kind: 'answer', text: `Ein Quark ${r(9)}` }, { type: 'write', kind: 'question', text: 'Was ist _?' }, { type: 'erase', at: v.written.length },
  ]),
  impostor: (r) => some<unknown>(r, [{ type: 'hint', word: `Quark${some(r, ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'])}${some(r, ['a', 'b', 'c', 'd', 'e'])}` }, { type: 'call', vote: r(2) === 0 }, { type: 'call', vote: r(2) === 0 }, { type: 'vote', id: some(r, PLAYERS) }, { type: 'guess', word: some(r, ['Quark', 'Katze', 'Zug']) }, { type: 'next' }]),
  wolves: (r) => some<unknown>(r, [
    { type: 'sleep' }, { type: 'peek' }, { type: 'next' }, { type: 'pick', id: some(r, PLAYERS) }, { type: 'shoot', id: some(r, PLAYERS) }, { type: 'vote', id: some(r, [...PLAYERS, null]) },
    { type: 'love', ids: [some(r, PLAYERS), some(r, PLAYERS)] }, { type: 'brew', heal: r(2) === 0, poison: some(r, [null, null, ...PLAYERS]) },
  ]),
  pairs: (r, v) => (r(9) ? { type: 'flip', at: r(v.cards.length) } : { type: 'next' }),
  ships: (r) => (r(8) ? { type: 'shoot', at: r(100) } : { type: 'ready', ships: [5, 4, 3, 3, 2].map((size, i) => ({ at: i * 20 + r(4), size, down: false })) }),
  clues: (r) => some<unknown>(r, [{ type: 'clue', word: `Quark${some(r, ['a', 'b'])}`, count: 1 + r(3) }, { type: 'pick', at: r(25) }, { type: 'guess', at: r(25) }, { type: 'mark', at: r(25) }, { type: 'mark', at: null }, { type: 'pass' }, null]),
  mill: (r) => some<unknown>(r, [{ type: 'place', at: r(24) }, { type: 'take', at: r(24) }, { type: 'move', from: r(24), to: r(24) }, { type: 'move', from: r(24), to: r(24), take: r(24) }, { type: 'place', at: r(24), to: r(24) }, { type: 'place', to: r(24) }]),
  xiangqi: steps(90),
  lantern: steps(49),
  code: (r) => (r(9) ? { type: 'guess', colors: [r(6), r(6), r(6), r(6)] } : { type: 'next' }),
  songs: (r) => some<unknown>(r, [{ type: 'add', video: `${some(r, ['a', 'b', 'c', 'd', 'e', 'f', 'g'])}bcdefghijk`, title: 'Lied' }, { type: 'vote', choice: r(2) }, { type: 'vote', choice: r(2) }, r(6) ? { type: 'remove', video: 'abcdefghijk' } : { type: 'next' }]),
  doodles: chainShape,
  tales: chainShape,
  songspy: (r) => some<unknown>(r, [{ type: 'add', video: `video${100000 + r(900000)}`, title: `Lied ${r(99)}` }, { type: 'add', video: `video${100000 + r(900000)}`, title: `Lied ${r(99)}` }, r(6) ? null : { type: 'remove' }, { type: 'vote', id: some(r, PLAYERS) }, { type: 'guess', word: some(r, ['Quark', 'Katze', 'Zug']) }, { type: 'next' }]),
  bluff: (r) => some<unknown>(r, [{ type: 'lie', text: `Quark${some(r, ['a', 'b', 'c'])}` }, { type: 'pick', choice: r(6) }, { type: 'next' }]),
  beans: (r, v) => some<unknown>(r, [
    ...['buy', 'flip', 'withdraw', 'finish', 'next'].map((type) => ({ type })),
    ...[0, 1, 2].map(() => ({ type: 'plant', card: some<Any>(r, [...v.hand, ...v.pending, { id: 1 }]).id, field: r(3) })),
    { type: 'harvest', field: r(3) }, { type: 'accept', offer: r(40) },
    ...[0, 1].map(() => ({ type: 'offer', give: v.hand.slice(0, r(3)).map((c: Any) => c.id), want: r(2) ? [] : [r(8)] })),
  ]),
  world(r, v, who) {
    const lands = Object.keys(v.lands);
    const mine = lands.filter((l) => v.seats[v.lands[l].seat]?.id === who);
    return some<unknown>(r, [
      { type: 'place', land: some(r, mine.length ? mine : lands), count: 1 + r(5) }, { type: 'trade' }, r(4) ? null : { type: 'endAttack' }, { type: 'endTurn' }, { type: 'occupy', count: 1 + r(5) },
      ...[0, 1, 2, 3, 4, 5, 6, 7, 8].map(() => ({ type: 'attack', from: some(r, mine.length ? mine : lands), to: some(r, lands), all: r(2) === 0 })),
    ]);
  },
};

/** Vom letzten Glied der eigenen Kette abgesehen, ist bis zum Ende alles geheim. */
function hideChains(s: Any, v: string): void {
  if (s.phase === 'done') return;
  const mine = s.phase === 'make' && s.work[v] ? chainOf(s, v) : null;
  for (const [id, work] of Object.entries<Any>(s.work)) if (id !== v) Object.assign(work, { text: 'x', ink: [] });
  s.chains.forEach((chain: Any, i: number) => {
    if (chain !== mine || s.step > 0) chain.idea = 'x';
    chain.parts.forEach((part: Any, k: number) => {
      const seen = s.phase === 'make' ? chain === mine && k === chain.parts.length - 1 : i < s.at || (i === s.at && k < s.shown);
      if (!seen) Object.assign(part, { text: 'x', ink: null, by: 'x' });
      else if (s.phase === 'make') part.by = 'x';
    });
  });
}

const CARDS = ['2S', '9H', 'KD', 'AC', 'TS', '5D'];
/** Ersetzt, was `v` nicht wissen darf. Danach muss die Sicht genau gleich sein. */
const HIDE: Partial<Record<GameId, (s: Any, v: string, r: Rnd) => void>> = {
  blackjack(s, _v, r) {
    s.shoe = s.shoe.map(() => CARDS[r(6)]);
    if (s.phase !== 'done') for (let i = 1; i < s.dealer.length; i++) s.dealer[i] = CARDS[r(6)];
  },
  poker(s, v, r) {
    s.deck = s.deck.map(() => CARDS[r(6)]);
    for (const seat of s.seats) if (seat.id !== v && !(s.showdown && !seat.folded)) seat.cards = seat.cards.map(() => CARDS[r(6)]);
  },
  lastcard(s, v) {
    s.pile = s.pile.map(() => 'W');
    for (const seat of s.seats) if (seat.id !== v) seat.hand = seat.hand.map(() => 'W');
    if (s.drawn && s.seats[s.turn].id !== v) s.drawn = 'W';
  },
  mahjong(s, v) {
    s.wall = s.wall.map(() => 'X');
    s.spare = s.spare.map(() => 'X');
    s.dead = s.dead.map(() => 'X');
    if (s.variant === 'riichi') s.dora = s.dora.map((t: string, i: number) => (i <= s.kongs ? t : 'X'));
    if (!s.result?.winner || !s.riichi[s.shown[0]]) s.ura = s.ura.map(() => 'X');
    s.seats.forEach((seat: Any, i: number) => {
      if (seat.id === v) return;
      if (!s.shown.includes(i)) seat.hand = seat.hand.map(() => 'm1');
      if (s.phase === 'void' && s.away[i]) s.away[i] = 'm';
      s.missed[i] = true;
    });
    if (s.drawn && s.seats[s.turn].id !== v) s.drawn = 'm1';
  },
  watten(s, v) {
    for (const seat of s.seats) if (seat.id !== v) seat.hand = seat.hand.map(() => 'E7');
  },
  wires(s, v) {
    if (s.phase === 'done') return;
    for (const seat of s.seats) if (seat.id !== v) for (const w of seat.wires) if (!w.cut && !w.hint) Object.assign(w, { name: 99, after: null });
  },
  isles(s, v) {
    if (s.phase === 'done') return;
    const others = s.seats.filter((x: Any) => x.id !== v);
    // Fremde Hände neu gemischt, gleich viele Karten wie vorher. Was die Bank hat, ist für alle sichtbar.
    const pile: string[] = others.flatMap((x: Any) => GOODS.flatMap((g) => Array.from({ length: x.hand[g] }, () => g)));
    pile.push(...pile.splice(0, 3));
    for (const x of others) {
      const cards = pile.splice(0, GOODS.reduce((n, g) => n + x.hand[g], 0));
      for (const g of GOODS) x.hand[g] = cards.filter((c) => c === g).length;
      x.scrolls = x.scrolls.map((c: Any) => ({ ...c, kind: 'roads' }));
      x.progress = x.progress.map(() => 'water');
    }
    s.deck = s.deck.map(() => 'watch');
    for (const track of Object.keys(s.decks)) s.decks[track] = s.decks[track].map(() => 'paths');
    for (const entry of s.log) if (entry.secret && entry.id !== v && entry.to !== v) entry.secret = 'coin';
    if (s.seats[s.turn].id !== v) s.fixed = s.fixed && [1, 1];
  },
  life(s) {
    if (s.phase !== 'done') for (const x of s.seats) x.memories = x.memories.map(() => 99);
  },
  chase(s, v) {
    if (s.phase === 'done' || v === s.ids[0]) return;
    const last = s.log.length;
    s.path = s.path.map((at: number, i: number) => (i > 0 && s.shows.includes(i) ? at : 0));
    if (!s.shows.includes(last)) s.at = s.pieces.some((p: Any) => p.at === 0) ? 1 : 0;
  },
  pablo(s, v) {
    s.deck = s.deck.map(() => 'well');
    s.pile = s.pile.map(() => 'well');
    s.down = s.down.map(() => 'shadow');
    if (s.turn !== v) {
      if (s.drawn) s.drawn = s.drawn.map(() => 'well');
      s.pool = s.pool.map(() => 'shadow');
    }
    if (s.phase === 'done') return;
    const known = new Set(s.called.filter((c: Any) => c.id).map((c: Any) => c.role));
    for (const seat of s.seats) {
      if (seat.id === v) continue;
      seat.hand = seat.hand.map(() => 'well');
      seat.roles = seat.roles.map((r: string) => (known.has(r) ? r : 'shadow'));
    }
  },
  thread(s, v) {
    s.deck = s.deck.map(() => 'harvest');
    s.pile = s.pile.map(() => 'harvest');
    s.stock = s.stock.map(() => 'wheel');
    for (const land of s.lands) if (land.find === null) land.hidden = 'pts';
    for (const seat of s.seats) if (seat.id !== v) Object.assign(seat, { hand: seat.hand.map(() => 'harvest'), offer: ['river', 'star'] });
  },
  fever(s, v) {
    s.seed = 1;
    for (const seat of s.seats) {
      seat.draw = seat.draw.map(() => 0);
      seat.queue = ['fan'];
      if (seat.id === v) continue;
      Object.assign(seat, { hand: [0], cards: [{ id: 0, face: '2s', mark: null }], coins: 99, shop: null, shown: [], last: null, gain: null });
      if (s.phase !== 'done') seat.charms = [{ id: 'fan', n: 0 }];
    }
  },
  drakes(s, v) {
    for (const seat of s.seats) if (seat.id !== v) seat.hand = seat.hand.map(() => 'r1');
  },
  skat(s, v) {
    for (const id of Object.keys(s.hands)) if (id !== v && !(s.call?.ouvert && id === s.declarer)) s.hands[id] = s.hands[id].map(() => '7c');
    if (s.phase === 'over' || s.phase === 'done') return;
    s.skat = s.skat.map(() => '7c');
    if (s.declarer !== v) s.all = s.all.map(() => '7c');
    s.taken = { eyes: 1, tricks: 1 };
  },
  canasta(s, v) {
    s.stock = s.stock.map(() => 0);
    s.pile = s.pile.map((c: number, i: number) => (i === s.pile.length - 1 ? c : 0));
    for (const seat of s.seats) if (seat.id !== v) seat.hand = seat.hand.map(() => 0);
  },
  blanks(s, v) {
    s.questions = s.questions.map(() => '_?');
    s.answers = s.answers.map(() => 'x');
    for (const seat of s.seats) {
      if (seat.id === v) continue;
      seat.hand = seat.hand.map(() => 'x');
      if (s.phase === 'answer' && seat.played) seat.played = ['x'];
    }
    for (const id of Object.keys(s.written)) if (id !== v) s.written[id] = s.written[id].map(() => 'x');
    if (s.phase === 'judge') {
      const two = s.table.filter((id: string) => id !== v).slice(0, 2);
      if (two.length < 2) return;
      const [p, q] = two.map((id: string) => s.seats.find((x: Any) => x.id === id));
      [p.played, q.played] = [q.played, p.played];
      s.table = s.table.map((id: string) => (id === p.id ? q.id : id === q.id ? p.id : id));
    }
  },
  clues(s, v) {
    if (s.phase === 'done' || s.phase === 'teams' || s.teams.some((t: Any) => t.id === v && t.spy)) return;
    const shut = s.owners.map((_: Any, i: number) => i).filter((i: number) => !s.open[i]);
    const owners = shut.map((i: number) => s.owners[i]).reverse();
    shut.forEach((i: number, n: number) => (s.owners[i] = owners[n]));
  },
  impostor(s, v) {
    if (s.phase === 'done') return;
    if (s.phase !== 'guess') {
      for (const seat of s.seats) if (seat.id !== v && seat.vote) seat.vote = s.seats.find((x: Any) => x.id !== seat.vote).id;
      if (s.phase === 'call') for (const seat of s.seats) if (seat.id !== v && seat.call !== null) seat.call = !seat.call;
      if (s.impostor !== v) s.impostor = s.seats.find((x: Any) => x.id !== v && x.id !== s.impostor).id;
    }
    if (v === s.impostor || !s.seats.some((x: Any) => x.id === v)) s.row = s.row % 14 === 13 ? s.row - 1 : s.row + 1;
  },
  wolves(s, v) {
    const me = s.seats.find((x: Any) => x.id === v);
    if (s.phase === 'done' || (me && !me.alive)) return;
    const wolf = me?.role === 'wolf';
    const others = s.seats.filter((x: Any) => x.alive && x.id !== v && !(wolf && x.role === 'wolf'));
    const roles = others.map((x: Any) => x.role).reverse();
    others.forEach((x: Any, i: number) => (x.role = roles[i]));
    if (!s.lovers.includes(v)) s.lovers = others.slice(0, 2).map((x: Any) => x.id);
    if (s.phase === 'night' || s.phase === 'witch') {
      s.acted = [...s.acted.filter((id: string) => id === v), ...others.slice(0, 1).map((x: Any) => x.id)];
      s.news = [B];
      s.guarded = A;
      if (!wolf) s.picks = { [A]: B };
      if (me?.role !== 'witch') s.victim = B;
    }
    if (me?.role !== 'seer') s.seen = [{ id: A, role: 'wolf' }];
    if (me?.role !== 'girl') s.peek = [A, B];
    if (me?.role !== 'guard') s.lastGuarded = B;
    if (me?.role !== 'witch') [s.heal, s.poison] = [!s.heal, !s.poison];
    if (s.phase === 'day') for (const id of Object.keys(s.votes)) if (id !== v) s.votes[id] = s.votes[id] === A ? B : A;
  },
  ships(s, v) {
    if (s.phase === 'done') return;
    for (const i of [0, 1]) {
      if (v === (i === 0 ? s.first : s.second)) continue;
      const cells = (x: Any) => Array.from({ length: x.size }, (_, n) => x.at + n * (x.down ? 10 : 1));
      for (const ship of s.fleets[i]) {
        if (cells(ship).some((c) => s.shots[i].includes(c))) continue;
        for (let at = 0; at < 100; at++) {
          const moved = { ...ship, at, down: false };
          if (at !== ship.at && (at % 10) + ship.size <= 10 && !cells(moved).some((c) => s.shots[i].includes(c))) {
            Object.assign(ship, moved);
            break;
          }
        }
      }
    }
  },
  lock(s, v) {
    const me = s.seats.find((x: Any) => x.id === v);
    if (s.mode === 'race' ? s.phase === 'done' : me && (me.tries.length >= 6 || me.tries.at(-1) === s.word)) return;
    s.used = ['xxxxx'];
    if (me) {
      // Ein anderes Wort, das zu allen eigenen Hinweisen passt, darf nichts ändern. Fremde zeigen dazu nur Muster.
      const same = (w: string) => s.seats.every((x: Any) => x.tries.every((t: string) => markWord(w, t).join('') === markWord(s.word, t).join('')));
      s.word = ANSWERS[s.language as 'de'].find((w) => w !== s.word && same(w)) ?? s.word;
      return;
    }
    // Für Zuschauer tauschen alle Wörter dieselben Buchstaben, das Muster bleibt gleich.
    const turn = (w: string) => [...w].map((c) => String.fromCharCode(c.charCodeAt(0) + 1)).join('');
    s.word = turn(s.word);
    for (const seat of s.seats) seat.tries = seat.tries.map(turn);
  },
  sudoku(s, v) {
    if (s.phase === 'done') return;
    s.solution = '1'.repeat(81);
    for (const seat of s.seats) if (seat.id !== v) Object.assign(seat, { cells: [...seat.cells].map((c, i) => (c === '0' || s.puzzle[i] !== '0' ? c : '5')).join(''), notes: [] });
  },
  jade(s, v) {
    if (s.phase === 'done') return;
    const others = s.seats.filter((x: Any) => x.id !== v);
    const closed = [...Object.values(s.solution), ...others.flatMap((x: Any) => x.hand)] as string[];
    closed.push(closed.shift()!);
    s.solution = { who: closed[0], tool: closed[1], place: closed[2] };
    let at = 3;
    for (const x of others) Object.assign(x, { hand: x.hand.map(() => closed[at++]), seen: [{ from: A, card: 'tea', n: 1 }], marks: { [A]: 'x' } });
  },
  code(s, v) {
    if (s.phase === 'done') return;
    s.secret = s.secret.map(() => 0);
    for (const seat of s.seats) if (seat.id !== v) seat.tries = seat.tries.map((t: number[]) => t.map(() => 0));
  },
  beans(s, v) {
    s.deck = s.deck.map((c: Any) => ({ ...c, kind: 0 }));
    const shown = new Set(s.offers.flatMap((o: Any) => o.give));
    for (const seat of s.seats) if (seat.id !== v) for (const c of seat.hand) if (!shown.has(c.id)) c.kind = 0;
  },
  world(s, v) {
    s.deck = s.deck.map(() => s.deck[0]);
    for (const seat of s.seats) {
      if (seat.id === v) continue;
      seat.cards = seat.cards.map(() => 'x');
      seat.mission = { type: 'geheim' };
    }
  },
  whoami(s, v) {
    if (s.phase === 'done') return;
    const seated = s.seats.some((x: Any) => x.id === v);
    for (const seat of s.seats) {
      if (seat.id !== v && seat.written !== null) seat.written = 'x';
      if (seat.id !== v) seat.notes = seat.notes.map(() => ({ text: 'x', yes: true }));
      if (seat.place === null && seat.name !== null && (seat.id === v || !seated)) seat.name = 'x';
    }
  },
  sketch(s, v) {
    if (v !== s.drawer) s.choices = ['x', 'y', 'z'];
    const mine = s.seats.find((x: Any) => x.id === v);
    if (s.phase !== 'draw' || v === s.drawer || mine?.solved) return;
    const given = s.hints.slice(0, s.given);
    s.word = [...s.word].map((c, i) => (/[\p{L}\p{N}]/u.test(c) && !given.includes(i) ? 'q' : c)).join('');
  },
  pairs(s) {
    for (const [i, card] of s.cards.entries()) if (!card.owner && !s.open.includes(i)) card.motif = 99;
  },
  doodles: hideChains,
  tales: hideChains,
  songspy(s, v) {
    for (const seat of s.seats) {
      if (seat.id === v) continue;
      if (seat.next) seat.next = { video: 'x', title: 'x' };
      if (seat.vote !== null && s.phase === 'vote') seat.vote = 'x';
    }
    if (s.phase === 'done') return;
    // Wer nicht dazugehört, kennt auch das Wort nicht, höchstens die Kategorie.
    if (v === s.impostor || !s.seats.some((x: Any) => x.id === v)) s.row = Array.from({ length: WORD_COUNT }, (_, i) => i).find((i) => i !== s.row && categoryOf(i) === categoryOf(s.row));
    else if (s.phase !== 'guess') s.impostor = s.seats.find((x: Any) => x.id !== v && x.id !== s.impostor).id;
  },
  flags: hideQuiz,
  runes: hideQuiz,
  bluff(s, v) {
    if (s.phase === 'reveal' || s.phase === 'done') return;
    for (const seat of s.seats) {
      if (seat.id === v) continue;
      if (seat.lie !== null) seat.lie = 'x';
      seat.knew = !seat.knew;
      if (seat.pick !== null) seat.pick = 0;
    }
    for (const c of s.choices) Object.assign(c, { truth: !c.truth, by: c.by.filter((id: string) => id === v) });
  },
  city(s, v) {
    if (s.phase !== 'check') for (const seat of s.seats) if (seat.id !== v) seat.answers = seat.answers.map(() => 'x');
  },
  memes(s, v) {
    if (s.phase === 'done') return;
    if (s.phase !== 'scores') s.made = [];
    for (const seat of s.seats) {
      if (seat.id === v) continue;
      if (seat.text !== null) seat.text = 'x';
      if (s.phase === 'write') seat.photo = 'x';
      if (s.phase === 'vote') seat.vote = 1;
    }
    for (const p of s.photos) if (p.by !== v) p.id = 'x';
    s.shown.forEach((m: Any, i: number) => {
      if (i > s.at) Object.assign(m, { photo: 'x', text: 'x' });
      if (i === s.at && s.phase === 'vote' && m.by !== v) m.by = 'x';
    });
  },
  streets(s, v) {
    for (const id of Object.keys(s.bids)) if (id !== v) s.bids[id] = 7;
  },
  songs(s, v) {
    for (const id of Object.keys(s.submitted)) if (id !== v) s.submitted[id] = s.submitted[id].map((song: Any) => ({ video: `${song.video}x`, title: 'x' }));
    // Von wem etwas ist, weiß nur die Person selbst. Alle anderen Spielenden tauschen hier die Rollen.
    const others = PLAYERS.filter((id) => id !== v);
    const swap = (id: string) => (others.includes(id) ? others[(others.indexOf(id) + 1) % others.length]! : id);
    if (s.phase !== 'done') for (const e of s.entries) e.by = e.by.map(swap);
    if (s.phase !== 'done' && s.duel) s.duel.votes = Object.fromEntries(Object.entries(s.duel.votes).map(([id, c]: Any) => [swap(id), id === v || s.phase !== 'vote' ? c : 1 - c]));
  },
  mist(s, v) {
    if (v !== s.lead) s.tale = null;
  },
};
const hideBets = (s: Any, v: string) => {
  if (s.phase === 'bet') {
    for (const seat of s.seats) {
      if (seat.id === v || !seat.bets) continue;
      const sum = seat.bets.reduce((a: number, b: number) => a + b, 0);
      seat.bets = seat.bets.map((_: number, i: number) => (i === 0 ? sum : 0));
    }
    if (s.table.shoe) s.table.shoe = s.table.shoe.map(() => '2S');
  }
  for (const id of Object.keys(s.chips)) if (id !== v) s.chips[id] = 5;
  for (const id of Object.keys(s.lastBets)) if (id !== v) s.lastBets[id] = [];
};
for (const game of ['baccarat', 'race', 'roulette'] as const) HIDE[game] = hideBets;

/** In diesen Spielen gibt es nichts zu verbergen, oder der Zufall entscheidet erst beim Zug. */
const OPEN: GameId[] = [
  'chess', 'backgammon', 'go', 'shogi', 'checkers', 'connect', 'tictactoe', 'fives', 'gems', 'rings', 'chicken', 'pegs', 'mill', 'xiangqi', 'lantern', 'halma', 'ludo', 'fortune',
];
const ZERO_SUM = new Set<GameId>(['poker', 'mahjong']);

describe('Spielerzahl', () => {
  const OPTION: Partial<Record<GameId, (n: number) => unknown[]>> = {
    mahjong: (n) => [{ players: PLAYERS.slice(0, n) }],
    isles: () => [{ mode: 'base' }, { mode: 'big' }],
    chess: (n) => [{ white: A, black: n > 1 ? B : A, minutes: 0, increment: 0 }],
  };
  /** Startet das Spiel, wenn genau so viele mitspielen? */
  const starts = (game: GameId, people: number): boolean => {
    const module = GAME_MODULES[game];
    const ids = [...PLAYERS, 'fay', 'gus', 'hal', 'ida'].slice(0, people);
    const ctx: Ctx = { ...context(game, {}, rng(5), 1_000), seats: ids.map((id, i) => ({ id, role: 'player', connected: true, chips: 1_000, host: i === 0 })) };
    return (OPTION[game]?.(people) ?? OPTIONS[game] ?? GUESSES).some((o) => {
      const options = module.parseOptions(o);
      return options !== null && module.start(options, ctx) !== null;
    });
  };
  it.each(GAMES)('%s startet genau mit der angegebenen Zahl', (game) => {
    const [from, to] = PLAYERS_OF[game];
    expect(starts(game, from), `mit ${from}`).toBe(true);
    expect(starts(game, to), `mit ${to}`).toBe(true);
    // Poker merkt erst beim Geben, dass jemand fehlt. Bei Brettern für zwei schauen weitere Personen zu.
    if (from > 1 && game !== 'poker') expect(starts(game, from - 1), `mit ${from - 1}`).toBe(false);
    if (to < 8 && to > 2) expect(starts(game, to + 1), `mit ${to + 1}`).toBe(false);
  });
  it('kennt Mahjong nur zu zweit und zu viert', () => {
    expect([1, 2, 3, 4, 5].map((n) => suits('mahjong', n))).toEqual([false, true, false, true, false]);
  });
});

describe('Schummeln', () => {
  it('kennt für jedes Spiel, was geheim ist', () => {
    expect([...Object.keys(HIDE), ...OPEN].sort()).toEqual([...GAMES].sort());
  });

  it.each(GAMES)('%s hält wahllosen Zügen stand und verrät nichts', (game) => {
    const module = GAME_MODULES[game];
    const source = module.parseMove.toString();
    let accepted = 0;
    for (let seed = 1; seed <= Math.max(4, OPTIONS[game]?.length ?? 0); seed++) {
      const random = rng(seed * 7919);
      const chips: Record<string, number> = Object.fromEntries(PLAYERS.map((id) => [id, 1_000]));
      let now = 1_000;
      const ctx = () => context(game, chips, random, now);
      const settle = (payouts: Record<string, number> = {}) => {
        const changes = Object.entries(payouts);
        for (const [id, change] of changes) {
          expect(Number.isInteger(change)).toBe(true);
          expect(chips).toHaveProperty(id);
          chips[id]! += change;
          expect(chips[id]).toBeGreaterThanOrEqual(0);
        }
        if (ZERO_SUM.has(game)) expect(changes.reduce((n, [, c]) => n + c, 0)).toBe(0);
      };
      const first = begin(game, seed, ctx());
      let state: Any = module.sync(first.state, ctx()).state;
      const players = ctx().seats.filter((s) => s.role === 'player').map((s) => s.id);

      const inspect = () => {
        for (const viewer of [...players, WATCHER]) {
          const hide = HIDE[game];
          if (!hide) break;
          const other = copy(state);
          hide(other, viewer, random);
          expect(module.view(other, viewer), `Sicht von ${viewer}`).toEqual(module.view(state, viewer));
          expect(module.key(other), 'Schlüssel').toBe(module.key(state));
        }
        const view = { game, key: '', view: module.view(state, '') } as TableView;
        for (const id of waitingFor(view, chips) ?? []) expect(players).toContain(id);
      };
      inspect();
      const passTime = () => {
        const at = module.wakeAt(state);
        if (at === null) return;
        now = Math.max(now, at);
        const woken = module.wake(state, ctx());
        settle(woken.payouts);
        state = woken.state;
        inspect();
      };

      for (let i = 0; i < 900; i++) {
        now += 50;
        const who = players[random(players.length)]!;
        const seen = module.view(state, who);
        const shape = SHAPES[game];
        if (random(40) === 0) passTime();
        if (random(30) === 0) {
          const twisted = module.twist?.(state, ctx());
          if (twisted) state = twisted.state;
          inspect();
          continue;
        }
        const input = shape && random(8) ? shape(random, seen, who) : forge(source, seen, random);
        const move = module.parseMove(input);
        if (move === null) continue;
        const before = JSON.stringify(state);
        // In Songbattle stimmen Zuschauer mit, das ist gewollt.
        for (const id of game === 'songs' ? [STRANGER] : [STRANGER, WATCHER]) expect(module.move(state, id, move, ctx()), `${id} zieht`).toBeNull();
        const step = module.move(state, who, move, ctx());
        expect(JSON.stringify(state)).toBe(before);
        if (!step) continue;
        settle(step.payouts);
        state = module.sync(step.state, ctx()).state;
        accepted++;
        inspect();
        if (random(6) === 0) passTime();
      }
      if (!module.locked?.(state)) settle(module.close?.(state, ctx()));
    }
    expect(accepted).toBeGreaterThan(0);
  });
});
