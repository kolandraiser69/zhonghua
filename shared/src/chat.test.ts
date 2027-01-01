import { expect, it } from 'vitest';
import { hushed, inRound, mayWhisper } from './chat.ts';
import type { TableView } from './views.ts';

const table = (game: string, view: object) => ({ game, key: '', view }) as unknown as TableView;

it('lässt schweigen, wer gerade zu viel weiß', () => {
  expect(hushed(table('sketch', { phase: 'draw', known: true }), 'a')).toBe(true);
  expect(hushed(table('sketch', { phase: 'draw', known: false }), 'a')).toBe(false);
  expect(hushed(table('sketch', { phase: 'reveal', known: true }), 'a')).toBe(false);
  const teams = [{ id: 'a', spy: true }, { id: 'b', spy: false }];
  expect([hushed(table('clues', { phase: 'guess', teams }), 'a'), hushed(table('clues', { phase: 'guess', teams }), 'b')]).toEqual([true, false]);
  expect(hushed(table('clues', { phase: 'done', teams }), 'a')).toBe(false);
  expect(hushed(table('wolves', { phase: 'day', me: { alive: false } }), 'a')).toBe(true);
  expect(hushed(table('wolves', { phase: 'day', me: null }), 'z')).toBe(false);
  expect(hushed(null, 'a')).toBe(false);
});

it('erlaubt Flüstern zwischen den Runden und mit Zuschauern', () => {
  const play = table('chess', { result: null });
  const over = table('chess', { result: { winner: 'a' } });
  const [player, watcher] = [{ role: 'player' }, { role: 'spectator' }];
  expect([inRound(play), inRound(over), inRound(null)]).toEqual([true, false, false]);
  expect([mayWhisper(play, false, player, player), mayWhisper(play, true, player, player), mayWhisper(play, false, player, watcher), mayWhisper(over, false, player, player)]).toEqual([false, true, true, true]);
});
