import type { LastCardEvent, LastCardView, PokerView, TableView } from 'shared';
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
