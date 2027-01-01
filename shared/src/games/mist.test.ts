import { describe, expect, it } from 'vitest';
import { MIST_FOES, MIST_PLACE_IDS, MIST_ROLES, MIST_TALE_IDS, MIST_SIZE, mistDanger, mistTile, mistZone, statsFit, type MistFoeId, type MistRoleId } from '../mist.ts';
import type { MistMove } from '../views.ts';
import { MIST_TALES } from './misttales.ts';
import { mist, type Hero, type MistState } from './mist.ts';
import type { Ctx } from './module.ts';
import { rng } from './testing.ts';

const dice = (...values: number[]) => (max: number) => (values.length ? values.shift()! - 1 : 0) % max;
const ctx = (random: Ctx['random'] = rng(3), ids = ['gm', 'a', 'b']): Ctx => ({
  now: 0,
  random,
  seats: ids.map((id, i) => ({ id, role: 'player', connected: true, chips: 0, host: i === 0 })),
});
const go = (s: MistState, id: string, move: MistMove, random?: Ctx['random']) => mist.move(s, id, move, ctx(random))?.state ?? null;
const must = (s: MistState | null) => {
  expect(s).not.toBeNull();
  return s!;
};
const hero = (s: MistState, id: string, role: MistRoleId) => must(go(s, id, { type: 'hero', name: id, role, stats: MIST_ROLES[role].start }));
const party = (a: MistRoleId = 'shield', b: MistRoleId = 'light') => hero(hero(mist.start({ lead: 'gm', tale: null }, ctx())!.state, 'a', a), 'b', b);
/** Kampf auf freiem Feld, `a` ist am Zug. */
function battle(a: MistRoleId, b: MistRoleId, foe: MistFoeId = 'root', at = 63) {
  const s = must(go(party(a, b), 'gm', { type: 'place', place: 'ruin' }));
  s.units[0]!.at = 57;
  s.units[1]!.at = 58;
  const f = must(go(s, 'gm', { type: 'foe', foe, at }, dice(4)));
  const fight = must(go(f, 'gm', { type: 'fight' }));
  const enemy = fight.units[2]!.id;
  return { s: { ...fight, order: ['a', 'b', enemy], turn: 'a', steps: 3, acted: false }, enemy };
}

describe('Nebelpfad', () => {
  it('hat Karten ohne abgeschnittene Felder, egal wie viel schon offen ist', () => {
    for (const place of MIST_PLACE_IDS)
      for (let open = 1; open <= 4; open++) {
        const ok = (n: number) => mistTile(place, n) === '.' && mistZone(place, n) <= open;
        const all = Array.from({ length: 64 }, (_, i) => i).filter(ok);
        const found = new Set([all[0]!]);
        for (const at of found)
          for (let dy = -1; dy <= 1; dy++)
            for (let dx = -1; dx <= 1; dx++) {
              const [x, y] = [(at % MIST_SIZE) + dx, Math.floor(at / MIST_SIZE) + dy];
              if (x < 0 || y < 0 || x >= MIST_SIZE || y >= MIST_SIZE || !ok(y * MIST_SIZE + x)) continue;
              if (dx && dy && [y * MIST_SIZE + x - dx, (y - dy) * MIST_SIZE + x].some((n) => mistTile(place, n) === '#')) continue;
              found.add(y * MIST_SIZE + x);
            }
        expect([place, open, found.size]).toEqual([place, open, all.length]);
        expect(all.length).toBeGreaterThanOrEqual(open === 1 ? 6 : 10);
      }
  });

  it('baut Helden nur mit gültigen Punkten und nur einmal', () => {
    for (const role of Object.values(MIST_ROLES)) expect(statsFit(role.start)).toBe(true);
    expect(mist.parseMove({ type: 'hero', name: 'X', role: 'shield', stats: { might: 3, nimble: 3, wit: 0, heart: 0 } })).toBeNull();
    expect(mist.parseMove({ type: 'hero', name: '  ', role: 'shield', stats: MIST_ROLES.shield.start })).toBeNull();
    const s = party();
    expect(go(s, 'a', { type: 'hero', name: 'x', role: 'sneak', stats: MIST_ROLES.sneak.start })).toBeNull();
    expect(go(s, 'gm', { type: 'hero', name: 'x', role: 'sneak', stats: MIST_ROLES.sneak.start })).toBeNull();
  });

  it('zeigt Verdecktes nur der Leitung', () => {
    const hidden = Array.from({ length: 64 }, (_, i) => i).find((i) => mistTile('wood', i) === '.' && mistZone('wood', i) === 3)!;
    let s = must(go(party(), 'gm', { type: 'foe', foe: 'giant', at: hidden }));
    expect(mist.view(s, 'gm').units).toHaveLength(3);
    const view = mist.view(s, 'a');
    expect(view.units).toHaveLength(2);
    expect(view.tiles[hidden]).toBeNull();
    expect(JSON.stringify(view)).not.toContain('giant');
    // Im Nebel gibt es weder Wege noch Kämpfe.
    expect(view.reach.every((at) => mistZone('wood', at) === 1)).toBe(true);
    expect(go(s, 'gm', { type: 'fight' })).toBeNull();
    s = must(go(s, 'gm', { type: 'open', zone: 3 }));
    expect(mist.view(s, 'a').units).toHaveLength(3);
  });

  it('lässt nur die Leitung leiten', () => {
    const s = party();
    for (const move of [{ type: 'open', zone: 2 }, { type: 'rest' }, { type: 'foe', foe: 'rat', at: 57 }, { type: 'check', stat: 'wit', need: 8, who: null }, { type: 'life', id: 'a', by: -1 }] as MistMove[])
      expect(go(s, 'a', move)).toBeNull();
  });

  it('würfelt Proben: Wert zählt dazu, zwei Einsen scheitern, zwei Sechsen gelingen', () => {
    const asked = must(go(party(), 'gm', { type: 'check', stat: 'might', need: 12, who: null }));
    const roll = (a: number, b: number) => must(go(asked, 'a', { type: 'roll' }, dice(a, b))).check!.rolls[0]!;
    expect(roll(4, 5)).toMatchObject({ dice: [4, 5], plus: 3, good: true });
    expect(roll(4, 4).good).toBe(false);
    const easy = must(go({ ...asked, check: { ...asked.check!, need: 4 } }, 'a', { type: 'roll' }, dice(1, 1)));
    expect(easy.check!.rolls[0]!.good).toBe(false);
    expect(must(go(asked, 'b', { type: 'roll' }, dice(6, 6))).check!.rolls[1]!.good).toBe(true);
    expect(go(easy, 'a', { type: 'roll' })).toBeNull();
    expect(go(asked, 'a', { type: 'walk', at: 58 })).toBeNull();
  });

  it('trifft ab der Deckung, zwei Sechsen verdoppeln den Schaden', () => {
    const { s, enemy } = battle('shield', 'light', 'root', 50);
    const hit = (a: number, b: number) => go(s, 'a', { type: 'attack', id: enemy }, dice(a, b));
    expect(mist.view(s, 'a').targets).toEqual([enemy]);
    expect(must(hit(2, 3)).units[2]!.life).toBe(8);
    expect(must(hit(2, 2)).units[2]!.life).toBe(12);
    expect(must(hit(6, 6)).units[2]!.life).toBe(4);
    expect(go(must(hit(2, 2)), 'a', { type: 'attack', id: enemy })).toBeNull();
    expect(go(s, 'b', { type: 'attack', id: enemy })).toBeNull();
  });

  it('kennt alle sechs Fähigkeiten', () => {
    const wall = battle('shield', 'light', 'root', 50);
    const guarded = must(go(wall.s, 'a', { type: 'skill', id: 'a' }));
    expect(mist.view(guarded, 'b').units.map((u) => u.guard)).toEqual([11, 10, 8]);
    // Hält bis zum nächsten eigenen Zug.
    let round = guarded;
    for (const id of ['a', 'b']) round = must(go(round, id, { type: 'end' }));
    expect(round.units[0]!.ward).toBe('a');
    expect(must(go(round, 'gm', { type: 'end' })).units[0]!.ward).toBeNull();

    const bow = battle('tracker', 'light', 'root', 62);
    expect(must(go(bow.s, 'a', { type: 'skill', id: bow.enemy }, dice(4, 4, 4, 4))).last!.strikes).toHaveLength(2);
    const knife = battle('sneak', 'light', 'root', 50);
    expect(must(go(knife.s, 'a', { type: 'skill', id: knife.enemy }, dice(4, 4))).units[2]!.life).toBe(4);
    const mistRole = battle('weaver', 'light', 'root', 61);
    mistRole.s.units.push({ ...mistRole.s.units[2]!, id: 'f2', at: 62 });
    expect(must(go(mistRole.s, 'a', { type: 'skill', id: mistRole.enemy }, dice(4, 4, 4, 4))).units.slice(2).map((u) => u.life)).toEqual([9, 9]);

    const glow = battle('ember', 'light', 'root', 50);
    let burning = must(go(glow.s, 'a', { type: 'skill', id: glow.enemy }, dice(4, 4)));
    for (const id of ['a', 'b']) burning = must(go(burning, id, { type: 'end' }));
    expect(burning.units[2]!.life).toBe(6);

    const lamp = battle('light', 'shield');
    lamp.s.units[1]!.life = 0;
    const healed = must(go(lamp.s, 'a', { type: 'skill', id: 'b' }));
    expect(healed.units[1]!.life).toBe(5);
    expect((healed.units[0] as Hero).uses).toBe(1);
  });

  it('beendet Kämpfe und richtet Gefallene wieder auf', () => {
    const { s, enemy } = battle('shield', 'light', 'rat', 50);
    s.units[1]!.life = 0;
    const won = must(go(s, 'a', { type: 'attack', id: enemy }, dice(4, 4)));
    expect(won).toMatchObject({ phase: 'free', over: 'won', turn: null });
    expect(won.units.map((u) => u.life)).toEqual([16, 1]);

    const lost = battle('shield', 'light', 'giant', 50);
    lost.s.units[0]!.life = 1;
    lost.s.units[1]!.life = 0;
    const end = must(go({ ...lost.s, turn: lost.enemy }, 'gm', { type: 'attack', id: 'a' }, dice(5, 5)));
    expect(end.over).toBe('lost');
    expect(end.units).toHaveLength(3);
  });

  it('hilft Gefallenen auf und überspringt sie sonst', () => {
    const { s } = battle('shield', 'light');
    s.units[1]!.life = 0;
    expect(must(go(s, 'a', { type: 'help', id: 'b' })).units[1]!.life).toBe(3);
    expect(must(go(s, 'a', { type: 'end' })).turn).not.toBe('b');
  });

  it('läuft weiter, wenn jemand geht oder dazukommt', () => {
    const { s } = battle('shield', 'light');
    const gone = mist.sync(s, ctx(undefined, ['gm', 'b'])).state;
    expect(gone).toMatchObject({ phase: 'fight', turn: 'b', seats: ['b'] });
    const leader = mist.sync(s, ctx(undefined, ['b', 'a'])).state;
    expect(leader).toMatchObject({ lead: 'b', seats: ['a'] });
    expect(leader.units.some((u) => u.id === 'b')).toBe(false);
    const joined = mist.sync(s, ctx(undefined, ['gm', 'a', 'b', 'c'])).state;
    expect(joined.seats).toEqual(['a', 'b', 'c']);
    const late = mist.move(joined, 'c', { type: 'hero', name: 'c', role: 'sneak', stats: MIST_ROLES.sneak.start }, ctx(undefined, ['gm', 'a', 'b', 'c']))!.state;
    expect(late.order.at(-1)).toBe('c');
  });

  it('schätzt die Gefahr ein', () => {
    const h = { life: 16, guard: 9, attack: 3, damage: 4 };
    expect(mistDanger([h, h, h], [{ life: 4, guard: 7, attack: 1, damage: 2 }])).toBe('easy');
    expect(mistDanger([h], [{ life: 26, guard: 9, attack: 3, damage: 6 }])).toBe('deadly');
    expect(mistDanger([h], [])).toBeNull();
  });

  it('hat Abenteuer, deren Gegner auf freien, verdeckten Feldern stehen', () => {
    for (const tale of MIST_TALE_IDS) {
      expect(MIST_TALES[tale]).toHaveLength(5);
      for (const scene of MIST_TALES[tale]) {
        const spots = scene.foes.map(([, x, y]) => y * MIST_SIZE + x);
        expect([scene.title, new Set(spots).size]).toEqual([scene.title, spots.length]);
        for (const at of spots) expect([scene.title, at, mistTile(scene.place, at), mistZone(scene.place, at) > 1]).toEqual([scene.title, at, '.', true]);
        expect(`${scene.read}${scene.notes.join('')}`).not.toMatch(/[—–]/);
        for (const check of scene.checks) expect(mist.parseMove({ type: 'check', stat: check.stat, need: check.need, who: null })).not.toBeNull();
      }
    }
  });

  it('macht kein Abenteuer zu gefährlich, und jedes Finale fordert', () => {
    const roles = Object.values(MIST_ROLES);
    const names = ['easy', 'fair', 'hard', 'deadly'];
    for (const tale of MIST_TALE_IDS)
      for (const [i, scene] of MIST_TALES[tale].entries())
        for (let n = 1; n <= 5; n++) {
          const ratings = roles.map((_, k) => {
            const heroes = Array.from({ length: n }, (_, j) => roles[(j + k) % 6]!).map((r) => ({ life: r.life + r.start.heart, guard: r.guard, damage: r.damage, attack: 3 }));
            const foes = scene.foes.filter((f) => f[3] <= n).map(([id]) => ({ ...MIST_FOES[id], life: n === 1 && id === 'giant' ? 7 : MIST_FOES[id].life }));
            return names.indexOf(mistDanger(heroes, foes)!);
          });
          expect([tale, i, n, Math.max(...ratings) < 3]).toEqual([tale, i, n, true]);
          if (i === 0) expect([tale, n, Math.max(...ratings)]).toEqual([tale, n, 0]);
          if (i === 4) expect([tale, n, ratings.filter((r) => r > 0).length >= 3]).toEqual([tale, n, true]);
        }
  });

  it('schickt Abenteuer nur an die Leitung', () => {
    const s = mist.start({ lead: 'gm', tale: 'ferry' }, ctx())!.state;
    const scene = MIST_TALES.ferry[0]!;
    expect(mist.view(s, 'gm').scene).toMatchObject({ tale: 'ferry', at: 0, of: 5, title: scene.title });
    for (const id of ['a', 'zuschauer']) {
      const view = mist.view(s, id);
      expect(view.scene).toBeNull();
      expect(view.units).toHaveLength(0);
      for (const secret of [scene.title, scene.read, ...scene.notes]) expect(JSON.stringify(view)).not.toContain(secret);
    }
    // Gibt jemand die Leitung ab, sieht nur die neue Person die Notizen.
    const handed = mist.sync(s, { ...ctx(), seats: ctx(undefined, ['b', 'a']).seats }).state;
    expect(mist.view(handed, 'b').scene).not.toBeNull();
    expect(mist.view(handed, 'a').scene).toBeNull();
  });

  it('wechselt Szenen nur durch die Leitung und behält die Helden', () => {
    const s = must(go(party(), 'gm', { type: 'tale', tale: 'bell' }));
    s.units.find((u) => u.id === 'a')!.life = 5;
    expect(go(s, 'a', { type: 'scene', scene: 1 })).toBeNull();
    expect(go(s, 'gm', { type: 'scene', scene: 5 })).toBeNull();
    const next = must(go(s, 'gm', { type: 'scene', scene: 1 }));
    expect(next).toMatchObject({ place: 'wood', open: [1], tale: { id: 'bell', at: 1 } });
    expect(next.units.find((u) => u.id === 'a')!.life).toBe(5);
    expect(next.units.filter((u) => u.kind === 'foe')).toHaveLength(3);
    const free = must(go(next, 'gm', { type: 'tale', tale: null }));
    expect(mist.view(free, 'gm').scene).toBeNull();
    expect(go(free, 'gm', { type: 'scene', scene: 0 })).toBeNull();
    const { s: fight } = battle('shield', 'light');
    expect(go({ ...fight, tale: { id: 'bell', at: 0 } }, 'gm', { type: 'scene', scene: 1 })).toBeNull();
  });

  const saved = (over: Record<string, unknown> = {}) => ({
    v: 1, place: 'wood', open: [1, 2], tale: { id: 'bell', at: 1 },
    heroes: [{ name: 'Mia', role: 'shield', stats: MIST_ROLES.shield.start, life: 4, at: 56 }, { name: 'Bo', role: 'light', stats: MIST_ROLES.light.start, life: 2, at: 57 }],
    foes: [{ foe: 'wolf', at: 35, life: 3 }, { foe: 'wisp', at: 14, life: 1 }],
    ...over,
  });
  const load = (s: MistState) => must(go(s, 'gm', mist.parseMove({ type: 'load', save: saved() })!));

  it('lädt einen Spielstand, und jede Person übernimmt ihren Helden', () => {
    const s = load(party());
    expect(s).toMatchObject({ place: 'wood', open: [1, 2], tale: { id: 'bell', at: 1 } });
    expect(s.units.map((u) => [u.kind, u.at, u.life])).toEqual([['foe', 35, 3], ['foe', 14, 1]]);
    // Der verdeckte Gegner bleibt auch nach dem Laden geheim.
    expect(mist.view(s, 'a').units).toHaveLength(1);
    expect(mist.view(s, 'a').scene).toBeNull();
    const [mia, bo] = mist.view(s, 'a').waiting;
    const one = must(go(s, 'a', { type: 'take', id: mia!.id }));
    expect(one.units.at(-1)).toMatchObject({ id: 'a', name: 'Mia', life: 4, at: 56, max: mia!.max });
    expect(go(one, 'b', { type: 'take', id: mia!.id })).toBeNull();
    expect(go(one, 'a', { type: 'take', id: bo!.id })).toBeNull();
    expect(go(one, 'gm', { type: 'take', id: bo!.id })).toBeNull();
    const both = must(go(one, 'b', { type: 'take', id: bo!.id }));
    expect(both.waiting).toHaveLength(0);
    expect(mist.view(both, 'gm').seats.every((p) => p.ready)).toBe(true);
  });

  it('lädt nur für die Leitung und nie im Kampf', () => {
    const move = mist.parseMove({ type: 'load', save: saved() })!;
    expect(go(party(), 'a', move)).toBeNull();
    expect(go(battle('shield', 'light').s, 'gm', move)).toBeNull();
  });

  it('weist unmögliche Spielstände ab', () => {
    const hero = saved().heroes[0]!;
    const bad: Record<string, unknown>[] = [
      { v: 2 }, { place: 'mond' }, { open: [2] }, { open: [1, 1] }, { open: [1, 9] }, { tale: { id: 'bell', at: 5 } }, { tale: { id: 'toString', at: 0 } }, { heroes: [] },
      { heroes: Array(9).fill(hero) }, { heroes: [{ ...hero, life: 99 }] }, { heroes: [{ ...hero, life: 0 }] }, { heroes: [{ ...hero, role: 'x' }] },
      { heroes: [{ ...hero, stats: { might: 3, nimble: 3, wit: 3, heart: 3 } }] }, { heroes: [{ ...hero, name: ' ' }] }, { heroes: [{ ...hero, at: 64 }] },
      { foes: [{ foe: 'wolf', at: 0, life: 1 }] }, { foes: [{ foe: 'wolf', at: 35, life: 99 }] }, { foes: Array(2).fill({ foe: 'wolf', at: 35, life: 1 }) }, { foes: Array(11).fill({ foe: 'rat', at: 35, life: 1 }) },
    ];
    expect(mist.parseMove({ type: 'load', save: saved() })).not.toBeNull();
    for (const over of bad) expect([over, mist.parseMove({ type: 'load', save: saved(over) })]).toEqual([over, null]);
    for (const save of [null, [], 'x', {}]) expect(mist.parseMove({ type: 'load', save })).toBeNull();
  });

  it('hebt den Helden auf, wenn jemand geht', () => {
    const s = party();
    s.units.find((u) => u.id === 'a')!.life = 3;
    const gone = mist.sync(s, ctx(undefined, ['gm', 'b'])).state;
    expect(gone.waiting).toMatchObject([{ name: 'a', role: 'shield', life: 3 }]);
    const back = mist.sync(gone, ctx(undefined, ['gm', 'b', 'neu'])).state;
    expect(must(go(back, 'neu', { type: 'take', id: back.waiting[0]!.id })).units.at(-1)).toMatchObject({ id: 'neu', name: 'a', life: 3 });
  });
});
