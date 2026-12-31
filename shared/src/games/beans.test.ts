import { describe, expect, it } from 'vitest';
import { BEANS, coinsFor, mayHarvest } from '../beans.ts';
import type { BeansMove } from '../views.ts';
import { beans, type BeansState } from './beans.ts';
import type { Ctx } from './module.ts';
import { rng, table } from './testing.ts';

const people = (ids: string, seed = 3): Ctx => table(Object.fromEntries([...ids].map((id) => [id, 0])), rng(seed), 0);
const start = (ids = 'abc') => {
  const s = beans.start({ length: 1 }, people(ids))!.state;
  return { ...s, turn: 0 };
};
const go = (s: BeansState, id: string, move: BeansMove, ids = 'abc') => beans.move(s, id, move, people(ids))?.state ?? null;
const card = (id: number, kind: number) => ({ id, kind });

describe('Bohnenhandel', () => {
  it('zahlt nach Zahl der Bohnen und schützt einzelne', () => {
    expect([1, 2, 3, 5].map((n) => coinsFor(6, n))).toEqual([0, 1, 2, 4]);
    for (const { steps } of BEANS) expect([...steps].sort((x, y) => x - y)).toEqual([...steps]);
    expect(mayHarvest([{ count: 1 }, { count: 2 }], 0)).toBe(false);
    expect(mayHarvest([{ count: 1 }, null], 0)).toBe(true);
  });
  it('pflanzt nur die vorderste Karte, höchstens zwei, und nie auf fremde Sorten', () => {
    let s: BeansState = { ...start(), seats: start().seats.map((x) => (x.id === 'a' ? { ...x, hand: [card(900, 1), card(901, 2), card(902, 2)] } : x)) };
    expect(go(s, 'a', { type: 'flip' })).toBeNull();
    expect(go(s, 'a', { type: 'plant', card: 901, field: 0 })).toBeNull();
    s = go(s, 'a', { type: 'plant', card: 900, field: 0 })!;
    expect(go(s, 'a', { type: 'plant', card: 901, field: 0 })).toBeNull();
    s = go(s, 'a', { type: 'plant', card: 901, field: 1 })!;
    expect(go(s, 'a', { type: 'plant', card: 902, field: 1 })).toBeNull();
    expect(go(s, 'b', { type: 'flip' })).toBeNull();
    expect(go(s, 'a', { type: 'flip' })!.open).toHaveLength(2);
  });
  const trade = (): BeansState => {
    const s = start();
    return {
      ...s, phase: 'trade', open: [card(800, 3), card(801, 4)],
      seats: s.seats.map((x, i) => ({ ...x, hand: [[card(900, 1)], [card(910, 5), card(911, 6), card(912, 5)], [card(920, 7)]][i]! })),
    };
  };
  it('tauscht nur mit der aktiven Person, getauschte Karten müssen aufs Feld', () => {
    let s = go(trade(), 'a', { type: 'offer', give: [800], want: [5] })!;
    expect(beans.view(s, 'b').offers[0]).toMatchObject({ give: [3], want: [5], possible: true });
    expect(beans.view(s, 'c').offers[0]).toMatchObject({ forYou: true, possible: false });
    expect(go(s, 'c', { type: 'accept', offer: 1 })).toBeNull();
    s = go(s, 'c', { type: 'offer', give: [920], want: [4] })!;
    expect(go(s, 'b', { type: 'accept', offer: 2 })).toBeNull();
    s = go(s, 'b', { type: 'accept', offer: 1 })!;
    expect(s.seats[1]).toMatchObject({ hand: [card(911, 6), card(912, 5)], pending: [card(800, 3)] });
    expect(s.seats[0]!.pending).toEqual([card(910, 5)]);
    s = go(s, 'a', { type: 'accept', offer: 2 })!;
    expect(s.open).toEqual([]);
    s = go(s, 'a', { type: 'finish' })!;
    expect(s.phase).toBe('lay');
    s = go(s, 'a', { type: 'plant', card: 910, field: 0 })!;
    s = go(s, 'a', { type: 'plant', card: 920, field: 1 })!;
    s = go(s, 'b', { type: 'plant', card: 800, field: 0 })!;
    s = go(s, 'c', { type: 'plant', card: 801, field: 1 })!;
    expect(s).toMatchObject({ phase: 'plant', turn: 1 });
    expect(s.seats[0]!.hand).toHaveLength(4);
  });
  it('verdeckt fremde Hände und wirft Angebote ohne Karten weg', () => {
    let s = trade();
    expect(JSON.stringify(beans.view(s, 'a'))).not.toContain('910');
    s = go(s, 'c', { type: 'offer', give: [920], want: [] })!;
    s = go(s, 'a', { type: 'offer', give: [], want: [7] })!;
    s = go(s, 'c', { type: 'accept', offer: 2 })!;
    expect(s.offers).toEqual([]);
    expect(go(trade(), 'a', { type: 'offer', give: [910], want: [] })).toBeNull();
  });
  it('verkauft das dritte Feld einmal', () => {
    const s = start();
    s.seats[1]!.coins = 7;
    const t = go(s, 'b', { type: 'buy' })!;
    expect(t.seats[1]).toMatchObject({ coins: 4, fields: [null, null, null] });
    expect(go(t, 'b', { type: 'buy' })).toBeNull();
    expect(go(s, 'a', { type: 'buy' })).toBeNull();
  });
  it.each(['ab', 'abc', 'abcdef', 'abcdefgh'])('spielt mit %s bis zum Ende, keine Karte geht verloren', (ids) => {
    const random = rng(ids.length);
    const ctx = { ...people(ids), random };
    let s = beans.start({ length: 2 }, ctx)!.state;
    const total = (x: BeansState) =>
      x.deck.length + x.discard.length + x.open.length + x.seats.reduce((n, p) => n + p.coins + p.hand.length + p.pending.length + p.fields.reduce((m, f) => m + (f?.count ?? 0), 0), 0);
    const all = total(s);
    let steps = 0;
    while (s.phase !== 'done' && steps++ < 20_000) {
      const seat = s.seats.find((x) => x.pending.length > 0 && s.phase === 'lay') ?? s.seats[s.turn]!;
      const place = (kind: number, id: number): BeansMove => {
        let field = seat.fields.findIndex((f) => f?.kind === kind);
        if (field < 0) field = seat.fields.indexOf(null);
        return field >= 0 ? { type: 'plant', card: id, field } : { type: 'harvest', field: seat.fields.findIndex((_, i) => mayHarvest(seat.fields, i)) };
      };
      const next: BeansMove =
        seat.pending[0] ? place(seat.pending[0].kind, seat.pending[0].id)
        : s.phase === 'trade' ? { type: 'finish' }
        : s.planted === 0 && seat.hand[0] ? place(seat.hand[0].kind, seat.hand[0].id)
        : { type: 'flip' };
      const step = beans.move(s, seat.id, next, ctx);
      expect(step, JSON.stringify(next)).not.toBeNull();
      s = step!.state;
      if (s.phase !== 'done') expect(total(s)).toBe(all);
      expect(new Set([...s.deck, ...s.discard, ...s.seats.flatMap((x) => [...x.hand, ...x.pending])].map((c) => c.id)).size).toBe(
        s.deck.length + s.discard.length + s.seats.reduce((n, x) => n + x.hand.length + x.pending.length, 0),
      );
    }
    expect(s.phase).toBe('done');
    expect(beans.view(s, 'a').winners.length).toBeGreaterThan(0);
  });
  it('läuft weiter, wenn die aktive Person geht', () => {
    const s = beans.sync(trade(), people('bc')).state;
    expect(s).toMatchObject({ phase: 'plant', open: [], turn: 0 });
    expect(beans.sync(trade(), people('b')).state.phase).toBe('done');
  });
});
