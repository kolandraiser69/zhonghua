import { describe, expect, it } from 'vitest';
import { FIVES } from '../views.ts';
import { GAMES } from '../protocol.ts';
import { TWIST_GAMES } from '../effects.ts';
import { fives, type FivesState } from './fives.ts';
import { GAME_MODULES } from './index.ts';
import { lastcard } from './lastcard.ts';
import { table } from './testing.ts';

const ctx = table({ a: 0, b: 0, c: 0 });
const NONE = [false, false, false, false, false];

describe('Eingriffe der Zuschauer', () => {
  it('gibt es genau in den Spielen, die die App nennt', () => {
    expect(GAMES.filter((g) => GAME_MODULES[g].twist).sort()).toEqual([...TWIST_GAMES].sort());
  });

  it('Kartenregen: alle ziehen eine Karte und sehen nur ihre eigene, höchstens zweimal pro Runde', () => {
    const start = lastcard.start(lastcard.parseOptions({})!, ctx)!.state;
    const once = lastcard.twist!(start, ctx)!.state;
    expect(once.seats.map((s) => s.hand.length)).toEqual([8, 8, 8]);
    expect(once.pile.length).toBe(start.pile.length - 3);
    expect(lastcard.key(once)).not.toBe(lastcard.key(start));
    const a = lastcard.view(once, 'a');
    expect(a.hand).toHaveLength(8);
    expect(a.events).toEqual(['a', 'b', 'c'].map((id) => ({ type: 'draw', id, count: 1 })));
    expect(lastcard.view(once, 'zuschauer').hand).toEqual([]);
    const twice = lastcard.twist!(once, ctx)!.state;
    expect(lastcard.twist!(twice, ctx)).toBeNull();
    expect(lastcard.twist!({ ...start, phase: 'done' }, ctx)).toBeNull();
  });

  it('Kartenregen: nimmt die Ansagepflicht, und reicht der Stapel nicht für alle, zieht niemand', () => {
    const start = lastcard.start(lastcard.parseOptions({})!, ctx)!.state;
    expect(lastcard.twist!({ ...start, exposed: 'a' }, ctx)!.state.exposed).toBeNull();
    expect(lastcard.twist!({ ...start, pile: ['r1', 'r2'], discard: ['b1'] }, ctx)).toBeNull();
    const mixed = lastcard.twist!({ ...start, pile: ['r1'], discard: ['g1', 'g2', 'b1'] }, ctx)!.state;
    expect(mixed.seats.map((s) => s.hand.length)).toEqual([8, 8, 8]);
    expect(mixed.discard).toEqual(['b1']);
  });

  it('Bonuswurf: genau ein vierter Wurf pro Person, in einem einzigen Zug', () => {
    const roll = (s: FivesState, id: string) => fives.move(s, id, { type: 'roll', keep: NONE }, ctx)?.state ?? null;
    let s = fives.twist!(fives.start({}, ctx)!.state, ctx)!.state;
    for (let i = 4; i > 0; i--) {
      expect(fives.view(s, 'a').left).toBe(i);
      s = roll(s, 'a')!;
    }
    expect(fives.view(s, 'a')).toMatchObject({ left: 0, rolls: 4 });
    expect(roll(s, 'a')).toBeNull();
    expect(s.seats.map((x) => x.extra)).toEqual([0, 1, 1]);
    s = fives.move(s, 'a', { type: 'write', kind: 'chance' }, ctx)!.state;
    expect(fives.view(s, 'b').left).toBe(4);
  });

  it('Bonuswurf: bleibt erhalten, wenn jemand nach drei Würfen schreibt', () => {
    let s = fives.twist!(fives.start({}, ctx)!.state, ctx)!.state;
    s = fives.move(s, 'a', { type: 'roll', keep: NONE }, ctx)!.state;
    s = fives.move(s, 'a', { type: 'write', kind: 'chance' }, ctx)!.state;
    expect(s.seats[0]!.extra).toBe(1);
  });

  it('Bonuswurf: geht nicht, wenn nicht mehr alle etwas davon hätten', () => {
    const s = fives.start({}, ctx)!.state;
    const full = Object.fromEntries(FIVES.map((k) => [k, 1]));
    const { chance: _, ...oneOpen } = full;
    expect(fives.twist!({ ...s, seats: [{ id: 'a', card: full, extra: 0 }, s.seats[1]!] }, ctx)).toBeNull();
    expect(fives.twist!({ ...s, seats: [{ id: 'a', card: oneOpen, extra: 1 }, s.seats[1]!] }, ctx)).toBeNull();
    expect(fives.twist!({ ...s, seats: [{ id: 'a', card: oneOpen, extra: 0 }, s.seats[1]!] }, ctx)).not.toBeNull();
  });
});
