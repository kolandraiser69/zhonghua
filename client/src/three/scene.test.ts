import { expect, it } from 'vitest';
import type { BlackjackView, PokerView } from 'shared';
import { allInSpot, blackjackScene, pokerScene, seatAngle } from './scene.ts';
import { chipsFor } from '../games/chipValues.ts';

const seat = (id: string, more: Partial<PokerView['seats'][number]> = {}): PokerView['seats'][number] => ({
  id, stack: 900, bet: 0, folded: false, cards: [null, null], rank: null, won: 0, ...more,
});
const poker = (more: Partial<PokerView> = {}): PokerView => ({
  phase: 'play', hand: 1, board: [], pot: 0, button: 'a', turn: 'a', deadline: null, seats: [seat('a'), seat('b', { cards: ['As', 'Kd'] }), seat('c')], actions: null, ...more,
});

it('setzt die eigene Person nach vorn und lässt fremde Karten verdeckt', () => {
  const scene = pokerScene(poker(), 'b');
  expect(scene.seats.map((s) => s.id)).toEqual(['b', 'c', 'a']);
  expect(scene.seats[0]!.hands).toEqual([['As', 'Kd']]);
  expect(scene.seats[1]!.hands).toEqual([[null, null]]);
  expect(scene.front).toBe(true);
  expect(pokerScene(poker(), 'x').front).toBe(false);
});

it('zählt Einsätze nicht doppelt und leert den Pot am Ende', () => {
  const seats = [seat('a', { bet: 20 }), seat('b', { bet: 10 }), seat('c', { folded: true })];
  expect(pokerScene(poker({ pot: 90, seats }), 'a').pot).toBe(60);
  expect(pokerScene(poker({ pot: 90, seats, phase: 'done' }), 'a')).toMatchObject({ pot: 0, seats: [{ bet: 0 }, { bet: 0 }, { hands: [] }] });
});

it('fährt nur beim All-in heran, und nur einmal', () => {
  const before = pokerScene(poker(), 'a');
  const allIn = pokerScene(poker({ seats: [seat('a'), seat('b', { stack: 0, bet: 900 }), seat('c')] }), 'a');
  expect(allInSpot(null, allIn)).toBeNull();
  expect(allInSpot(before, allIn)).toEqual({ seat: 1 });
  expect(allInSpot(allIn, allIn)).toBeNull();
  const shown = pokerScene(poker({ phase: 'done', board: ['2s', '3s', '4s', '5s', '9d'] }), 'a');
  expect(allInSpot(allIn, shown)).toBe('board');
  expect(allInSpot(before, shown)).toBeNull();
  expect(allInSpot(allIn, { ...shown, round: '2' })).toBeNull();
});

it('zeigt Blackjack mit geteilten Händen', () => {
  const hand = (cards: string[]) => ({ cards, bet: 50, total: 18, active: false, outcome: null, change: 0 });
  const view: BlackjackView = {
    phase: 'play', round: 3, dealer: ['9s', null], dealerTotal: 9, turn: 'a', actions: [], mayBet: false, lastBet: 50, step: 10,
    seats: [{ id: 'a', bet: 50, hands: [hand(['8s', 'Ts']), hand(['8d', 'Td'])] }, { id: 'b', bet: 0, hands: [] }],
  };
  const scene = blackjackScene(view, 'a', () => 400);
  expect(scene).toMatchObject({ board: ['9s', null], seats: [{ bet: 100, stack: 400 }, { bet: 0, faded: true }] });
  expect(scene.seats[0]!.hands).toHaveLength(2);
});

it('zerlegt Beträge in wenige Chips', () => {
  expect(chipsFor(1660, 20)).toEqual([500, 500, 500, 100, 50, 10]);
  expect(chipsFor(0, 20)).toEqual([]);
  expect(chipsFor(10, 20, false)).toEqual([10]);
  expect(chipsFor(999_999, 12)).toHaveLength(12);
});

it('lässt vorn frei, wenn nur zugeschaut wird', () => {
  expect(seatAngle(0, 4, true)).toBeCloseTo(0);
  expect(Math.abs(seatAngle(0, 4, false))).toBeCloseTo(Math.PI / 4);
});
