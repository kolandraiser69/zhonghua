import { describe, expect, it } from 'vitest';
import { allColors, PABLO_DECK, PABLO_ROLES, pabloPoints, type PabloMove, type PabloRole } from '../pablo.ts';
import type { Ctx } from './module.ts';
import { pablo, type PabloState } from './pablo.ts';
import { rng, table } from './testing.ts';

const IDS = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
const ctx = (n: number, seed = 3): Ctx => table(Object.fromEntries(IDS.slice(0, n).map((id) => [id, 0])), rng(seed));
const start = (n: number, goal = 6) => pablo.start({ goal }, ctx(n))!.state;
const go = (s: PabloState, move: PabloMove, c: Ctx, id = s.turn!) => pablo.move(s, id, move, c)?.state ?? null;
/** Alle wählen, was zuerst im Stapel liegt. */
function drafted(s: PabloState, c: Ctx): PabloState {
  while (s.phase === 'draft') s = go(s, { type: 'pick', role: s.pool[0]! }, c)!;
  return s;
}
/** Eine Runde mit festen Rollen, direkt vor dem ersten Aufruf. */
function fixed(roles: PabloRole[], change: (s: PabloState) => void = () => undefined): [PabloState, Ctx] {
  const c = ctx(roles.length);
  const s = start(roles.length);
  while (s.steps.length > 1) s.steps.shift();
  const last = s.steps[0]!.id;
  s.seats.forEach((seat, i) => (seat.roles = seat.id === last ? [] : [roles[i]!]));
  s.turn = last;
  s.pool = [roles[s.seats.findIndex((x) => x.id === last)]!];
  s.down = [];
  change(s);
  return [go(s, { type: 'pick', role: s.pool[0]! }, c)!, c];
}
const pass = (s: PabloState, c: Ctx) => go(go(s, { type: 'coins' }, c)!, { type: 'end' }, c)!;

describe('Pablo Spezial', () => {
  it('hat 65 Häuser, davon 10 besondere', () => {
    expect(PABLO_DECK.length).toBe(65);
  });
  it.each([2, 3, 4, 5, 6, 7])('verteilt zu %i jede Rolle genau einmal', (n) => {
    const c = ctx(n);
    let s = start(n);
    expect(s.open).not.toContain('patron');
    expect(s.open.length).toBe({ 4: 2, 5: 1 }[n] ?? 0);
    expect(pablo.view(s, IDS.slice(0, n).find((id) => id !== s.turn)!).pool).toBeNull();
    s = drafted(s, c);
    expect(s.seats.every((x) => x.roles.length === (n < 4 ? 2 : 1))).toBe(true);
    expect([...s.open, ...s.down, ...s.seats.flatMap((x) => x.roles)].sort()).toEqual([...PABLO_ROLES].sort());
  });
  it('lässt den Ausgesetzten aus, ohne es zu sagen, und gibt dem Patron trotzdem den Hut', () => {
    let [s, c] = fixed(['shadow', 'patron', 'trader', 'builder']);
    expect(s.turn).toBe('a');
    expect(go(s, { type: 'name', role: 'shadow' }, c)).toBeNull();
    s = go(s, { type: 'name', role: 'patron' }, c)!;
    expect(go(s, { type: 'end' }, c)).toBeNull();
    s = pass(s, c);
    expect(s.turn).toBe('c');
    expect(pablo.view(s, 'd').called.slice(1)).toEqual([{ role: 'thief', id: null }, { role: 'juggler', id: null }, { role: 'patron', id: null }, { role: 'keeper', id: null }, { role: 'trader', id: 'c' }]);
    s.hat = 'a';
    s = pass(pass(s, c), c);
    expect(s.phase).toBe('draft');
    expect(s.hat).toBe('b');
  });
  it('beklaut die genannte Rolle erst, wenn sie aufgerufen wird', () => {
    let [s, c] = fixed(['thief', 'trader', 'builder', 'keeper'], (x) => x.seats.forEach((seat) => (seat.coins = 5)));
    s = go(s, { type: 'name', role: 'trader' }, c)!;
    expect(s.seats[1]!.coins).toBe(5);
    s = pass(s, c);
    expect(s.turn).toBe('d');
    s = pass(s, c);
    expect(s.turn).toBe('b');
    expect(s.seats.map((x) => x.coins)).toEqual([12, 0, 5, 7]);
    // Die Händlerin bekommt eine Münze mehr.
    expect(go(s, { type: 'coins' }, c)!.seats[1]!.coins).toBe(3);
  });
  it('baut nur Bezahltes, nichts doppelt, der Baumeister bis zu drei', () => {
    let [s, c] = fixed(['builder', 'trader', 'shadow', 'thief'], (x) => Object.assign(x.seats[0]!, { hand: ['well', 'well', 'tea', 'bath', 'fire', 'gate'], coins: 9 }));
    s = pass(pass(pass(s, c), c), c);
    expect(s.role).toBe('builder');
    expect(go(s, { type: 'build', house: 'well' }, c)).toBeNull();
    s = go(s, { type: 'coins' }, c)!;
    expect(s.seats[0]!.hand.length).toBe(8);
    s = go(s, { type: 'build', house: 'well' }, c)!;
    expect(go(s, { type: 'build', house: 'well' }, c)).toBeNull();
    s = go(go(s, { type: 'build', house: 'tea' }, c)!, { type: 'build', house: 'bath' }, c)!;
    expect(go(s, { type: 'build', house: 'fire' }, c)).toBeNull();
    expect(s.seats[0]!.coins).toBe(5);
  });
  it('reißt nichts Geschütztes ab', () => {
    const [s0, c] = fixed(['wrecker', 'keeper', 'trader', 'builder'], (x) => {
      x.seats[0]!.coins = 9;
      x.seats[1]!.row = ['well'];
      x.seats[2]!.row = ['stone', 'palace'];
      x.seats[3]!.row = ['well', 'tea', 'bath', 'library', 'kiosk', 'market'];
    });
    const s = pass(pass(pass(s0, c), c), c);
    expect(s.role).toBe('wrecker');
    expect(go(s, { type: 'raze', id: 'b', house: 'well' }, c)).toBeNull();
    expect(go(s, { type: 'raze', id: 'c', house: 'stone' }, c)).toBeNull();
    expect(go(s, { type: 'raze', id: 'd', house: 'well' }, c)).toBeNull();
    const t = go(s, { type: 'raze', id: 'c', house: 'palace' }, c)!;
    expect(t.seats[0]!.coins).toBe(5);
    expect(t.seats[2]!.row).toEqual(['stone']);
    expect(go(t, { type: 'raze', id: 'c', house: 'stone' }, c)).toBeNull();
    expect(go({ ...s, silenced: 'keeper' }, { type: 'raze', id: 'b', house: 'well' }, c)).not.toBeNull();
  });
  it('lässt eine von zwei gezogenen Karten wählen und zeigt sie nur der Person selbst', () => {
    let [s, c] = fixed(['trader', 'builder', 'keeper', 'patron']);
    s = go(s, { type: 'cards' }, c)!;
    expect(pablo.view(s, s.turn!).drawn).toHaveLength(2);
    expect(pablo.view(s, IDS.find((id) => id !== s.turn)!).drawn).toBeNull();
    expect(go(s, { type: 'coins' }, c)).toBeNull();
    s = go(s, { type: 'keep', house: s.drawn![0]! }, c)!;
    expect(s.seats.find((x) => x.id === s.turn)!.hand).toHaveLength(5);
    expect(s.pile).toHaveLength(1);
  });
  it('spielt die Runde zu Ende, sobald jemand fertig ist, und zählt dann', () => {
    let [s, c] = fixed(['trader', 'builder', 'keeper', 'patron'], (x) => Object.assign(x.seats[3]!, { row: ['well', 'kiosk', 'guard', 'cafe', 'gate'], hand: ['tea'], coins: 5 }));
    s = go(go(s, { type: 'coins' }, c)!, { type: 'build', house: 'tea' }, c)!;
    expect(s.first).toBe('d');
    s = go(s, { type: 'end' }, c)!;
    expect(s.phase).toBe('play');
    while (s.phase === 'play') s = pass(s, c);
    expect(s.phase).toBe('done');
    expect(s.winners).toEqual(['d']);
    expect(pablo.view(s, 'a').seats[3]!.points).toEqual({ houses: 1 + 1 + 1 + 3 + 6 + 2, colors: 3, full: 4, extra: 2, total: 23 });
  });
  it('zählt den Stammtisch als fehlende Farbe', () => {
    expect(allColors(['well', 'kiosk', 'guard', 'cafe', 'regulars'])).toBe(true);
    expect(allColors(['well', 'kiosk', 'guard', 'regulars', 'gate'])).toBe(true);
    expect(allColors(['well', 'kiosk', 'regulars', 'gate'])).toBe(false);
    expect(pabloPoints(['vault', 'museum'], 7, 3, 8, false).extra).toBe(6);
  });
  it('geht weiter, wenn jemand geht, und endet allein ohne Wertung', () => {
    const s = drafted(start(4), ctx(4));
    const gone = s.turn!;
    const rest = (out: string[]): Ctx => ({ ...ctx(4), seats: ctx(4).seats.filter((x) => !out.includes(x.id)) });
    const t = pablo.sync(s, rest([gone])).state;
    expect(t.seats).toHaveLength(3);
    expect(t.turn).not.toBe(gone);
    expect(t.phase).not.toBe('done');
    const d = pablo.sync(start(4), rest(['a'])).state;
    expect(d.phase === 'draft' && d.steps).toHaveLength(6);
    expect(pablo.sync(t, rest(IDS.slice(1))).state).toMatchObject({ phase: 'done', result: 'left', winners: [] });
  });
});
