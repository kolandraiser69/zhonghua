import { describe, expect, it } from 'vitest';
import { lantern, moves, reach } from './lantern.ts';
import type { Ctx } from './module.ts';

const seeded = (seed: number) => (max: number) => {
  seed = (seed * 48271) % 2147483647;
  return seed % max;
};
const ctx = (seed = 5): Ctx => ({ now: 0, random: seeded(seed), seats: ['a', 'b'].map((id) => ({ id, role: 'player', connected: true, chips: 0 })) });
const start = (seed = 5) => lantern.start({ white: 'a', black: 'b' }, ctx(seed))!.state;
type S = ReturnType<typeof start>;
const at = (x: number, y: number) => y * 7 + x;
const place = (pieces: [number, 'white' | 'black', boolean][], n = 1): S => {
  const s = start();
  s.board = Array(49).fill(null);
  s.steps = Array(49).fill(n);
  for (const [i, color, isLantern] of pieces) s.board[i] = { color, lantern: isLantern };
  return s;
};
const move = (s: S, id: string, from: number, to: number) => lantern.move(s, id, { type: 'move', from, to }, ctx())?.state;
const LAMPS: [number, 'white' | 'black', boolean][] = [[at(0, 5), 'white', true], [at(6, 1), 'black', true]];

describe('Laternenlauf', () => {
  it('beginnt mit fairen, jedes Mal anderen Zahlen', () => {
    const s = start();
    expect(s.steps.every((n, i) => n === s.steps[48 - i] && n >= 1 && n <= 3)).toBe(true);
    expect(start(9).steps).not.toEqual(s.steps);
    expect(s.board.filter((p) => p?.lantern)).toHaveLength(2);
    expect(s.board.filter(Boolean)).toHaveLength(14);
  });

  it('geht genau so weit wie die Zahl, mit höchstens einer Abbiegung', () => {
    const s = place([...LAMPS, [at(3, 3), 'white', false]], 3);
    const to = reach(s, at(3, 3));
    expect(to).toContain(at(3, 0));
    expect(to).toContain(at(5, 2));
    expect(to).toContain(at(4, 1));
    // Ein Haken zurück bräuchte zwei Abbiegungen.
    expect(to).not.toContain(at(3, 2));
    expect(to).not.toContain(at(3, 3));
    expect(to).toHaveLength(12);
  });

  it('springt nicht über Figuren und schlägt nur fremde', () => {
    const s = place([...LAMPS, [at(3, 3), 'white', false], [at(3, 2), 'black', false], [at(4, 3), 'white', false]], 2);
    const to = reach(s, at(3, 3));
    expect(to).not.toContain(at(3, 1));
    expect(to).not.toContain(at(5, 3));
    expect(to).not.toContain(at(4, 2));
    expect(reach({ ...s, steps: Array(49).fill(1) }, at(3, 3))).toEqual([at(3, 2), at(2, 3), at(3, 4)]);
  });

  it('dreht nur das verlassene Feld weiter', () => {
    const s = place([...LAMPS, [at(3, 3), 'white', false]], 3);
    const next = move(s, 'a', at(3, 3), at(3, 0))!;
    expect(next.steps[at(3, 3)]).toBe(1);
    expect(next.steps.filter((n) => n !== 3)).toHaveLength(1);
    expect(next.turn).toBe('black');
    expect(move(s, 'b', at(6, 1), at(6, 2))).toBeUndefined();
  });

  it('endet, wenn eine Laterne geschlagen wird oder ankommt', () => {
    const near = place([[at(0, 1), 'white', true], [at(6, 1), 'black', true], [at(6, 2), 'white', false]]);
    expect(lantern.view({ ...near, turn: 'black' }, 'b').danger).toBe(true);
    expect(move(near, 'a', at(6, 2), at(6, 1))!.result).toEqual({ winner: 'a', reason: 'snuffed' });
    expect(move(near, 'a', at(0, 1), at(0, 0))!.result).toEqual({ winner: 'a', reason: 'arrived' });
    // Die Laterne geht immer nur einen Schritt, egal was unter ihr steht.
    expect(reach({ ...near, steps: Array(49).fill(3) }, at(0, 1))).toHaveLength(3);
  });

  it('zeigt Züge nur der Person am Zug und endet immer', () => {
    const s = start();
    expect(Object.keys(lantern.view(s, 'b').legal)).toHaveLength(0);
    expect(lantern.view(s, 'a').legal).toEqual(moves(s, 'white'));
    for (let seed = 1; seed <= 40; seed++) {
      const random = seeded(seed * 77);
      let g = start(seed);
      let n = 0;
      for (; !g.result && n < 2_000; n++) {
        const legal = Object.entries(moves(g, g.turn));
        const [from, to] = legal[random(legal.length)]!;
        g = move(g, g[g.turn], Number(from), to[random(to.length)]!)!;
      }
      expect(g.result).not.toBeNull();
    }
  });
});
