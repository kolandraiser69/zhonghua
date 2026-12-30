import { describe, expect, it } from 'vitest';
import { blackjack, total } from './blackjack.ts';
import type { Ctx } from './module.ts';

type State = NonNullable<ReturnType<typeof blackjack.start>>['state'];

const ctx = (chips: Record<string, number> = { a: 1000 }): Ctx => ({
  now: 0,
  random: (max) => max - 1,
  seats: Object.entries(chips).map(([id, c]) => ({ id, role: 'player', connected: true, chips: c })),
});

/** Runde mit festgelegten Karten in Ziehreihenfolge. */
function round(cards: string, bet = 100, c = ctx()) {
  const { state } = blackjack.start({}, c)!;
  state.shoe = [...Array<string>(100).fill('2c'), ...cards.split(' ').reverse()];
  return blackjack.move(state, 'a', { type: 'bet', amount: bet }, c)!;
}
const act = (state: State, type: 'hit' | 'stand' | 'double' | 'split', c = ctx()) =>
  blackjack.move(state, 'a', { type }, c);

describe('Blackjack', () => {
  it('zählt Asse flexibel', () => {
    expect(total(['As', 'Kd'])).toBe(21);
    expect(total(['As', 'Ad', '9c'])).toBe(21);
    expect(total(['As', '9d', '5c'])).toBe(15);
  });

  // Reihenfolge: Spieler, Dealer offen, Spieler, Dealer verdeckt
  it('zahlt Blackjack 3:2', () => {
    const r = round('As 9d Kh 9c');
    expect(r.state.phase).toBe('done');
    expect(r.payouts).toEqual({ a: 150 });
  });

  it('gleicht zwei Blackjacks aus und beendet die Runde bei Dealer-Blackjack sofort', () => {
    expect(round('As Ad Kh Kc').payouts).toEqual({ a: 0 });
    expect(round('Ts Ad 9h Kc').payouts).toEqual({ a: -100 });
  });

  it('lässt den Dealer auf Soft 17 stehen und bis 17 ziehen', () => {
    const soft = act(round('Ts Ad 8h 6c').state, 'stand')!;
    expect(soft.state.dealer).toHaveLength(2);
    expect(soft.payouts).toEqual({ a: 100 });
    const hard = act(round('Ts Td 8h 6c 5s').state, 'stand')!;
    expect(hard.state.dealer).toHaveLength(3);
    expect(hard.payouts).toEqual({ a: -100 });
  });

  it('verliert beim Überkaufen, ohne dass der Dealer zieht', () => {
    const r = act(round('Ts 6d 8h 6c Ks').state, 'hit')!;
    expect(r.state.dealer).toHaveLength(2);
    expect(r.payouts).toEqual({ a: -100 });
  });

  it('verdoppelt mit genau einer Karte', () => {
    const r = act(round('5s 6d 6h Tc Ts Kc').state, 'double')!;
    expect(r.payouts).toEqual({ a: 200 });
  });

  it('teilt, spielt beide Hände und zählt 21 danach nicht als Blackjack', () => {
    const split = act(round('8s 6d 8h Tc Ks 3d Td Kc').state, 'split')!;
    expect(split.state.seats[0]!.hands.map((h) => h.cards)).toEqual([['8s', 'Ks'], ['8h', '3d']]);
    const second = act(split.state, 'stand')!;
    const end = act(second.state, 'hit')!; // 8+3+10 = 21, Dealer 16 zieht K
    expect(end.payouts).toEqual({ a: 200 });
    const aces = act(round('As 6d Ah Tc Ks Kd Kc').state, 'split')!;
    expect(aces.state.phase).toBe('done');
    expect(aces.payouts).toEqual({ a: 200 });
  });

  it('verbietet Verdoppeln und Teilen ohne genug Chips', () => {
    const c = ctx({ a: 150 });
    const { state } = round('8s 6d 8h Tc', 100, c);
    expect(blackjack.view(state, 'a').actions).toEqual(['hit', 'stand']);
    expect(act(state, 'double', c)).toBeNull();
  });

  it('lehnt ungültige Einsätze ab', () => {
    const { state } = blackjack.start({}, ctx())!;
    for (const amount of [-10, 5, 1010, 15]) {
      expect(blackjack.move(state, 'a', { type: 'bet', amount }, ctx())).toBeNull();
    }
  });

  it('wartet auf alle Verbundenen, aber nicht auf Getrennte', () => {
    const c = ctx({ a: 100, b: 100, x: 0 });
    const one = blackjack.move(blackjack.start({}, c)!.state, 'a', { type: 'bet', amount: 10 }, c)!;
    expect(one.state.phase).toBe('bet');
    const away = { ...c, seats: c.seats.map((s) => ({ ...s, connected: s.id !== 'b' })) };
    expect(blackjack.sync(one.state, away).state.phase).not.toBe('bet');
  });

  it('spielt weiter, wenn die Person am Zug geht', () => {
    const c = ctx({ a: 100, b: 100 });
    let s = blackjack.start({}, c)!.state;
    s.shoe = [...Array<string>(100).fill('2c'), ...'Ts Tc 9d 7s 7c 8d'.split(' ').reverse()];
    s = blackjack.move(s, 'a', { type: 'bet', amount: 10 }, c)!.state;
    s = blackjack.move(s, 'b', { type: 'bet', amount: 10 }, c)!.state;
    expect(blackjack.view(s, 'b').turn).toBe('a');
    const left = { ...c, seats: c.seats.filter((x) => x.id === 'b') };
    expect(blackjack.view(blackjack.sync(s, left).state, 'b').turn).toBe('b');
  });

  it('verrät weder die verdeckte Dealerkarte noch den Schlitten', () => {
    const { state } = round('Ts 6d 8h Qc');
    for (const who of ['a', 'zuschauer']) {
      const view = blackjack.view(state, who);
      expect(view.dealer).toEqual(['6d', null]);
      expect(view.dealerTotal).toBe(6);
      expect(JSON.stringify(view)).not.toMatch(/Qc|shoe|2c/);
    }
  });
});
