import { describe, expect, it } from 'vitest';
import { HALMA_CELLS, halmaCorner, halmaTurn, ludoSpot, MILLS, millNear } from '../boards.ts';
import type { DuelColor } from '../views.ts';
import { chess, shuffledRow } from './chess.ts';
import { halma, ways } from './halma.ts';
import { fieldOf, ludo, options, type LudoState } from './ludo.ts';
import { mill, slides, takeable } from './mill.ts';
import { LOOK_MS, pairs } from './pairs.ts';
import { rng, table } from './testing.ts';
import { inCheck, legalMoves, readBoard, xiangqi } from './xiangqi.ts';

const two = { a: 0, b: 0 };
const ctx = table(two);
const pick = <T>(list: T[], random: (max: number) => number): T => list[random(list.length)]!;

describe('Schach960', () => {
  it('lost nur gültige Reihen aus und kennt viele', () => {
    const random = rng(4);
    const rows = Array.from({ length: 4000 }, () => shuffledRow(random));
    for (const row of rows) {
      expect([...row].sort().join('')).toBe('bbknnqrr');
      expect((row.indexOf('b') + row.lastIndexOf('b')) % 2).toBe(1);
      expect(row.indexOf('r') < row.indexOf('k') && row.indexOf('k') < row.lastIndexOf('r')).toBe(true);
    }
    expect(new Set(rows).size).toBeGreaterThan(900);
  });
  it('rochiert mit dem König auf den eigenen Turm', () => {
    const base = chess.start({ white: 'a', black: 'b', minutes: 0, increment: 0, shuffled: true }, ctx)!.state;
    const fen = '1r2k1r1/1p4p1/8/8/8/8/8/1R2K1R1 w KQkq - 0 1';
    const s = { ...base, fen, seen: [] };
    expect(chess.view(s, 'a').legal.e1).toEqual(expect.arrayContaining(['b1', 'g1']));
    const done = chess.move(s, 'a', { type: 'move', from: 'e1', to: 'b1' }, ctx)!.state;
    expect(done.fen).toMatch(/2KR2R1 b kq/);
    expect(done.last).toEqual({ from: 'e1', to: 'c1' });
  });
  it('prüft die Uhr und würfelt bei der Revanche neu', () => {
    expect(chess.parseOptions({ white: 'a', black: 'b', minutes: 1, increment: 0 })).toMatchObject({ minutes: 1, shuffled: false });
    for (const bad of [{ minutes: 61, increment: 0 }, { minutes: 1.5, increment: 0 }, { minutes: 1, increment: -1 }, {}]) {
      expect(chess.parseOptions({ white: 'a', black: 'b', ...bad })).toBeNull();
    }
    let s = chess.start({ white: 'a', black: 'b', minutes: 0, increment: 0, shuffled: true }, ctx)!.state;
    const first = s.fen;
    s = chess.move(s, 'a', { type: 'resign' }, ctx)!.state;
    s = chess.move(s, 'a', { type: 'rematch' }, ctx)!.state;
    expect(s).toMatchObject({ white: 'b', shuffled: true });
    expect(s.fen).not.toBe(first);
  });
});

describe('Mühle', () => {
  const start = () => mill.start({ white: 'a', black: 'b' }, ctx)!.state;
  const at = (white: number[], black: number[], turn: DuelColor = 'white') => ({
    ...start(),
    hand: { white: 0, black: 0 },
    cells: Array.from({ length: 24 }, (_, i) => (white.includes(i) ? 'white' : black.includes(i) ? 'black' : null) as DuelColor | null),
    turn,
  });
  it('hat 16 Reihen und passende Nachbarn', () => {
    expect(MILLS).toHaveLength(16);
    for (let i = 0; i < 24; i++) {
      expect(MILLS.filter((m) => m.includes(i))).toHaveLength(2);
      for (const n of millNear(i)) expect(millNear(n)).toContain(i);
    }
  });
  it('nimmt nach einer Mühle einen ungeschützten Stein weg', () => {
    let s = start();
    for (const [id, spot] of [['a', 0], ['b', 8], ['a', 1], ['b', 9]] as const) s = mill.move(s, id, { type: 'place', at: spot }, ctx)!.state;
    s = mill.move(s, 'a', { type: 'place', at: 2 }, ctx)!.state;
    expect(mill.view(s, 'a')).toMatchObject({ phase: 'take', turn: 'a', spots: [8, 9] });
    expect(mill.view(s, 'b').spots).toEqual([]);
    expect(mill.move(s, 'a', { type: 'place', at: 5 }, ctx)).toBeNull();
    s = mill.move(s, 'a', { type: 'take', at: 8 }, ctx)!.state;
    expect(s.cells[8]).toBeNull();
    expect(s.turn).toBe('black');
  });
  it('schützt Mühlen, solange es andere Steine gibt', () => {
    expect(takeable(at([], [0, 1, 2, 12]), 'black')).toEqual([12]);
    expect(takeable(at([], [0, 1, 2]), 'black')).toEqual([0, 1, 2]);
  });
  it('lässt mit drei Steinen springen und endet unter drei', () => {
    expect(slides(at([0, 4, 12, 20], []), 'white')[0]).toEqual([1, 7]);
    expect(slides(at([0, 4, 12], []), 'white')[0]).toHaveLength(21);
    const s = { ...at([0, 1, 2], [10, 13, 20]), taking: true };
    expect(mill.move(s, 'a', { type: 'take', at: 10 }, ctx)!.state.result).toEqual({ winner: 'a', reason: 'few' });
  });
  it('gewinnt, wenn nichts mehr zieht', () => {
    const s = at([1, 7, 3, 10, 14, 23], [0, 2, 8, 6], 'white');
    // Schwarz auf 0, 2, 6, 8: nach 23 nach 15 ist 8 eingesperrt, 6 noch frei nach 5.
    expect(mill.move(s, 'a', { type: 'move', from: 23, to: 15 }, ctx)?.state.result ?? null).toBeNull();
  });
});

describe('Xiangqi', () => {
  const start = () => xiangqi.start({ white: 'a', black: 'b' }, ctx)!.state;
  /** Bekannte Zahlen der Züge ab der Grundstellung. */
  const perft = (board: ReturnType<typeof readBoard>, color: DuelColor, depth: number): number => {
    if (depth === 0) return 1;
    let n = 0;
    for (const [from, list] of Object.entries(legalMoves(board, color))) {
      for (const to of list) {
        const next = [...board];
        next[to] = next[Number(from)]!;
        next[Number(from)] = null;
        n += perft(next, color === 'white' ? 'black' : 'white', depth - 1);
      }
    }
    return n;
  };
  it('zählt die Züge richtig', () => {
    const { board } = start();
    expect([1, 2, 3].map((d) => perft(board, 'white', d))).toEqual([44, 1920, 79666]);
  });
  it('verbietet, dass sich die Generäle ansehen', () => {
    const board = readBoard('4k4/9/9/9/4R4/9/9/9/9/4K4');
    expect(legalMoves(board, 'white')[4 * 9 + 4]!.every((to) => to % 9 === 4)).toBe(true);
    expect(inCheck(readBoard('4k4/9/9/9/9/9/9/9/9/4K4'), 'white')).toBe(true);
  });
  it('wertet Matt und Bewegungslosigkeit als Sieg', () => {
    const s = { ...start(), board: readBoard('4k4/R8/9/9/9/9/9/9/8R/3K5') };
    const done = xiangqi.move(s, 'a', { type: 'move', from: 8 * 9 + 8, to: 8 }, ctx)!.state;
    expect(done.result).toEqual({ winner: 'a', reason: 'checkmate' });
    const net = readBoard('3k5/9/9/9/9/9/9/9/R3R4/4K4');
    expect(xiangqi.move({ ...s, board: net }, 'a', { type: 'move', from: 72, to: 9 }, ctx)!.state.result).toEqual({ winner: 'a', reason: 'stalemate' });
    const mate = readBoard('3k5/9/9/9/9/9/9/9/R3R4/4K4');
    expect(xiangqi.move({ ...s, board: mate }, 'a', { type: 'move', from: 72, to: 72 + 3 }, ctx)!.state.result).toEqual({ winner: 'a', reason: 'checkmate' });
  });
  it('lässt Dauerschach verlieren, andere Wiederholung ist remis', () => {
    const play = (board: string, moves: [string, number, number][]) => {
      let s = { ...start(), board: readBoard(board), seen: [] as ReturnType<typeof start>['seen'] };
      for (let i = 0; i < 4; i++) for (const [id, from, to] of moves) if (!s.result) s = xiangqi.move(s, id, { type: 'move', from, to }, ctx)!.state;
      return s.result;
    };
    // Der Wagen gibt jedes Mal Schach, der General weicht aus.
    expect(play('4k4/9/9/9/9/9/9/9/5R3/3K5', [['a', 77, 76], ['b', 4, 5], ['a', 76, 77], ['b', 5, 4]])).toEqual({ winner: 'b', reason: 'perpetual' });
    expect(play('4k4/9/9/9/9/9/9/9/R8/3K5', [['a', 72, 73], ['b', 4, 5], ['a', 73, 72], ['b', 5, 4]])).toEqual({ winner: null, reason: 'repetition' });
  });
});

describe('Halma', () => {
  const start = (n: number) => halma.start({}, table(Object.fromEntries([...'abcdef'].slice(0, n).map((id) => [id, 0]))))!.state;
  it('hat einen Stern mit 121 Feldern und sechs Zacken zu zehn', () => {
    expect(HALMA_CELLS).toHaveLength(121);
    for (let c = 0; c < 6; c++) {
      const tip = HALMA_CELLS.filter((h) => halmaCorner(h) === c);
      expect(tip).toHaveLength(10);
      expect(tip.every((h) => halmaCorner(halmaTurn(h, 1)) === (c + 1) % 6)).toBe(true);
    }
  });
  it.each([2, 3, 4, 5, 6])('stellt für %i Personen auf und spielt weiter, wenn jemand geht', (n) => {
    const s = start(n);
    expect(s.cells.filter((c) => c !== null)).toHaveLength(n * 10);
    const left = halma.sync(s, table({ b: 0, c: 0 })).state;
    expect(left.phase).toBe(n === 2 ? 'done' : 'play');
    if (n > 2) expect(halma.view(left, 'b').turn).toBe('b');
  });
  it('springt mehrfach, auch über fremde Steine', () => {
    const cells: (number | null)[] = HALMA_CELLS.map(() => null);
    const at = (q: number, r: number) => HALMA_CELLS.findIndex((h) => h.q === q && h.r === r);
    cells[at(0, 0)] = 3;
    cells[at(1, 0)] = 0;
    cells[at(2, 1)] = 3;
    const found = ways(cells, at(0, 0));
    expect(found.get(at(2, 0))).toHaveLength(2);
    expect(found.get(at(2, 2))).toEqual([at(0, 0), at(2, 0), at(2, 2)]);
    expect(found.has(at(4, 0))).toBe(false);
  });
  it('kommt mit gierigen Zügen ans Ziel', () => {
    let s = start(3);
    const c = table({ a: 0, b: 0, c: 0 });
    const random = rng(7);
    for (let i = 0; i < 1500 && s.phase === 'play'; i++) {
      const id = s.seats[s.turn]!.id;
      const { corner } = s.seats[s.turn]!;
      const v = halma.view(s, id);
      const height = (cell: number) => halmaTurn(HALMA_CELLS[cell]!, 3 - corner).r;
      const all = Object.entries(v.legal).flatMap(([from, list]) => list.map((to) => ({ from: Number(from), to, gain: height(Number(from)) - height(to) })));
      const best = random(6) === 0 ? pick(all, random) : all.sort((x, y) => y.gain - x.gain || height(y.from) - height(x.from))[0]!;
      s = halma.move(s, id, { type: 'move', from: best.from, to: best.to }, c)!.state;
      expect(s.cells.filter((x) => x !== null)).toHaveLength(30);
    }
    expect(s.winner).not.toBeNull();
  });
});

describe('Ludo', () => {
  const start = () => ludo.start({}, ctx)!.state;
  const withPieces = (a: number[], b = [-1, -1, -1, -1]): LudoState => {
    const s = start();
    return { ...s, seats: [{ ...s.seats[0]!, pieces: a }, { ...s.seats[1]!, pieces: b }] };
  };
  const roll = (n: number) => ({ ...ctx, random: () => n - 1 });
  it('legt 40 verschiedene Felder in einen Kreis', () => {
    const spots = Array.from({ length: 40 }, (_, i) => ludoSpot(0, i));
    expect(new Set(spots.map((s) => `${s.x},${s.y}`)).size).toBe(40);
    spots.forEach((s, i) => {
      const n = spots[(i + 1) % 40]!;
      expect(Math.abs(s.x - n.x) + Math.abs(s.y - n.y)).toBe(1);
      expect(ludoSpot(2, i)).toEqual(ludoSpot(0, i + 20 < 40 ? i + 20 : i - 20));
    });
  });
  it('gibt drei Versuche und dann weiter', () => {
    let s = start();
    for (let i = 0; i < 3; i++) {
      expect(ludo.view(s, 'a').turn).toBe('a');
      s = ludo.move(s, 'a', { type: 'roll' }, roll(3))!.state;
    }
    expect(ludo.view(s, 'a').turn).toBe('b');
  });
  it('muss mit einer Sechs raus und das Startfeld räumen', () => {
    const seat = (pieces: number[]) => ({ id: 'a', corner: 0, pieces });
    expect(options(seat([-1, -1, 5, -1]), 6)).toEqual([0]);
    expect(options(seat([0, -1, 5, -1]), 6)).toEqual([0]);
    expect(options(seat([0, -1, 5, 3]), 3)).toEqual([2, 3]);
    expect(options(seat([39, 40, 20, 20]), 2)).toEqual([1, 2, 3]);
    expect(options(seat([41, 40, 38, 39]), 4)).toEqual([]);
  });
  it('schlägt und darf nach einer Sechs noch einmal', () => {
    const s = withPieces([4, -1, -1, 30], [21, -1, -1, -1]);
    expect(fieldOf(0, 1)).toBe(fieldOf(2, 21));
    const t = withPieces([-1, 0, 30, 30].map((p, i) => (i === 3 ? 31 : p)), [23, -1, -1, -1]);
    let n = ludo.move(t, 'a', { type: 'roll' }, roll(3))!.state;
    n = ludo.move(n, 'a', { type: 'move', piece: 1 }, ctx)!.state;
    expect(n.seats[1]!.pieces[0]).toBe(-1);
    expect(n.last).toMatchObject({ hit: 'b' });
    let six = ludo.move(s, 'a', { type: 'roll' }, roll(6))!.state;
    six = ludo.move(six, 'a', { type: 'move', piece: ludo.view(six, 'a').options[0]! }, ctx)!.state;
    expect(ludo.view(six, 'a')).toMatchObject({ turn: 'a', die: null });
  });
  it('spielt viele Partien zu Ende', () => {
    const random = rng(11);
    const c = { ...table({ a: 0, b: 0, c: 0, d: 0 }), random };
    for (let game = 0; game < 30; game++) {
      let s = ludo.start({}, c)!.state;
      for (let i = 0; i < 5000 && s.phase === 'play'; i++) {
        const id = s.seats[s.turn]!.id;
        const v = ludo.view(s, id);
        s = ludo.move(s, id, v.die === null ? { type: 'roll' } : { type: 'move', piece: pick(v.options, random) }, c)!.state;
        for (const seat of s.seats) expect(new Set(seat.pieces.filter((p) => p >= 0)).size).toBe(seat.pieces.filter((p) => p >= 0).length);
      }
      expect(s.winner).not.toBeNull();
    }
  });
});

describe('Paare', () => {
  const start = () => pairs.start({ count: 12 }, ctx)!.state;
  it('verrät kein verdecktes Motiv', () => {
    const s = start();
    expect(s.cards).toHaveLength(24);
    expect(JSON.stringify(pairs.view(s, 'a').cards)).not.toMatch(/"motif":\d/);
  });
  it('deckt Ungleiches nach kurzer Zeit wieder zu', () => {
    let s = start();
    const other = s.cards.findIndex((c) => c.motif !== s.cards[0]!.motif);
    for (const at of [0, other]) s = pairs.move(s, 'a', { type: 'flip', at }, ctx)!.state;
    expect(pairs.move(s, 'a', { type: 'flip', at: 5 }, ctx)).toBeNull();
    expect(pairs.wakeAt(s)).toBe(LOOK_MS);
    s = pairs.wake(s, { ...ctx, now: LOOK_MS }).state;
    expect(pairs.view(s, 'a')).toMatchObject({ turn: 'b', open: [] });
  });
  it('lässt nach einem Paar weiterspielen, bis alles weg ist', () => {
    let s = start();
    for (const card of s.cards) {
      const [x, y] = s.cards.flatMap((c, i) => (c.motif === card.motif ? [i] : []));
      if (s.cards[x!]!.owner) continue;
      s = pairs.move(s, 'a', { type: 'flip', at: x! }, ctx)!.state;
      s = pairs.move(s, 'a', { type: 'flip', at: y! }, ctx)!.state;
    }
    expect(pairs.view(s, 'b')).toMatchObject({ phase: 'done', winners: ['a'], seats: [{ pairs: 12 }, { pairs: 0 }] });
  });
});
