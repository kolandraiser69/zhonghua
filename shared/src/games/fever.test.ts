import { describe, expect, it } from 'vitest';
import { FEVER_KINDS, feverGoal, feverHand, feverScore, type FeverCard, type FeverCharm, type FeverKind, type FeverMove, type FeverSituation } from '../fever.ts';
import { fever, type FeverState } from './fever.ts';
import type { Ctx } from './module.ts';
import { rng, table } from './testing.ts';

const cards = (text: string): FeverCard[] => text.split(' ').map((face, id) => ({ id, face, mark: null }));
const levels = Object.fromEntries(FEVER_KINDS.map((k) => [k, 1])) as Record<FeverKind, number>;
const at = (charms: FeverCharm[] = [], more: Partial<FeverSituation> = {}): FeverSituation => ({ charms: charms.map((id) => ({ id, n: 0 })), levels, coins: 0, tosses: 0, first: false, last: false, trial: null, ...more });
const ctx = (ids = 'ab', now = 0): Ctx => table(Object.fromEntries([...ids].map((id) => [id, 0])), rng(5), now);
const start = (ids = 'ab', minutes = 0) => fever.start({ stages: 4, minutes }, ctx(ids))!.state;
const go = (s: FeverState, id: string, move: FeverMove, now = 0) => fever.move(s, id, move, ctx('ab', now))?.state ?? null;
const seat = (s: FeverState, id: string) => s.seats.find((x) => x.id === id)!;

describe('Kartenfieber', () => {
  it.each([
    ['2h 5d 9c', 'high', 1], ['2h 2d 9c', 'pair', 2], ['2h 2d 9c 9d 5s', 'twoPair', 4], ['2h 2d 2c', 'three', 3], ['Ah 2d 3c 4d 5s', 'straight', 5], ['Th Jd Qc Kd As', 'straight', 5],
    ['Qh Kd Ac 2d 3s', 'high', 1], ['2h 5h 9h Jh Kh', 'flush', 5], ['2h 2d 9c 9d 9s', 'full', 5], ['9h 9d 9c 9s 5s', 'four', 4], ['5h 6h 7h 8h 9h', 'royal', 5], ['5h 6h 7h 8h', 'high', 1],
  ])('%s ist %s', (text, kind, scoring) => {
    const hand = feverHand(cards(text));
    expect(hand.kind).toBe(kind);
    expect(hand.scoring).toHaveLength(scoring);
  });
  it('zählt Punkte mal Faktor, erst Plus, dann Mal', () => {
    expect(feverScore(cards('Kh Kd 2s'), at())).toMatchObject({ points: 32, factor: 2, total: 64 });
    expect(feverScore(cards('Kh Kd 2s'), at(['fan', 'drum'], { first: true }))).toMatchObject({ factor: 14, total: 448, worked: ['fan', 'drum'] });
    expect(feverScore(cards('Kh Kd 2s'), at(['drum', 'fan'], { first: true })).total).toBe(448);
    expect(feverScore(cards('Kh Kd 2s'), at(['lion'])).factor).toBe(6);
  });
  it('kennt die Erschwernisse', () => {
    expect(feverScore(cards('Kh Kd'), at([], { trial: 'red' }))).toMatchObject({ points: 12, scoring: [] });
    expect(feverScore(cards('Kh Kd'), at(['frog'], { trial: 'faces' })).points).toBe(12);
    expect(feverScore(cards('Kh Kd'), at([], { trial: 'half' }))).toMatchObject({ points: 26, factor: 1 });
  });
  it('gibt allen dieselben Karten und denselben Laden', () => {
    let s = start();
    expect(seat(s, 'a').hand).toEqual(seat(s, 'b').hand);
    for (const id of ['a', 'b']) {
      seat(s, id).score = feverGoal(0);
      s = go(s, id, { type: 'play', cards: seat(s, id).hand.slice(0, id === 'a' ? 1 : 3) })!;
      expect(seat(s, id)).toMatchObject({ stage: 'shop', hurdle: 1, coins: 4 + 3 + 3 });
    }
    expect(seat(s, 'a').shop).toEqual(seat(s, 'b').shop);
    s = go(s, 'a', { type: 'go' })!;
    expect(go(s, 'b', { type: 'play', cards: seat(s, 'a').hand.slice(0, 1) })).toBeNull();
    s = go(s, 'b', { type: 'go' })!;
    expect(seat(s, 'a').hand).toEqual(seat(s, 'b').hand);
    expect(JSON.stringify(fever.view(s, 'a'))).not.toContain(String(s.seed));
  });
  it('kauft, verkauft und bearbeitet Karten nur mit genug Geld', () => {
    let s = start();
    seat(s, 'a').score = feverGoal(0);
    s = go(s, 'a', { type: 'play', cards: seat(s, 'a').hand.slice(0, 1) })!;
    const charm = seat(s, 'a').shop!.charms[0]!;
    seat(s, 'a').coins = 1;
    expect(go(s, 'a', { type: 'buy', charm })).toBeNull();
    seat(s, 'a').coins = 30;
    s = go(s, 'a', { type: 'buy', charm })!;
    expect(go(s, 'a', { type: 'buy', charm })).toBeNull();
    for (let i = 0; i < 5; i++) {
      s = go(s, 'a', { type: 'reroll' })!;
      expect(seat(s, 'a').shop!.charms).not.toContain(charm);
      seat(s, 'a').coins = 30;
    }
    seat(s, 'a').shop!.craft = 'burn';
    s = go(s, 'a', { type: 'workshop' })!;
    expect(go(s, 'a', { type: 'go' })).toBeNull();
    expect(go(s, 'a', { type: 'craft', cards: seat(s, 'a').shown.slice(0, 3) })).toBeNull();
    s = go(s, 'a', { type: 'craft', cards: seat(s, 'a').shown.slice(0, 2) })!;
    expect(seat(s, 'a').cards).toHaveLength(50);
    const coins = seat(s, 'a').coins;
    s = go(s, 'a', { type: 'sell', charm })!;
    expect(seat(s, 'a').coins).toBeGreaterThan(coins);
    expect(seat(s, 'a').charms).toEqual([]);
  });
  it('wirft raus, wer das Ziel verfehlt, und kürt, wer weiter kam', () => {
    let s = start();
    for (let i = 0; i < 4; i++) s = go(s, 'a', { type: 'play', cards: seat(s, 'a').hand.slice(0, 1) })!;
    expect(seat(s, 'a').stage).toBe('out');
    expect(s.phase).toBe('run');
    seat(s, 'b').score = feverGoal(0);
    s = go(s, 'b', { type: 'play', cards: seat(s, 'b').hand.slice(0, 1) })!;
    s = go(s, 'b', { type: 'stop' })!;
    expect(s).toMatchObject({ phase: 'done', winners: ['b'] });
    expect(go(s, 'a', { type: 'next' })).toMatchObject({ round: 2, phase: 'run' });
  });
  it('beendet die Partie, wenn nach dem letzten Abwurf keine neue Handart mehr geht', () => {
    const s = start('a');
    Object.assign(s, { trials: ['fresh', 'red', 'red', 'red'] });
    const id = (face: string) => seat(s, 'a').cards.find((c) => c.face === face)!.id;
    const draw = ['2s', '9h'].map(id);
    Object.assign(seat(s, 'a'), { hurdle: 2, kinds: ['high'], tosses: 1, hand: ['3h', '4d', '6c', '8s', 'Th', 'Jd', 'Kc', '3c'].map(id), draw });
    expect(seat(go(s, 'a', { type: 'toss', cards: [id('3c')] })!, 'a').stage).toBe('out');
    expect(seat(go(s, 'a', { type: 'toss', cards: [id('Kc')] })!, 'a').stage).toBe('play');
  });
  it('hört mit der Uhr für alle auf', () => {
    const s = start('ab', 10);
    expect(fever.wake(s, ctx('ab', 599_999)).state).toBe(s);
    expect(fever.wake(s, ctx('ab', 600_000)).state).toMatchObject({ phase: 'done', winners: [] });
  });
  it('zählt allein nur als Sieg, wenn alle Hürden geschafft sind', () => {
    let s = start('a');
    Object.assign(seat(s, 'a'), { hurdle: 11, score: 1e9 });
    s = go(s, 'a', { type: 'play', cards: seat(s, 'a').hand.slice(0, 5) }) ?? go(s, 'a', { type: 'play', cards: seat(s, 'a').hand.slice(0, 1) })!;
    expect(s).toMatchObject({ phase: 'done', winners: ['a'] });
  });
});
