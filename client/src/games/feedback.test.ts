import type { FivesView, GemsMine, LastCardEvent, LastCardView, PokerView, ShipsView, SoloView, TableView } from 'shared';
import { expect, it } from 'vitest';
import { feedback } from './feedback.ts';

const poker = (turn: string | null, seats: [string, number, number, boolean?][], more: Partial<PokerView> = {}): TableView => ({
  game: 'poker',
  key: '',
  view: {
    phase: 'play',
    hand: 1,
    turn,
    seats: seats.map(([id, stack, bet, folded = false]) => ({ id, stack, bet, folded, cards: [], rank: null, won: 0 })),
    ...more,
  } as PokerView,
});

it('erkennt Poker-Aktionen an den Chips', () => {
  const old = poker('a', [['a', 990, 10], ['b', 980, 20]]);
  const said = (next: TableView) => feedback(old, next, 'x').says[0];
  expect(said(poker('b', [['a', 990, 10, true], ['b', 980, 20]]))).toMatchObject({ id: 'a', key: 'fold' });
  expect(said(poker('b', [['a', 980, 0], ['b', 980, 0]]))).toMatchObject({ id: 'a', key: 'call' });
  expect(said(poker('b', [['a', 940, 60], ['b', 980, 20]]))).toMatchObject({ key: 'raiseTo', values: { n: 60 } });
  expect(said(poker('b', [['a', 0, 1000], ['b', 980, 20]]))).toMatchObject({ key: 'allIn' });
  expect(said(poker('b', [['a', 990, 10], ['b', 980, 20]]))).toMatchObject({ key: 'check' });
});

it('zeigt bei Letzte Karte Rufe, Strafen und den eigenen Zug', () => {
  const table = (step: number, turn: string, events: LastCardEvent[]): TableView => ({
    game: 'lastcard',
    key: '',
    view: { phase: 'play', round: 1, step, turn, events, seats: [{ id: 'a', count: 1, points: 0 }] } as unknown as LastCardView,
  });
  const caught = feedback(table(1, 'b', []), table(2, 'a', [{ type: 'caught', id: 'b', count: 2 }]), 'a');
  expect(caught.says).toEqual([{ id: 'b', key: 'sayCaught', values: { n: 2 } }]);
  expect(caught.takes).toMatchObject([{ id: 'b', count: 2 }]);
  expect(caught.sounds).toEqual(['caught', 'turn']);
  // Derselbe Stand noch einmal, zum Beispiel weil jemand beitritt, bleibt still.
  const same = table(2, 'a', [{ type: 'call', id: 'b' }]);
  expect(feedback(same, table(2, 'a', [{ type: 'call', id: 'b' }]), 'a')).toEqual({ sounds: [], says: [], takes: [] });
});

it('lässt getauschte und weitergegebene Hände von der richtigen Person kommen', () => {
  const seats = ['a', 'b', 'c'].map((id) => ({ id, count: 4, points: 0 }));
  const table = (step: number, clockwise: boolean, events: LastCardEvent[]): TableView => ({
    game: 'lastcard',
    key: '',
    view: { phase: 'play', round: 1, step, turn: 'b', clockwise, events, seats } as unknown as LastCardView,
  });
  const takes = (clockwise: boolean, event: LastCardEvent) =>
    feedback(table(1, clockwise, []), table(2, clockwise, [event]), 'a').takes.map((t) => `${t.from}>${t.id}`);
  expect(takes(true, { type: 'rotate', id: 'a' })).toEqual(['c>a', 'a>b', 'b>c']);
  expect(takes(false, { type: 'rotate', id: 'a' })).toEqual(['b>a', 'c>b', 'a>c']);
  expect(takes(true, { type: 'swap', id: 'a', with: 'c' })).toEqual(['c>a', 'a>c']);
});

it('meldet bei Schiffe versenken jeden Schuss, auch auf dasselbe Feld wie zuvor die andere Person', () => {
  const shot = (last: ShipsView['last']): TableView => ({
    game: 'ships',
    key: '',
    view: { phase: 'shoot', seas: [{ id: 'a' }, { id: 'b' }], turn: 'a', last, result: null } as unknown as ShipsView,
  });
  const miss = { at: 5, hit: false, sunk: null };
  const first = shot({ by: 'a', ...miss });
  expect(feedback(shot(null), first, 'a').says).toMatchObject([{ id: 'a', key: 'sayMiss' }]);
  expect(feedback(first, first, 'a').says).toEqual([]);
  expect(feedback(first, shot({ by: 'b', at: 5, hit: true, sunk: null }), 'a').says).toMatchObject([{ id: 'b', key: 'sayHit' }]);
});

it('zeigt Gewinne der anderen beim Spielen für sich, die eigenen nur als Ton', () => {
  const table = (count: number, paid: number): TableView => ({
    game: 'gems',
    key: '',
    view: { seats: [{ id: 'a', stake: 10, paid, count }], mine: null } as unknown as SoloView<GemsMine>,
  });
  expect(feedback(table(0, 0), table(1, 50), 'b').says).toMatchObject([{ id: 'a', values: { n: 50 } }]);
  expect(feedback(table(1, 50), table(1, 50), 'b').says).toEqual([]);
  expect(feedback(table(1, 50), table(2, 0), 'b').says).toEqual([]);
  expect(feedback(table(0, 0), table(1, 50), 'a')).toMatchObject({ says: [], sounds: ['win'] });
  expect(feedback(table(0, 0), table(1, 5), 'a').sounds).toEqual(['chip']);
});

it('sagt bei Fünf Würfel die eingetragenen Punkte einmal an', () => {
  const table = (rolls: number, last: { id: string; points: number } | null): TableView => ({
    game: 'fives',
    key: '',
    view: { phase: 'play', rolls, last, seats: [{ id: 'a' }], winners: [] } as unknown as FivesView,
  });
  const written = table(0, { id: 'a', points: 25 });
  expect(feedback(table(2, null), written, 'b').says).toMatchObject([{ id: 'a', values: { n: 25 } }]);
  expect(feedback(written, written, 'b').says).toEqual([]);
  expect(feedback(written, table(1, null), 'b').sounds).toContain('dice');
});
