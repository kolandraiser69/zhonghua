import { describe, expect, it } from 'vitest';
import type { WorldMove } from '../views.ts';
import { CONTINENT_IDS, CONTINENTS, LANDS, neighbours, reachable, type LandId } from '../worldmap.ts';
import type { Ctx } from './module.ts';
import { rng, table } from './testing.ts';
import { findSet, income, world, type WorldState } from './world.ts';

const ctxOf = (ids: string, random = rng(5)): Ctx => table(Object.fromEntries([...ids].map((id) => [id, 0])), random);
const start = (ids = 'abc', missions = true, ctx = ctxOf(ids)) => world.start({ missions }, ctx)!.state;
/** Alles gehört Platz 1, nur die genannten Gebiete nicht. */
function board(lands: Partial<Record<LandId, [number | null, number]>>, more: Partial<WorldState> = {}): WorldState {
  const state = start('abc', false);
  for (const id of LANDS) {
    const [seat, troops] = lands[id] ?? [1, 1];
    state.lands[id] = { seat, troops };
  }
  return { ...state, turn: 0, phase: 'attack', toPlace: 0, ...more };
}
const go = (s: WorldState, move: WorldMove, ctx = ctxOf('abc'), id = s.seats[s.turn]!.id) => world.move(s, id, move, ctx)?.state ?? null;
/** Würfel in dieser Reihenfolge, 1 bis 6. */
const rolls = (...values: number[]): Ctx => ctxOf('abc', () => values.shift()! - 1);

describe('Karte', () => {
  it('hat 30 Gebiete, beidseitige Grenzen und zusammenhängende Kontinente', () => {
    expect(new Set(LANDS).size).toBe(30);
    for (const id of LANDS) {
      expect(neighbours(id).length).toBeGreaterThan(0);
      expect(new Set(neighbours(id)).size).toBe(neighbours(id).length);
      for (const n of neighbours(id)) expect(neighbours(n)).toContain(id);
    }
    expect(reachable('alaska', () => true)).toHaveLength(29);
    for (const c of CONTINENT_IDS) {
      const lands: readonly LandId[] = CONTINENTS[c].lands;
      expect(reachable(lands[0]!, (id) => lands.includes(id))).toHaveLength(lands.length - 1);
    }
  });
});

describe('Weltkarte', () => {
  it('verteilt Gebiete und Truppen, nur für 3 bis 6 Personen', () => {
    for (const [ids, troops] of [['abc', 26], ['abcd', 22], ['abcde', 18], ['abcdef', 15]] as const) {
      const { seats } = world.view(start(ids), 'a');
      expect(seats.map((s) => s.troops)).toEqual(Array(ids.length).fill(troops));
      expect(Math.max(...seats.map((s) => s.lands)) - Math.min(...seats.map((s) => s.lands))).toBeLessThanOrEqual(1);
      expect(new Set(start(ids).seats.map((s) => JSON.stringify(s.mission))).size).toBe(ids.length);
    }
    expect(world.start({ missions: true }, ctxOf('ab'))).toBeNull();
    expect(world.start({ missions: true }, ctxOf('abcdefg'))).toBeNull();
  });

  it('gibt Truppen für Gebiete und Kontinente', () => {
    expect(income(board({ japan: [0, 1] }), 0)).toBe(3);
    expect(income(board({ andes: [0, 1], brazil: [0, 1], patagonia: [0, 1] }), 0)).toBe(5);
    expect(income(board({}), 1)).toBe(10 + 21);
  });

  it('setzt Truppen nur auf eigene Gebiete', () => {
    const s = board({ japan: [0, 1] }, { phase: 'place', toPlace: 3 });
    expect(go(s, { type: 'place', land: 'china', count: 1 })).toBeNull();
    expect(go(s, { type: 'place', land: 'japan', count: 4 })).toBeNull();
    expect(go(s, { type: 'attack', from: 'japan', to: 'china', all: false })).toBeNull();
    const one = go(s, { type: 'place', land: 'japan', count: 1 })!;
    expect(one).toMatchObject({ phase: 'place', toPlace: 2 });
    expect(go(one, { type: 'place', land: 'japan', count: 2 })).toMatchObject({ phase: 'attack' });
    expect(world.move(s, 'x', { type: 'place', land: 'japan', count: 1 }, ctxOf('abc'))).toBeNull();
    for (const count of [0, -1, 1.5, '2', NaN]) expect(world.parseMove({ type: 'place', land: 'japan', count })).toBeNull();
    expect(world.parseMove({ type: 'place', land: 'toString', count: 1 })).toBeNull();
  });

  it('vergleicht Würfel, Gleichstand hält der Verteidiger', () => {
    const s = board({ japan: [0, 4], china: [1, 3] });
    const after = go(s, { type: 'attack', from: 'japan', to: 'china', all: false }, rolls(2, 6, 4, 4, 5))!;
    expect(after.battle).toEqual({ from: 'japan', to: 'china', attack: [6, 4, 2], defend: [5, 4], conquered: false });
    expect([after.lands.japan.troops, after.lands.china.troops]).toEqual([3, 2]);
    expect(go(s, { type: 'attack', from: 'japan', to: 'india', all: false })).toBeNull();
    expect(go(board({ japan: [0, 1] }), { type: 'attack', from: 'japan', to: 'china', all: false })).toBeNull();
  });

  it('rückt nach einer Eroberung mit genug Truppen ein', () => {
    const s = board({ japan: [0, 6], china: [1, 1] });
    const won = go(s, { type: 'attack', from: 'japan', to: 'china', all: false }, rolls(6, 6, 6, 1))!;
    expect(won).toMatchObject({ phase: 'occupy', occupy: { min: 3, max: 5 }, conquered: true });
    expect(go(won, { type: 'occupy', count: 2 })).toBeNull();
    expect(go(won, { type: 'endAttack' })).toBeNull();
    const inside = go(won, { type: 'occupy', count: 4 })!;
    expect([inside.lands.japan, inside.lands.china]).toEqual([{ seat: 0, troops: 2 }, { seat: 0, troops: 4 }]);
    // Ohne Auswahl rücken sie von selbst ein.
    const small = go(board({ japan: [0, 2], china: [1, 1] }), { type: 'attack', from: 'japan', to: 'china', all: false }, rolls(6, 1))!;
    expect(small).toMatchObject({ phase: 'attack', occupy: null });
    expect(small.lands.china).toEqual({ seat: 0, troops: 1 });
  });

  it('verschiebt einmal über eigene Gebiete und gibt nach Eroberung eine Karte', () => {
    const s = board({ japan: [0, 5], china: [0, 1], india: [0, 1], andes: [0, 1] }, {
      phase: 'move',
      conquered: true,
      battle: { from: 'japan', to: 'china', attack: [6], defend: [1], conquered: true },
    });
    expect(go(s, { type: 'move', from: 'japan', to: 'andes', count: 1 })).toBeNull();
    expect(go(s, { type: 'move', from: 'japan', to: 'india', count: 5 })).toBeNull();
    const next = go(s, { type: 'move', from: 'japan', to: 'india', count: 4 })!;
    expect(next.lands.india.troops).toBe(5);
    expect(next.seats[0]!.cards).toHaveLength(1);
    expect(next).toMatchObject({ phase: 'place', turn: 1, battle: null });
    expect(go({ ...s, conquered: false }, { type: 'endTurn' })!.seats[0]!.cards).toHaveLength(0);
  });

  it('findet Kartensätze und spart den Stern', () => {
    expect(findSet(['circle', 'circle', 'square'])).toBeNull();
    expect(findSet(['circle', 'circle', 'star'])).toEqual(['circle', 'circle', 'star']);
    expect(findSet(['circle', 'square', 'star', 'triangle'])).not.toContain('star');
    expect(findSet(['star', 'star', 'square'])).toHaveLength(3);
    const five = board({ japan: [0, 1] }, { phase: 'place', toPlace: 3 });
    five.seats[0]!.cards = ['circle', 'circle', 'circle', 'square', 'square'];
    expect(world.view(five, five.seats[0]!.id)).toMatchObject({ mustTrade: true, tradeFor: 4 });
    expect(go(five, { type: 'place', land: 'japan', count: 1 })).toBeNull();
    const traded = go(five, { type: 'trade' })!;
    expect(traded).toMatchObject({ toPlace: 7, trades: 1 });
    expect(traded.seats[0]!.cards).toEqual(['square', 'square']);
  });

  it('erkennt Aufträge, Ausscheiden und den letzten Überlebenden', () => {
    const s = board({ japan: [0, 9], china: [2, 1], indonesia: [0, 1], australia: [0, 1] });
    s.seats[2]!.cards = ['star'];
    const out = go(s, { type: 'attack', from: 'japan', to: 'china', all: true }, rolls(6, 6, 6, 1))!;
    expect(out.seats[2]).toMatchObject({ out: true, cards: [] });
    expect(out.seats[0]!.cards).toEqual(['star']);
    out.seats[0]!.mission = { type: 'lands', lands: 4, troops: 1 };
    const done = go(out, { type: 'occupy', count: 3 })!;
    expect(done.result).toMatchObject({ winner: out.seats[0]!.id, reason: 'mission', mission: { lands: 4 } });
    const last = board({ japan: [0, 9], china: [1, 1] });
    for (const id of LANDS) if (last.lands[id].seat === 1 && id !== 'china') last.lands[id] = { seat: null, troops: 1 };
    last.seats[2]!.out = true;
    expect(go(last, { type: 'attack', from: 'japan', to: 'china', all: true }, rolls(6, 6, 6, 1))!.result!.reason).toBe('last');
  });

  it('macht Gebiete neutral, wenn jemand geht', () => {
    const s = start('abcd');
    const gone = s.seats[0]!.id;
    const rest = ctxOf([...'abcd'].filter((id) => id !== gone).join(''));
    const next = world.sync(s, rest).state;
    expect(next.turn).toBe(1);
    expect(next.seats[0]!.out).toBe(true);
    expect(LANDS.filter((id) => next.lands[id].seat === null).length).toBeGreaterThan(6);
    expect(world.sync(next, ctxOf(next.seats[1]!.id)).state.result).toMatchObject({ winner: next.seats[1]!.id, reason: 'left' });
    const mid = board({ japan: [0, 6], china: [0, 0] }, { phase: 'occupy', occupy: { from: 'japan', to: 'china', min: 3, max: 5 } });
    const left = world.sync(mid, ctxOf(mid.seats[1]!.id + mid.seats[2]!.id)).state;
    expect(left.lands.china).toEqual({ seat: null, troops: 3 });
  });

  it('startet nach dem Ende neu, mit allen Spielern in der Lobby', () => {
    const s = start('abc');
    expect(go(s, { type: 'rematch' })).toBeNull();
    const done: WorldState = { ...s, step: 7, phase: 'done', result: { winner: 'a', reason: 'mission', mission: null } };
    const again = go(done, { type: 'rematch' }, ctxOf('abcd'), 'd')!;
    expect(again).toMatchObject({ step: 8, result: null, phase: 'place', missions: true });
    expect(again.seats).toHaveLength(4);
    expect(go(done, { type: 'rematch' }, ctxOf('ab'), 'a')).toBeNull();
    expect(go(done, { type: 'rematch' }, ctxOf('abc'), 'fremd')).toBeNull();
  });

  it('hält Aufträge und Karten geheim', () => {
    const s = start('abcd');
    s.seats[1]!.cards = ['star'];
    const view = world.view(s, s.seats[0]!.id);
    expect(view.mission).toEqual(s.seats[0]!.mission);
    expect(view.seats[1]).toEqual(expect.objectContaining({ cards: 1 }));
    expect(JSON.stringify(view)).not.toContain('star');
    expect(world.view(s, 'zuschauer')).toMatchObject({ mission: null, cards: [] });
    expect(Object.keys(view)).not.toEqual(expect.arrayContaining(['deck']));
  });

  it('spielt viele ganze Partien ohne ungültigen Zustand', () => {
    const turns: Record<string, number[]> = {};
    for (let g = 0; g < 80; g++) {
      const ids = 'abcdef'.slice(0, 3 + (g % 4));
      const random = rng(g + 1);
      const ctx = ctxOf(ids, random);
      const missions = g % 8 < 6;
      let s = start(ids, missions, ctx);
      let rounds = 0;
      for (let i = 0; !s.result; i++) {
        if (i > 60_000) throw new Error(`kein Ende (${ids}, ${missions})`);
        const me = s.turn;
        const mine = LANDS.filter((l) => s.lands[l].seat === me);
        const pick = <T>(list: T[]) => list[random(list.length)]!;
        const front = mine.filter((l) => neighbours(l).some((n) => s.lands[n].seat !== me));
        let move: WorldMove;
        if (s.phase === 'place') {
          move = findSet(s.seats[me]!.cards) ? { type: 'trade' } : { type: 'place', land: pick(front), count: s.toPlace };
        } else if (s.phase === 'occupy') move = { type: 'occupy', count: s.occupy!.max };
        else if (s.phase === 'move') move = { type: 'endTurn' };
        else {
          const from = front.filter((l) => s.lands[l].troops > 3).sort((a, b) => s.lands[b].troops - s.lands[a].troops)[0];
          const to = from && neighbours(from).filter((n) => s.lands[n].seat !== me).sort((a, b) => s.lands[a].troops - s.lands[b].troops)[0];
          move = from && to ? { type: 'attack', from, to, all: true } : { type: 'endAttack' };
        }
        if (move.type === 'endTurn') rounds++;
        s = world.move(s, s.seats[me]!.id, move, ctx)!.state;
        for (const l of LANDS) {
          const empty = s.phase === 'occupy' && s.occupy!.to === l;
          if (!empty && s.lands[l].troops < 1) throw new Error(`leer: ${l}`);
        }
        const cards = s.deck.length + s.used.length + s.seats.reduce((n, x) => n + x.cards.length, 0);
        if (cards !== 32) throw new Error(`Karten: ${cards}`);
      }
      (turns[`${ids.length}${missions ? ' Auftrag' : ' Welt'}`] ??= []).push(rounds);
    }
    for (const list of Object.values(turns)) expect(Math.max(...list)).toBeLessThan(2000);
  });
});
