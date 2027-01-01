import { describe, expect, it } from 'vitest';
import { canastaRank, canastaSuit, canastaValue, isRedThree, skatMatadors, skatWorth, type SkatCall, type WattenCard } from '../cardgames.ts';
import type { WattenMove } from '../views.ts';
import { canasta, meldOk } from './canasta.ts';
import type { Ctx } from './module.ts';
import { skat, skatLegal, skatWinner, type SkatState } from './skat.ts';
import { rng } from './testing.ts';
import { watten, wattenLegal, wattenPower } from './watten.ts';

const ctx = (n: number, seed = 1): Ctx => ({ now: 0, random: rng(seed), seats: ['a', 'b', 'c', 'd'].slice(0, n).map((id) => ({ id, role: 'player', connected: true, chips: 0 })) });

describe('Watten', () => {
  const play = (n = 2) => {
    const s = watten.start({ goal: 11, partner: 'b' }, ctx(n))!.state;
    return { ...s, dealer: 0, turn: 0, phase: 'play' as const, rank: '9' as const, suit: 'L' as const };
  };
  it('ordnet Kritische, Hauptschlag, Schläge, Trumpf und Farbe', () => {
    const order: WattenCard[] = ['HK', 'S7', 'E7', 'L9', 'H9', 'LA', 'L7', 'SA', 'S8', 'EA'];
    const power = order.map((c) => wattenPower(c, '9', 'L', 'S'));
    expect(power.slice(0, -1)).toEqual([...power.slice(0, -1)].sort((a, b) => b - a));
    expect(new Set(power).size).toBe(order.length);
    expect(power.at(-1)).toBe(0);
    expect(wattenPower('H9', '9', 'L', 'S')).toBe(wattenPower('S9', '9', 'L', 'S'));
  });
  it('kennt Farbzwang nur nach dem Hauptschlag, bis ein Kritischer liegt', () => {
    const hand: WattenCard[] = ['LA', 'HK', 'SA'];
    const on = (...cards: WattenCard[]) => ({ rank: '9' as const, suit: 'L' as const, trick: cards.map((card) => ({ id: 'x', card })) });
    expect(wattenLegal(hand, on('L9'))).toEqual(['LA', 'HK']);
    expect(wattenLegal(hand, on('L9', 'S7'))).toEqual(hand);
    expect(wattenLegal(hand, on('LK'))).toEqual(hand);
    expect(wattenLegal(['SA'], on('L9'))).toEqual(['SA']);
  });
  it('setzt zu viert die gewünschten Partner gegenüber', () => {
    const v = watten.view(watten.start({ goal: 11, partner: 'b' }, ctx(4))!.state, 'x');
    expect(v.seats.filter((s) => s.team === 0).map((s) => s.id).sort()).toEqual(['a', 'b']);
  });
  it('lässt links vom Geber den Schlag und den Geber den Trumpf ansagen', () => {
    const s = { ...watten.start({ goal: 11, partner: null }, ctx(2))!.state, dealer: 0, turn: 1 };
    expect(watten.move(s, 'a', { type: 'rank', rank: 'K' }, ctx(2))).toBeNull();
    const t = watten.move(s, 'b', { type: 'rank', rank: 'K' }, ctx(2))!.state;
    expect(watten.view(t, 'x')).toMatchObject({ phase: 'suit', turn: 'a' });
    expect(watten.view(watten.move(t, 'a', { type: 'suit', suit: 'E' }, ctx(2))!.state, 'x')).toMatchObject({ phase: 'play', turn: 'b', worth: 2 });
  });
  it('zahlt beim Aufgeben den alten Wert und lässt abwechselnd erhöhen', () => {
    const s = play();
    const raised = watten.move(s, 'a', { type: 'raise' }, ctx(2))!.state;
    expect(watten.view(watten.move(raised, 'b', { type: 'fold' }, ctx(2))!.state, 'a')).toMatchObject({ points: [2, 0], phase: 'over' });
    const on = watten.move(raised, 'b', { type: 'accept' }, ctx(2))!.state;
    expect(on.worth).toBe(3);
    expect(watten.move(on, 'a', { type: 'raise' }, ctx(2))).toBeNull();
    expect(watten.view({ ...on, turn: 1 }, 'b').mayRaise).toBe(true);
  });
  it('gespannt: kein Erhöhen, drei Punkte, Aufgeben kostet zwei', () => {
    const s = { ...play(), points: [9, 4] as [number, number], worth: 3 };
    expect(watten.view(s, 'a')).toMatchObject({ mayRaise: false, mayFold: true });
    expect(watten.move(s, 'a', { type: 'fold' }, ctx(2))!.state.points).toEqual([9, 6]);
    expect(watten.view({ ...s, turn: 1 }, 'b')).toMatchObject({ mayRaise: false, mayFold: false });
  });
  it('lässt zu dritt Vorhand ansagen und allein spielen, jede Person zählt für sich', () => {
    const c = ctx(3);
    let s = { ...watten.start({ goal: 11, partner: null }, c)!.state, dealer: 0, turn: 1 };
    const go = (id: string, move: WattenMove) => (s = watten.move(s, id, move, c)!.state as typeof s);
    go('b', { type: 'rank', rank: 'K' });
    expect(watten.move(s, 'a', { type: 'suit', suit: 'E' }, c)).toBeNull();
    go('b', { type: 'suit', suit: 'E' });
    expect(watten.view(s, 'x')).toMatchObject({ phase: 'play', turn: 'b', seats: [{ team: 1 }, { team: 0 }, { team: 1 }] });
    // Erhöht Vorhand, antwortet die nächste Person, und gibt sie auf, gehen die Punkte an Vorhand.
    const alone = watten.move(watten.move(s, 'b', { type: 'raise' }, c)!.state, 'c', { type: 'fold' }, c)!.state;
    expect(alone.points).toEqual([0, 2, 0]);
    // Erhöht jemand aus dem Paar, antwortet Vorhand.
    const raised = watten.move({ ...s, turn: 2 }, 'c', { type: 'raise' }, c)!.state;
    expect(watten.view(raised, 'x').turn).toBe('b');
    const pair = watten.move(raised, 'b', { type: 'fold' }, c)!.state;
    expect(pair.points).toEqual([2, 0, 2]);
    expect(watten.view(watten.move(pair, 'a', { type: 'next' }, c)!.state, 'x')).toMatchObject({ dealer: 'b', turn: 'c', seats: [{ team: 1 }, { team: 1 }, { team: 0 }] });
  });
  it('zu dritt gewinnt nur, wer das Ziel erreicht', () => {
    const c = ctx(3);
    const s = { ...watten.start({ goal: 11, partner: null }, c)!.state, dealer: 0, turn: 1, phase: 'raise' as const, back: 2, worth: 2, points: [10, 3, 8] };
    expect(watten.view(watten.move(s, 'b', { type: 'fold' }, c)!.state, 'x')).toMatchObject({ phase: 'done', points: [12, 3, 10], winners: ['a'] });
  });
  it('beendet das Spiel nach drei Stichen', () => {
    let s = { ...play(), worth: 4 };
    s.seats[0]!.hand = ['HK', 'S7', 'E7', 'LA', 'LK'];
    s.seats[1]!.hand = ['SA', 'SK', 'SO', 'SU', 'SX'];
    for (let i = 0; i < 3; i++) {
      s = watten.move(s, 'a', { type: 'play', card: s.seats[0]!.hand[0]! }, ctx(2))!.state as typeof s;
      s = watten.move(s, 'b', { type: 'play', card: s.seats[1]!.hand[0]! }, ctx(2))!.state as typeof s;
    }
    expect(watten.view(s, 'a')).toMatchObject({ phase: 'over', points: [4, 0], tricks: [3, 0] });
  });
});

describe('Skat', () => {
  const call = (more: Partial<SkatCall>): SkatCall => ({ game: 'grand', hand: false, schneider: false, schwarz: false, ouvert: false, ...more });
  const start = () => {
    const s = skat.start({ rounds: 1 }, ctx(3))!.state;
    return { s, table: s.table as [string, string, string] };
  };
  const go = (s: SkatState, id: string, type: 'bid' | 'pass' | 'take') => skat.move(s, id, { type }, ctx(3))!.state;
  it('zählt Spitzen und Spielwert', () => {
    expect(skatMatadors(['Jc', 'Js', 'Jd'], 'grand')).toBe(2);
    expect(skatMatadors(['Jh'], 'c')).toBe(2);
    expect(skatMatadors(['Ac'], 'c')).toBe(4);
    expect(skatWorth(['Jc', 'Js'], call({}))).toBe(72);
    expect(skatWorth(['Jc'], call({ game: 'd', hand: true }))).toBe(27);
    expect(skatWorth(['Jc'], call({ game: 'c' }), { schneider: true, schwarz: true })).toBe(48);
    expect(skatWorth(['Jc', 'Js', 'Jh', 'Jd'], call({ hand: true, schneider: true, schwarz: true, ouvert: true }), { schneider: true, schwarz: true })).toBe(264);
    expect([skatWorth([], call({ game: 'null' })), skatWorth([], call({ game: 'null', hand: true, ouvert: true }))]).toEqual([23, 59]);
  });
  it('verlangt Bedienen, auch mit Buben als Trumpf', () => {
    expect(skatLegal(['Jd', 'As', '7h'], [{ card: 'Ac' }], 'c')).toEqual(['Jd']);
    expect(skatLegal(['Jd', 'As', '7h'], [{ card: 'Ad' }], 'grand')).toEqual(['Jd', 'As', '7h']);
    expect(skatLegal(['Jd', 'As', '7h'], [{ card: 'Ad' }], 'null')).toEqual(['Jd']);
    const trick = (...c: string[]) => c.map((card, i) => ({ id: 'xyz'[i]!, card }));
    expect(skatWinner(trick('As', 'Ts', '7d'), 'grand')).toBe('x');
    expect(skatWinner(trick('As', '7h', 'Jd'), 'h')).toBe('z');
    expect(skatWinner(trick('Ts', 'Js', '9s'), 'null')).toBe('y');
  });
  it('reizt Mittelhand gegen Vorhand, dann Hinterhand gegen den Sieger', () => {
    const { s, table: [f, m, r] } = start();
    let t = go(go(go(s, m, 'bid'), f, 'bid'), m, 'bid');
    expect(t.bid.value).toBe(20);
    t = go(t, f, 'pass');
    expect(t).toMatchObject({ turn: r, bid: { speaker: r, hearer: m } });
    t = go(t, r, 'pass');
    expect(t).toMatchObject({ declarer: m, phase: 'skat' });
  });
  it('lässt Vorhand nach zweimal Passen selbst reizen und gibt sonst neu', () => {
    const { s, table: [f, m, r] } = start();
    const t = go(go(s, m, 'pass'), r, 'pass');
    expect(t.turn).toBe(f);
    expect(go(t, f, 'bid')).toMatchObject({ declarer: f, phase: 'skat', bid: { value: 18 } });
    expect(go(t, f, 'pass')).toMatchObject({ phase: 'over', result: null });
  });
  /** Spielt ein Spiel mit festen Karten zu Ende, alle legen die erste erlaubte Karte. */
  const finish = (s: SkatState) => {
    while (s.phase === 'play') s = skat.move(s, s.turn, { type: 'play', card: skat.view(s, s.turn).legal[0]! }, ctx(3))!.state;
    return s;
  };
  it('zählt Gewinn einfach, Verlust und Überreizen doppelt', () => {
    const { s, table: [f, m, r] } = start();
    const best = ['Jc', 'Js', 'Jh', 'Jd', 'Ac', 'Tc', 'Kc', 'Qc', '9c', '8c'];
    const rest = ['7c', ...['s', 'h', 'd'].flatMap((x) => ['A', 'T', 'K', 'Q', '9', '8', '7'].map((y) => y + x))];
    const ready: SkatState = { ...s, phase: 'skat', turn: f, declarer: f, hands: { [f]: best, [m]: rest.slice(0, 10), [r]: rest.slice(10, 20) }, skat: rest.slice(20), bid: { ...s.bid, value: 18 } };
    const announce = (t: SkatState, more = {}) => skat.move(t, f, { type: 'call', game: 'c', push: [], schneider: false, schwarz: false, ouvert: false, ...more }, ctx(3));
    const won = finish(announce(ready)!.state);
    // Mit 10 Spitzen, Spiel, Hand, Schneider, Schwarz. Die Sieben fehlt und liegt nicht im Skat.
    expect(won.result).toMatchObject({ won: true, tricks: 10, eyes: 120, worth: 14 * 12, change: 14 * 12 });
    const over = finish(announce({ ...ready, bid: { ...s.bid, value: 264 } })!.state);
    expect(over.result).toMatchObject({ won: false, over: true, worth: 264, change: -528 });
    const lost = finish(announce(ready, { game: 'null' })!.state);
    expect(lost.result).toMatchObject({ won: false, change: -70 });
    expect(lost.played).toBeLessThan(10);
    expect(announce({ ...ready, bid: { ...s.bid, value: 36 } }, { game: 'null' })).toBeNull();
    expect(announce({ ...ready, phase: 'push' }, { push: best.slice(0, 2), schneider: true })).toBeNull();
  });
  it('lässt zu viert den Geber aussetzen', () => {
    const v = skat.view(skat.start({ rounds: 1 }, ctx(4))!.state, 'x');
    expect(v.seats.filter((s) => s.out).map((s) => s.id)).toEqual([v.dealer]);
    expect(v.deals).toBe(4);
  });
});

describe('Canasta', () => {
  const of = (rank: string, n: number, skip = 0) => Array.from({ length: 108 }, (_, i) => i).filter((c) => canastaRank(c) === rank).slice(skip, skip + n);
  const begin = (n: number) => {
    const s = canasta.start({ goal: 5000, partner: null }, ctx(n))!.state;
    return { ...s, turn: 0, phase: 'play' as 'play' | 'draw' };
  };
  const meld = (...groups: [string, number[]][]) => ({ type: 'meld' as const, groups: groups.map(([rank, cards]) => ({ rank, cards })) });
  it('kennt Werte und gültige Meldungen', () => {
    expect(['*', '2', 'A', 'K', '8', '7', '3'].map((r) => canastaValue(of(r, 1)[0]!))).toEqual([50, 20, 20, 10, 10, 5, 5]);
    expect(meldOk('K', [...of('K', 2), 104])).toBe(true);
    expect(meldOk('K', [...of('K', 1), 104, 105])).toBe(false);
    expect(meldOk('K', [...of('K', 3), 104, 105, 106])).toBe(true);
    expect(meldOk('K', [...of('K', 3), 104, 105, 106, 107])).toBe(false);
    expect(meldOk('K', [...of('K', 2), ...of('Q', 1)])).toBe(false);
  });
  it('gibt 15, 13 oder 11 Karten, rote Dreien liegen aus', () => {
    for (const [n, cards] of [[2, 15], [3, 13], [4, 11]] as const) {
      for (let seed = 1; seed < 20; seed++) {
        const s = canasta.start({ goal: 1500, partner: null }, ctx(n, seed))!.state;
        expect(s.seats.every((x) => x.hand.length === cards && !x.hand.some(isRedThree))).toBe(true);
        const all = [...s.stock, ...s.pile, ...s.seats.flatMap((x) => x.hand), ...s.teams.flatMap((t) => t.reds)];
        expect(new Set(all).size).toBe(108);
      }
    }
  });
  it('verlangt für die erste Meldung genug Punkte', () => {
    const s = begin(4);
    s.seats[0]!.hand = [...of('K', 3), ...of('A', 3), ...of('9', 2)];
    expect(canasta.move(s, s.seats[0]!.id, meld(['K', of('K', 3)]), ctx(4))).toBeNull();
    const t = canasta.move(s, s.seats[0]!.id, meld(['K', of('K', 3)], ['A', of('A', 3)]), ctx(4))!.state;
    expect(canasta.view(t, 'x').teams[0]).toMatchObject({ opening: 0 });
  });
  it('sperrt den Haufen bis zu einem echten Paar', () => {
    const s = { ...begin(4), phase: 'draw' as const, pile: [of('5', 1)[0]!, of('K', 1)[0]!], frozen: false };
    s.teams[0]!.melds = { A: of('A', 3) };
    const me = s.seats[0]!;
    me.hand = [...of('K', 2, 1), 104, ...of('9', 3)];
    const take = (cards: number[]) => ({ type: 'take' as const, groups: [{ rank: 'K', cards }] });
    expect(canasta.move(s, me.id, take([me.hand[0]!, 104]), ctx(4))).not.toBeNull();
    const shut = { ...s, frozen: true };
    expect(canasta.move(shut, me.id, take([me.hand[0]!, 104]), ctx(4))).toBeNull();
    const t = canasta.move(shut, me.id, take(me.hand.slice(0, 2)), ctx(4))!.state;
    expect(t).toMatchObject({ pile: [], frozen: false, phase: 'play' });
    expect(t.seats[0]!.hand).toContain(of('5', 1)[0]);
  });
  it('lässt erst mit Canasta ausmachen und rechnet richtig ab', () => {
    const s = begin(4);
    const me = s.seats[0]!;
    me.laid = true;
    s.teams[0] = { points: 0, melds: { K: of('K', 6) }, reds: [] };
    s.teams[1] = { points: 0, melds: {}, reds: [2 + 26] };
    s.seats[1]!.hand = [104];
    s.seats[2]!.hand = of('4', 1);
    s.seats[3]!.hand = of('A', 1);
    me.hand = [...of('9', 1)];
    expect(canasta.move(s, me.id, { type: 'discard', card: me.hand[0]! }, ctx(4))).toBeNull();
    me.hand = [...of('K', 1, 6), ...of('9', 1)];
    const t = canasta.move(s, me.id, meld(['K', of('K', 1, 6)]), ctx(4))!.state;
    const end = canasta.move(t, me.id, { type: 'discard', card: of('9', 1)[0]! }, ctx(4))!.state;
    // 70 Karten, 500 echte Canasta, 100 Ausmachen, minus 5. Gegner: minus 100 für die rote Drei, minus 70.
    expect(end.result).toMatchObject([{ total: 665, out: 100 }, { total: -170 }]);
  });
  it('erlaubt schwarze Dreien nur beim Ausmachen', () => {
    const s = begin(2);
    const black = Array.from({ length: 104 }, (_, i) => i).filter((c) => canastaRank(c) === '3' && 'cs'.includes(canastaSuit(c))).slice(0, 3);
    s.teams[0]!.melds = { K: of('K', 7), Q: of('Q', 6) };
    s.seats[0]!.hand = [...black, ...of('9', 1)];
    expect(canasta.move(s, s.seats[0]!.id, meld(['3', black]), ctx(2))).toBeNull();
    s.teams[0]!.melds.Q = of('Q', 7);
    expect(canasta.move(s, s.seats[0]!.id, meld(['3', black]), ctx(2))).not.toBeNull();
  });
  it('endet, wenn der Stapel leer ist', () => {
    const s = { ...begin(3), phase: 'draw' as const, stock: [] };
    expect(canasta.move(s, s.seats[0]!.id, { type: 'draw' }, ctx(3))!.state.result).toHaveLength(3);
  });
});
