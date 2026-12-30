import { describe, expect, it } from 'vitest';
import { backgammon, legalMoves, type BackgammonState } from './backgammon.ts';
import { rng, table } from './testing.ts';

const ctx = table({ w: 1000, b: 1000 });
/** Steine als { Punkt: Anzahl }, jeweils aus eigener Sicht. */
const men = (map: Record<number, number>): number[] => Array.from({ length: 26 }, (_, i) => map[i] ?? 0);
const at = (white: Record<number, number>, black: Record<number, number>, dice: number[]): BackgammonState => ({
  ...backgammon.start({ white: 'w', black: 'b' }, ctx)!.state,
  men: { white: men(white), black: men(black) },
  turn: 'white',
  phase: 'move',
  dice,
  left: [...dice],
});
const options = (s: BackgammonState) => legalMoves(s, 'white').map((m) => `${m.from}/${m.to}`).sort();
const go = (s: BackgammonState, move: Parameters<typeof backgammon.move>[2], id = 'w', c = ctx) =>
  backgammon.move(s, id, move, c);

describe('Backgammon', () => {
  it('beginnt mit 15 Steinen und zwei verschiedenen Würfeln', () => {
    const { state } = backgammon.start({ white: 'w', black: 'b' }, ctx)!;
    expect(state.men.white.reduce((a, b) => a + b)).toBe(15);
    expect(state.dice[0]).not.toBe(state.dice[1]);
    expect(state.turn).toBe(state.dice[0]! > state.dice[1]! ? 'white' : 'black');
  });

  it('schlägt einzelne Steine und meidet besetzte Punkte', () => {
    // Weiß 10 mit 3 auf 7. Für Schwarz ist das Punkt 18.
    const s = at({ 10: 1, 1: 14 }, { 18: 1, 19: 2, 1: 12 }, [3, 4]);
    expect(options(s)).toEqual(['10/7']);
    const hit = go(s, { type: 'move', from: 10, die: 3 })!.state;
    expect(hit.men.black[25]).toBe(1);
    expect(hit.men.black[18]).toBe(0);
  });

  it('zwingt zuerst von der Bar', () => {
    const s = at({ 25: 1, 13: 14 }, { 5: 2, 1: 13 }, [5, 3]);
    expect(options(s)).toEqual(['25/22']);
    expect(options(at({ 25: 1, 13: 14 }, { 5: 2, 3: 2, 1: 11 }, [5, 3]))).toEqual([]);
  });

  it('verlangt beide Würfel, wenn das geht, sonst den höheren', () => {
    // 8/7 ginge auch, danach wäre die 6 aber blockiert.
    expect(options(at({ 8: 1, 3: 1 }, { 24: 2, 1: 13 }, [6, 1]))).toEqual(['3/2', '8/2']);
    // Ein Stein, 5 oder 6 frei, danach blockiert: nur die 6.
    const one = at({ 20: 1 }, { 16: 2, 1: 13 }, [6, 5]);
    expect(options(one)).toEqual(['20/14']);
  });

  it('würfelt aus, mit zu hohem Wurf nur vom hintersten Punkt', () => {
    expect(options(at({ 6: 1, 3: 2, 0: 12 }, { 1: 15 }, [5, 5]))).toEqual(['6/1']);
    expect(options(at({ 4: 1, 3: 2, 0: 12 }, { 1: 15 }, [6, 6]))).toEqual(['4/0']);
    expect(options(at({ 7: 1, 3: 2, 0: 12 }, { 1: 15 }, [3, 3]))).not.toContain('3/0');
  });

  it('spielt Pasche viermal', () => {
    const s = at({ 24: 2, 13: 13 }, { 1: 15 }, [2, 2, 2, 2]);
    const after = [1, 2, 3, 4].reduce((x) => go(x, { type: 'move', from: 13, die: 2 })!.state, s);
    expect(after.left).toEqual([]);
    expect(backgammon.view(after, 'w')).toMatchObject({ mayFinish: true, mayUndo: true });
  });

  it('nimmt zurück und gibt erst nach Bestätigung ab', () => {
    const s = at({ 24: 2, 13: 13 }, { 24: 2, 1: 13 }, [2, 1]);
    expect(go(s, { type: 'done' })).toBeNull();
    const moved = go(s, { type: 'move', from: 13, die: 2 })!.state;
    const back = go(moved, { type: 'undo' })!.state;
    expect([back.men, back.left, back.last]).toEqual([s.men, s.left, []]);
    const full = go(moved, { type: 'move', from: 11, die: 1 })!.state;
    expect(go(full, { type: 'done' }, 'b')).toBeNull();
    const next = go(full, { type: 'done' })!.state;
    expect(next).toMatchObject({ turn: 'black', phase: 'roll' });
    expect(go(next, { type: 'roll' }, 'b')!.state.phase).toBe('move');
  });

  it('unterscheidet einfachen Sieg, Gammon und Backgammon', () => {
    const end = (black: Record<number, number>) =>
      go(at({ 1: 1, 0: 14 }, black, [1, 2]), { type: 'move', from: 1, die: 2 })!.state.result;
    expect(end({ 1: 14, 0: 1 })).toEqual({ winner: 'w', reason: 'borneOff' });
    expect(end({ 1: 15 })).toMatchObject({ reason: 'gammon' });
    expect(end({ 1: 14, 20: 1 })).toMatchObject({ reason: 'backgammon' });
    expect(end({ 1: 14, 25: 1 })).toMatchObject({ reason: 'backgammon' });
  });

  it('spielt viele Partien zu Ende und verliert keinen Stein', () => {
    const random = rng(11);
    const c = table({ w: 0, b: 0 }, random);
    for (let g = 0; g < 25; g++) {
      let s = backgammon.start({ white: 'w', black: 'b' }, c)!.state;
      for (let i = 0; !s.result; i++) {
        if (i > 5000) throw new Error('kein Ende');
        const id = s[s.turn];
        const { legal, phase } = backgammon.view(s, id);
        const m = legal[random(legal.length || 1)];
        s = backgammon.move(s, id, phase === 'roll' ? { type: 'roll' } : m ? { type: 'move', ...m } : { type: 'done' }, c)!.state;
        for (const side of [s.men.white, s.men.black]) {
          if (side.reduce((a, b) => a + b) !== 15 || side.some((n) => n < 0)) throw new Error('Stein verloren');
        }
        for (let p = 1; p < 25; p++) if (s.men.white[p] && s.men.black[25 - p]) throw new Error('Punkt doppelt besetzt');
      }
    }
  });
});
