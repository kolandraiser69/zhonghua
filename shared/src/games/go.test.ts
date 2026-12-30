import { describe, expect, it } from 'vitest';
import type { GoMove } from '../views.ts';
import { countArea, go, type GoState } from './go.ts';
import type { Ctx } from './module.ts';

const ctx: Ctx = {
  now: 0,
  random: () => 0,
  seats: ['b', 'w'].map((id) => ({ id, role: 'player', connected: true, chips: 0 })),
};
const start = (size = 9, komi = 7.5) => go.start({ black: 'b', white: 'w', size, komi }, ctx)!.state;
const act = (s: GoState, who: string, move: GoMove) => go.move(s, who, move, ctx)?.state ?? null;
/** Züge abwechselnd ab Schwarz, "xy" oder "-" für Passen. */
const line = (s: GoState, moves: string): GoState =>
  moves.split(' ').reduce((state, m) => {
    const who = state.sign === 1 ? 'b' : 'w';
    const next = act(state, who, m === '-' ? { type: 'pass' } : { type: 'place', x: Number(m[0]), y: Number(m[1]) });
    if (!next) throw new Error(`verboten: ${m}`);
    return next;
  }, s);
const board = (rows: string) => rows.split('/').map((r) => [...r].map((c) => (c === 'X' ? 1 : c === 'O' ? -1 : 0)));

describe('Go', () => {
  it('schlägt Steine ohne Freiheiten', () => {
    const s = line(start(), '10 00 01');
    expect(s.board[0]![0]).toBe(0);
    expect(s.captures).toEqual({ black: 1, white: 0 });
  });
  it('verbietet besetzte Punkte, Selbstmord und Züge außerhalb', () => {
    const s = line(start(), '10 88 01');
    expect(act(s, 'w', { type: 'place', x: 1, y: 0 })).toBeNull();
    expect(act(s, 'w', { type: 'place', x: 0, y: 0 })).toBeNull();
    expect(act(s, 'w', { type: 'place', x: 12, y: 0 })).toBeNull();
    expect(act(s, 'b', { type: 'place', x: 5, y: 5 })).toBeNull();
  });
  it('verbietet sofortiges Zurückschlagen im Ko, erlaubt es nach einer Drohung', () => {
    // Weiß steht auf 11, Schwarz schlägt ihn mit 21. Weiß darf nicht direkt auf 11 zurück.
    const s = line(start(), '10 20 01 31 12 22 88 11 21');
    expect(s.board[1]![1]).toBe(0);
    expect(act(s, 'w', { type: 'place', x: 1, y: 1 })).toBeNull();
    const later = line(s, '78 77');
    expect(act(later, 'w', { type: 'place', x: 1, y: 1 })).not.toBeNull();
  });
  it('verbietet auch das Wiederholen einer älteren Stellung (Superko)', () => {
    const s = line(start(), '10 20 01 31 12 22 88 11 21');
    // Zweimal Passen ändert die Stellung nicht: Zurückschlagen bliebe eine Wiederholung.
    const passed = line(s, '-');
    const black = act(passed, 'b', { type: 'pass' })!;
    expect(black.phase).toBe('count');
    const resumed = act(black, 'b', { type: 'resume' })!;
    expect(resumed.phase).toBe('play');
    expect(act(resumed, 'w', { type: 'place', x: 1, y: 1 })).toBeNull();
  });
  it('zählt Fläche mit Komi und lässt neutrale Punkte aus', () => {
    const b = board('.X.O./.X.O./.X.O./.X.O./.X.O.') as GoState['board'];
    expect(countArea(b, [], 7.5)).toMatchObject({ black: 10, white: 17.5 });
  });
  it('rechnet tote Steine dem Gebiet zu und braucht beide Zustimmungen', () => {
    let s: GoState = { ...start(9, 0.5), board: board(['....X....', '..O.X....', ...Array(7).fill('....X....')].join('/')) as GoState['board'] };
    s = line(s, '- -');
    expect(go.view(s, 'b').score).toEqual({ black: 45, white: 1.5 });
    s = act(s, 'w', { type: 'dead', x: 2, y: 1 })!;
    expect(go.view(s, 'b').score).toEqual({ black: 81, white: 0.5 });
    s = act(s, 'b', { type: 'agree' })!;
    expect(s.phase).toBe('count');
    const changed = act(s, 'w', { type: 'dead', x: 2, y: 1 })!;
    expect(changed.agreed).toEqual([]);
    s = act(s, 'w', { type: 'agree' })!;
    expect(s.result).toEqual({ winner: 'b', reason: 'score' });
  });
  it('kommt bei Gleichstand ohne Komi auf Unentschieden', () => {
    let s = line(start(9, 0), '- -');
    s = act(s, 'b', { type: 'agree' })!;
    expect(act(s, 'w', { type: 'agree' })!.result).toEqual({ winner: null, reason: 'score' });
  });
});
