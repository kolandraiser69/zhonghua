import { describe, expect, it } from 'vitest';
import {
  anyFit, CITY_WATER, cityLines, cityQuarters, emptyPurse, ERA_IDS, filledCells, GOODS_T, HOME_CORNERS, PATHS, payFits, payFor, pieceCells, pieceShape, THREAD_STEPS, threadMap, WONDERS, wonderAt, type ThreadMove,
} from '../thread.ts';
import type { Ctx } from './module.ts';
import { rng, table } from './testing.ts';
import { thread, type ThreadState } from './thread.ts';

const ctx = (ids = 'ab'): Ctx => table(Object.fromEntries([...ids].map((id) => [id, 0])), rng(5));
const seat = (s: ThreadState, id: string) => s.seats.find((x) => x.id === id)!;
const go = (s: ThreadState, id: string, move: ThreadMove, ids = 'ab') => thread.move(s, id, move, ctx(ids))?.state ?? null;
/** Partie nach der Wahl der Völker, `a` ist dran. Steinvolk und Inselvolk, damit nichts Zufälliges auslöst. */
function play(ids = 'ab', length = 4): ThreadState {
  let s = thread.start({ length }, ctx(ids))!.state;
  for (const id of ids) s = go(s, id, { type: 'people', people: seat(s, id).offer[0]! }, ids)!;
  for (const x of s.seats) x.people = 'island';
  s.turn = 'a';
  return s;
}
const step = (s: ThreadState, id: string, path: (typeof PATHS)[number], ids = 'ab') => go(s, id, { type: 'step', path, pay: payFor(seat(s, id).goods, path, seat(s, id).paths[path], 0)! }, ids);

describe('Zeitfaden', () => {
  it('hat zwölf Schritte, fünf Gebäude je Pfad und zwölf Wunder', () => {
    for (const path of PATHS) {
      expect(THREAD_STEPS[path]).toHaveLength(12);
      expect(THREAD_STEPS[path].flat().filter(([what]) => what === 'build')).toHaveLength(5);
    }
    expect(WONDERS).toHaveLength(12);
    for (const w of WONDERS) expect(anyFit(w, filledCells([]))).toBe(true);
    expect([wonderAt('craft', 3), wonderAt('craft', 4)]).toEqual(['craft0', null]);
  });
  it('setzt Stücke gedreht in die Stadt, nie über den Rand', () => {
    expect(pieceShape('travel0')).toHaveLength(2);
    expect(pieceCells('travel0', 0, 0)).toEqual([0, 1]);
    expect(pieceCells('travel0', 0, 1)).toEqual([0, 6]);
    expect(pieceCells('travel0', 5, 0)).toBeNull();
    expect(pieceCells('farm', 35, 3)).toEqual([35]);
  });
  it('zählt volle Reihen und Viertel, Wasser gilt als voll', () => {
    const row = new Set([...CITY_WATER, 0, 2, 3, 4, 5]);
    expect(cityLines(row)).toBe(1);
    expect(cityQuarters(new Set([...CITY_WATER, 0, 6, 7]))).toEqual([0]);
  });
  it('verlangt die Ware des Pfads und genau den Preis', () => {
    const goods = { grain: 3, folk: 1, gold: 0, idea: 0 };
    expect(payFor(goods, 'travel', 0, 0)).toEqual({ ...emptyPurse(), grain: 1 });
    expect(payFor(goods, 'craft', 3, 0)).toBeNull();
    expect(payFor(goods, 'travel', 6, 1)).toEqual({ ...emptyPurse(), grain: 2 });
    expect(payFits({ ...emptyPurse(), grain: 1, folk: 1 }, goods, 'travel', 3, 0)).toBe(true);
    expect(payFits({ ...emptyPurse(), folk: 1 }, goods, 'travel', 3, 1)).toBe(false);
    expect(payFits({ ...emptyPurse(), grain: 3 }, goods, 'travel', 3, 0)).toBe(false);
  });
  it.each([2, 3, 4, 5])('gibt %i Personen getrennte Heimatfelder am Rand', (n) => {
    const { corners, near } = threadMap(n);
    const homes = HOME_CORNERS[n]!.map((i) => corners[i]!);
    expect(new Set(homes).size).toBe(n);
    for (const a of homes) expect(homes.some((b) => near[a]!.includes(b))).toBe(false);
  });
  it('deckt auf, gibt den Fund und wechselt dann die Person', () => {
    let s = step(play(), 'a', 'travel')!;
    const v = thread.view(s, 'a');
    expect(v.task).toEqual({ kind: 'find' });
    const at = v.targets[0]!;
    expect(go(s, 'b', { type: 'land', at })).toBeNull();
    s.lands[at]!.hidden = 'gold';
    const before = seat(s, 'a').goods.gold;
    s = go(s, 'a', { type: 'land', at })!;
    expect(seat(s, 'a')).toMatchObject({ finds: 1, goods: { gold: before + 1 } });
    expect(s.turn).toBe('b');
  });
  it('erobert nur neben eigenem Land, und jedes Land wechselt höchstens einmal', () => {
    let s = step(play(), 'a', 'might')!;
    const [at] = thread.view(s, 'a').targets as [number];
    s = go(s, 'a', { type: 'land', at })!;
    expect(s.lands[at]).toMatchObject({ owner: 'a', safe: false });
    for (const n of threadMap(2).near[at]!) s.lands[n] = { find: 'pts', hidden: 'pts', owner: 'b', safe: true };
    const before = seat(s, 'a').points;
    s = step(s, 'b', 'might')!;
    s = go(s, 'b', { type: 'land', at })!;
    expect(s.lands[at]).toMatchObject({ owner: 'b', safe: true });
    expect(seat(s, 'a').points).toBe(before + 3);
  });
  it('gibt das Wunder nur der ersten Person, auch zweimal dieselbe Karte geht nicht', () => {
    let s = play();
    for (const x of s.seats) Object.assign(x, { paths: { ...x.paths, science: 3 }, goods: { grain: 5, folk: 5, gold: 5, idea: 5 } });
    s = step(s, 'a', 'science')!;
    expect(thread.view(s, 'a').task).toEqual({ kind: 'place', piece: 'school' });
    s = go(s, 'a', { type: 'place', at: 0, turn: 0 })!;
    expect(go(s, 'a', { type: 'place', at: 0, turn: 0 })).toBeNull();
    expect(thread.view(s, 'a').task).toEqual({ kind: 'place', piece: 'science0' });
    s = go(s, 'a', { type: 'place', at: 2, turn: 0 })!;
    s = step(s, 'b', 'science')!;
    s = go(s, 'b', { type: 'place', at: 0, turn: 0 })!;
    expect(s.turn).toBe('a');
    expect(s.wonders).toEqual({ science0: 'a' });
  });
  it('schenkt für ein volles Viertel eine Ware nach Wahl', () => {
    let s = play();
    Object.assign(seat(s, 'a'), { city: [{ piece: 'farm', cells: [0] }, { piece: 'farm', cells: [6] }], paths: { travel: 0, science: 1, craft: 0, might: 0 }, goods: { grain: 2, folk: 2, gold: 2, idea: 2 } });
    s = step(s, 'a', 'science')!;
    s = go(s, 'a', { type: 'place', at: 7, turn: 0 })!;
    expect(thread.view(s, 'a').task).toEqual({ kind: 'any' });
    s = go(s, 'a', { type: 'good', good: 'folk' })!;
    expect(s.turn).toBe('b');
  });
  it('zahlt im neuen Zeitalter Waren und Punkte und legt die Karte ab', () => {
    let s = play();
    Object.assign(seat(s, 'a'), { hand: ['saga'], built: { farm: 1, school: 0, market: 0, home: 0 }, goods: emptyPurse(), points: 0 });
    expect(go(s, 'a', { type: 'era', card: null })).toBeNull();
    s = go(s, 'a', { type: 'era', card: 'saga' })!;
    expect(seat(s, 'a')).toMatchObject({ age: 2, goods: { grain: 2, folk: 1, gold: 1, idea: 1 }, points: 2 + 9, eras: ['saga'] });
    expect(seat(s, 'a').hand).toHaveLength(1);
  });
  it('senkt den Preis mit der passenden Zeitalterkarte', () => {
    const s = play();
    seat(s, 'a').eras = ['roads'];
    expect(go(s, 'a', { type: 'step', path: 'travel', pay: emptyPurse() })).not.toBeNull();
    expect(go(s, 'a', { type: 'step', path: 'craft', pay: emptyPurse() })).toBeNull();
  });
  it('endet, wenn alle mit dem letzten Zeitalter fertig sind', () => {
    let s = play();
    for (const x of s.seats) x.age = 4;
    seat(s, 'b').points = 90;
    s = go(s, 'a', { type: 'era', card: null })!;
    expect(s).toMatchObject({ phase: 'play', turn: 'b' });
    s = go(s, 'b', { type: 'era', card: null })!;
    expect(s).toMatchObject({ phase: 'done', result: 'full', winners: ['b'], turn: null });
    expect(go(s, 'a', { type: 'next' })).toMatchObject({ phase: 'people', game: 2 });
  });
  it('geht weiter, wenn jemand mitten im Zug geht, und endet unter zwei Personen ohne Wertung', () => {
    const s = step(play('abc'), 'a', 'travel', 'abc')!;
    const two = thread.sync(s, ctx('bc')).state;
    expect(two).toMatchObject({ phase: 'play', todo: [] });
    expect(['b', 'c']).toContain(two.turn);
    expect(two.lands.some((l) => l.owner === 'a')).toBe(false);
    expect(thread.sync(two, ctx('c')).state).toMatchObject({ phase: 'done', result: 'left', winners: [] });
  });
  it('beginnt nach der Wahl der Völker auch dann, wenn die letzte Person geht', () => {
    let s = thread.start({ length: 3 }, ctx('abc'))!.state;
    const key = thread.key(s);
    for (const id of 'ab') s = go(s, id, { type: 'people', people: seat(s, id).offer[1]! }, 'abc')!;
    expect(thread.key(s)).toBe(key);
    expect(thread.sync(s, ctx('ab')).state).toMatchObject({ phase: 'play' });
  });
  it('zeigt anderen weder Karten noch unentdeckte Länder', () => {
    const s = play();
    seat(s, 'a').hand = [ERA_IDS[0]!];
    const text = JSON.stringify(thread.view(s, 'b'));
    expect(text).not.toContain('hidden');
    expect(thread.view(s, 'b').hand).toEqual(seat(s, 'b').hand);
    expect(thread.view(s, 'b').lands.filter((l) => l.find === null)).toHaveLength(19 - 2 - 4);
  });
  it('weist erfundene Züge ab', () => {
    for (const bad of [null, {}, { type: 'step', path: 'x', pay: {} }, { type: 'step', path: 'travel', pay: { grain: -1, folk: 0, gold: 0, idea: 0 } }, { type: 'land', at: 1.5 }, { type: 'place', at: 36, turn: 0 }, { type: 'era', card: 'x' }, { type: 'good', good: 'x' }])
      expect(thread.parseMove(bad)).toBeNull();
    expect(thread.parseOptions({ length: 9 })).toBeNull();
    expect(GOODS_T).toHaveLength(4);
  });
});
