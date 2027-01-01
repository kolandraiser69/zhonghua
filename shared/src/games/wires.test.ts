import { describe, expect, it } from 'vitest';
import { WIRE_LEVELS, wiresLeft, type WireName, type WiresMove } from '../wires.ts';
import { copy, type Ctx } from './module.ts';
import { rng } from './testing.ts';
import { wires, type WiresState } from './wires.ts';

const ctx = (n: number, seed = 1): Ctx => ({ now: 0, random: rng(seed), seats: ['a', 'b', 'c', 'd', 'e', 'f', 'g'].slice(0, n).map((id) => ({ id, role: 'player', connected: true, chips: 0 })) });
const wire = (name: WireName, cut = false) => ({ name, after: typeof name === 'number' ? null : 3, cut, hint: false });
const start = (n = 3, level: (typeof WIRE_LEVELS)[number] = 'medium', seed = 1) => wires.start({ level }, ctx(n, seed))!.state;
/** Eine Stellung mit festen Drähten, `a` ist dran. */
function put(...rows: WireName[][]): WiresState {
  const s = start(rows.length);
  s.seats.forEach((seat, i) => (seat.wires = rows[i]!.map((n) => wire(n))));
  return Object.assign(s, { phase: 'play', hints: 0, yellow: { spots: [3], count: rows.flat().filter((n) => n === 'yellow').length }, red: { spots: [3], count: 1 } });
}
const go = (s: WiresState, id: string, move: WiresMove) => wires.move(s, id, move, ctx(s.seats.length))?.state ?? null;

describe('Kurzschluss', () => {
  it('verteilt alle Drähte sortiert, jede Zahl viermal', () => {
    for (const level of WIRE_LEVELS) for (let n = 3; n <= 6; n++) {
      const s = start(n, level, n);
      const all = s.seats.flatMap((x) => x.wires);
      expect(all.length).toBe({ easy: 49, medium: 51, hard: 54 }[level]);
      for (let v = 1; v <= 12; v++) expect(all.filter((w) => w.name === v).length).toBe(4);
      expect(all.filter((w) => w.name === 'yellow').every((w) => s.yellow.spots.includes(w.after!))).toBe(true);
      for (const seat of s.seats) {
        const at = seat.wires.map((w) => (typeof w.name === 'number' ? w.name : w.after! + 0.3));
        expect(at).toEqual([...at].sort((a, b) => a - b));
      }
    }
    for (const n of [1, 2, 7]) expect(wires.start({ level: 'easy' }, ctx(n))).toBeNull();
  });

  it('beginnt mit einem Zettel pro Person, nur auf Blau', () => {
    let s = put([1, 'yellow'], [1, 'yellow'], [1]);
    Object.assign(s, { phase: 'hint', hints: 3 });
    expect(go(s, 'a', { type: 'hint', at: 1 })).toBeNull();
    expect(go(s, 'b', { type: 'hint', at: 0 })).toBeNull();
    s = go(s, 'a', { type: 'hint', at: 0 })!;
    expect(wires.view(s, 'b').seats[0]!.wires).toMatchObject([{ name: 1, hint: true }, { name: null }]);
    s = go(s, 'b', { type: 'hint', at: 0 })!;
    expect(go(s, 'c', { type: 'hint', at: 0 })).toMatchObject({ phase: 'play', turn: 0 });
    expect([3, 4, 5, 6].map((n) => start(n).hints)).toEqual([3, 4, 10, 12]);
  });

  it('schneidet passende Paare und bestraft Fehler mit einem Zettel', () => {
    const s = put([1, 2, 'red'], [1, 2, 3], [3, 4]);
    const hit = go(s, 'a', { type: 'cut', id: 'b', at: [1], mine: 1 })!;
    expect([hit.seats[0]!.wires[1]!.cut, hit.seats[1]!.wires[1]!.cut, hit.mistakes, hit.turn]).toEqual([true, true, 0, 1]);
    const miss = go(s, 'a', { type: 'cut', id: 'b', at: [2], mine: 1 })!;
    expect(miss).toMatchObject({ mistakes: 1, turn: 1 });
    expect(wires.view(miss, 'c').seats).toMatchObject([{ has: [2] }, { wires: [{}, {}, { name: 3, hint: true, cut: false }] }, {}]);
    // Der rote lässt sich nicht nennen, eigene Drähte sind kein Ziel.
    expect(go(s, 'a', { type: 'cut', id: 'b', at: [0], mine: 2 })).toBeNull();
    expect(go(s, 'a', { type: 'cut', id: 'a', at: [1], mine: 1 })).toBeNull();
    expect(go({ ...copy(s), mistakes: s.limit - 1 }, 'a', { type: 'cut', id: 'b', at: [2], mine: 1 })).toMatchObject({ phase: 'done', result: 'mistakes' });
  });

  it('explodiert bei Rot, der Doppelgriff schützt, solange einer der beiden nicht rot ist', () => {
    const s = put([1, 2], [1, 'red', 5], [2, 5]);
    expect(go(s, 'a', { type: 'cut', id: 'b', at: [1], mine: 0 })).toMatchObject({ result: 'red' });
    const two = go(s, 'a', { type: 'cut', id: 'b', at: [1, 2], mine: 0 })!;
    expect(two).toMatchObject({ phase: 'play', mistakes: 1 });
    expect(two.seats[1]!.wires.map((w) => w.hint)).toEqual([false, false, true]);
    const hit = go(s, 'a', { type: 'cut', id: 'b', at: [0, 1], mine: 0 })!;
    expect(hit.seats[1]!.wires.map((w) => w.cut)).toEqual([true, false, false]);
    expect(hit.seats[0]!.probe).toBe(false);
    expect(go({ ...hit, turn: 0 }, 'a', { type: 'cut', id: 'b', at: [1, 2], mine: 1 })).toBeNull();
  });

  it('schneidet allein nur, was vollständig in einer Hand liegt', () => {
    const s = put([1, 1, 2], [2, 3], [3, 3, 3]);
    expect(go(s, 'a', { type: 'solo', mine: 2 })).toBeNull();
    expect(go(s, 'a', { type: 'solo', mine: 0 })!.seats[0]!.wires.map((w) => w.cut)).toEqual([true, true, false]);
  });

  it('sichert übrige rote Drähte von selbst und ist gewonnen, wenn nichts mehr steckt', () => {
    const s = put([1, 2], [1, 'red'], [2]);
    const one = go(s, 'a', { type: 'cut', id: 'b', at: [0], mine: 0 })!;
    expect(one).toMatchObject({ phase: 'play', turn: 2 });
    expect(one.seats[1]!.wires[1]!.cut).toBe(true);
    expect(go(one, 'c', { type: 'cut', id: 'a', at: [1], mine: 0 })).toMatchObject({ phase: 'done', result: 'won' });
  });

  it('gibt Werkzeuge frei, sobald ein Paar ihrer Zahl durch ist, jedes einmal', () => {
    const s = put([1, 2, 7], [1, 2, 2], [7, 8]);
    s.tools.forEach((x, i) => (x.number = i + 1));
    s.mistakes = 1;
    expect(go(s, 'a', { type: 'fuse' })).toBeNull();
    for (const seat of s.seats) for (const w of seat.wires) if (w.name === 1 || (w.name === 2 && seat.id !== 'b')) w.cut = true;
    s.seats[2]!.wires.push(wire(3, true), wire(3, true), wire(2, true));
    const fused = go(s, 'a', { type: 'fuse' })!;
    expect(fused).toMatchObject({ mistakes: 0, turn: 0 });
    expect(go(fused, 'a', { type: 'fuse' })).toBeNull();
    expect(go(s, 'a', { type: 'lamp', at: 2 })!.seats[0]!.wires[2]!.hint).toBe(true);
    expect(go(s, 'a', { type: 'meter', id: 'b', at: 1 })!.pairs).toEqual([{ id: 'b', at: 1, same: true }]);
    expect(go(s, 'a', { type: 'meter', id: 'c', at: 0 })!.pairs).toEqual([{ id: 'c', at: 0, same: false }]);
    expect(go(s, 'a', { type: 'meter', id: 'b', at: 2 })).toBeNull();
  });

  it('zeigt fremde Drähte nie und zählt, was noch steckt', () => {
    const v = wires.view(start(4, 'hard'), 'a');
    expect(v.seats.slice(1).every((s) => s.wires.every((w) => w.name === null && w.after === null))).toBe(true);
    expect([wiresLeft(v, 5), wiresLeft(v, 'yellow'), wiresLeft(v, 'red')]).toEqual([4, 4, 2]);
  });

  it('endet ohne Wertung, wenn jemand geht, und gibt danach neu aus', () => {
    const s = wires.sync(start(4), ctx(3)).state;
    expect(s).toMatchObject({ phase: 'done', result: 'left' });
    expect(wires.move(s, 'a', { type: 'next' }, ctx(3))!.state).toMatchObject({ round: 2, phase: 'hint' });
  });
});
