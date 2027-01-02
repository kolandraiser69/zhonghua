import { describe, expect, it } from 'vitest';
import type { GameId } from '../protocol.ts';
import type { TableView } from '../views.ts';
import { DeviceTable } from './index.ts';

const seeded = (seed: number) => (max: number) => {
  seed = (seed * 48271) % 2147483647;
  return seed % max;
};
let clock = 1_000;
const begin = (game: GameId, options: unknown, people = ['a', 'b', 'c', 'd'], turns = false) =>
  DeviceTable.start(game, options, people, () => clock, seeded(7), turns)!;
const go = (table: DeviceTable, move: unknown) => table.move(table.view().key, move);
const see = <G extends GameId>(table: DeviceTable, _game: G) => table.view().view as Extract<TableView, { game: G }>['view'];
const pass = (table: DeviceTable) => {
  table.cover();
  table.take();
};

describe('Ein Gerät für alle', () => {
  it('wechselt bei offenen Brettern sofort, mit Drehen erst nach einem Moment', () => {
    const flat = begin('chess', { white: 'a', black: 'b', minutes: 0, increment: 0, shuffled: false });
    expect(go(flat, { type: 'move', from: 'e2', to: 'e4' })).toBeNull();
    expect([flat.data.you, flat.data.pass]).toEqual(['b', null]);
    expect(go(flat, { type: 'move', from: 'e7', to: 'e5' })).toBeNull();
    expect(flat.data.you).toBe('a');
    const turning = begin('tictactoe', { first: 'a', second: 'b' }, ['a', 'b'], true);
    go(turning, { type: 'place', at: 0 });
    expect(turning.data).toMatchObject({ you: 'a', pass: { to: 'b', how: 'soon' } });
  });

  it('verdeckt eine Pokerhand, bis die nächste Person übernimmt', () => {
    const table = begin('poker', { small: 5, seconds: 0 });
    expect(table.data.pass?.how).toBe('cover');
    expect(go(table, { type: 'call' })).toBe('stale');
    table.take();
    const first = table.data.you;
    expect(see(table, 'poker').turn).toBe(first);
    expect(go(table, { type: 'fold' })).toBeNull();
    expect(table.data).toMatchObject({ you: first, pass: { how: 'hold' } });
    pass(table);
    expect(table.data.you).not.toBe(first);
    go(table, { type: 'fold' });
    pass(table);
    go(table, { type: 'fold' });
    // Die Hand ist vorbei, alle dürfen schauen. Die nächste beginnt wieder verdeckt, auch für dieselbe Person.
    expect(see(table, 'poker').phase).toBe('done');
    expect(table.data).toMatchObject({ open: true, pass: null });
    go(table, { type: 'next' });
    expect(table.data.pass?.how).toBe('cover');
    expect(Object.values(table.data.chips).reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(4_000);
  });

  it('sammelt geheime Stimmen und Karten der Reihe nach ein', () => {
    const table = begin('impostor', { language: 'de' }, ['a', 'b', 'c']);
    for (let i = 0; see(table, 'impostor').phase === 'hints'; i++) {
      pass(table);
      expect(go(table, { type: 'hint', word: `Quark${i}` })).toBeNull();
    }
    while (see(table, 'impostor').phase === 'call') {
      if (table.data.pass) pass(table);
      expect(go(table, { type: 'call', vote: true })).toBeNull();
    }
    const voters = new Set<string>();
    while (see(table, 'impostor').phase === 'vote') {
      if (table.data.pass) pass(table);
      const { you } = table.data;
      expect(voters.has(you)).toBe(false);
      voters.add(you);
      expect(go(table, { type: 'vote', id: you === 'a' ? 'b' : 'a' })).toBeNull();
    }
    expect(voters.size).toBe(3);

    const blanks = begin('blanks', { goal: 3, own: false }, ['a', 'b', 'c']);
    while (see(blanks, 'blanks').phase === 'answer') {
      if (blanks.data.pass) pass(blanks);
      const gaps = Math.max(1, (see(blanks, 'blanks').question ?? '').split('_').length - 1);
      expect(go(blanks, { type: 'play', cards: gaps === 1 ? [0] : [0, 1] })).toBeNull();
    }
    pass(blanks);
    expect(blanks.data.you).toBe(see(blanks, 'blanks').judge);
    expect(go(blanks, { type: 'choose', at: 0 })).toBeNull();
    expect(blanks.data).toMatchObject({ open: true, pass: null });
  });

  it('zeigt nach dem letzten Tipp noch das Brett und gibt dann an die Spionin weiter', () => {
    const table = begin('clues', { language: 'de' });
    go(table, { type: 'shuffle' });
    expect(go(table, { type: 'begin' })).toBeNull();
    expect(table.data.pass).toBeTruthy();
    pass(table);
    expect(see(table, 'clues').cards.every((c) => c.owner !== null)).toBe(true);
    expect(go(table, { type: 'clue', word: 'Xyzzy', count: 1 })).toBeNull();
    expect(table.data.pass).toBeNull();
    expect(see(table, 'clues').cards.every((c) => c.owner === null)).toBe(true);
  });

  it('lässt alle nacheinander setzen und wartet nicht auf leere Taschen', () => {
    const table = begin('roulette', {}, ['a', 'b', 'c']);
    table.data.chips.c = 0;
    const none = see(table, 'roulette').lastBets.map(() => 0);
    const bets = none.map((_, i) => (i === 0 ? 10 : 0));
    go(table, { type: 'bet', bets });
    expect(table.data.pass).toEqual({ to: 'b', how: 'soon' });
    table.take();
    go(table, { type: 'bet', bets });
    expect(see(table, 'roulette').phase).toBe('run');
    expect(table.data.pass).toBeNull();
    clock = table.wakeAt()!;
    table.wake();
    expect(see(table, 'roulette').phase).toBe('done');
  });

  it('setzt eine gespeicherte Partie fort und lehnt Spiele ab, die nicht gehen', () => {
    const table = begin('ships', { first: 'a', second: 'b' }, ['a', 'b']);
    table.take();
    const again = new DeviceTable(JSON.parse(JSON.stringify(table.data)), () => 1_000, seeded(3));
    expect(again.view()).toEqual(table.view());
    expect(DeviceTable.start('wolves', { extras: [] }, ['a', 'b', 'c', 'd', 'e'], () => 0, seeded(1))).toBeNull();
    expect(begin('chicken', {}).data.ids).toEqual(['a']);
  });
});
