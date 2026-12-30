import { describe, expect, it } from 'vitest';
import { FLEET, misplaced, shipCells, type Ship } from '../fleet.ts';
import type { DraughtsMan } from '../views.ts';
import { checkers, legalMoves, type CheckersState } from './checkers.ts';
import { connect, tictactoe, type LinesState } from './lines.ts';
import type { GameModule } from './module.ts';
import { randomFleet, ships, type ShipsState } from './ships.ts';
import { rng, table } from './testing.ts';

const ctx = table({ a: 1000, b: 1000 });
const pair = { first: 'a', second: 'b' };

describe('Vier gewinnt und Tic-Tac-Toe', () => {
  const play = (game: typeof connect, moves: number[]): LinesState =>
    moves.reduce((s, at, i) => game.move(s, i % 2 ? 'b' : 'a', { type: 'place', at }, ctx)!.state, game.start(pair, ctx)!.state);

  it('lässt Steine nach unten fallen und erkennt vier senkrecht, waagrecht und schräg', () => {
    expect(play(connect, [3]).cells[5 * 7 + 3]).toBe(0);
    expect(play(connect, [0, 1, 0, 1, 0, 1, 0])).toMatchObject({ line: [14, 21, 28, 35], result: { winner: 'a', reason: 'line' } });
    expect(play(connect, [0, 0, 1, 1, 2, 2, 3]).line).toEqual([35, 36, 37, 38]);
    expect(play(connect, [0, 1, 1, 2, 2, 3, 2, 3, 3, 6, 3]).line).toEqual([17, 23, 29, 35]);
  });
  it('verbindet keine Reihen über den Rand', () => {
    expect(play(connect, [4, 0, 5, 0, 6, 1]).result).toBeNull();
    expect(play(connect, [4, 0, 5, 1, 6]).line).toBeNull();
  });
  it('lehnt volle Spalten, besetzte Felder und fremde Züge ab', () => {
    const column = play(connect, [0, 0, 0, 0, 0, 0]);
    expect(connect.move(column, 'a', { type: 'place', at: 0 }, ctx)).toBeNull();
    const s = play(tictactoe, [4]);
    for (const [id, at] of [['b', 4], ['a', 0], ['b', 9], ['b', -1], ['x', 0]] as const) {
      expect(tictactoe.move(s, id, { type: 'place', at }, ctx)).toBeNull();
    }
  });
  it('endet bei vollem Brett unentschieden, die Revanche tauscht und zählt Siege', () => {
    expect(play(tictactoe, [0, 1, 2, 4, 3, 5, 7, 6, 8]).result).toEqual({ winner: null, reason: 'full' });
    const won = play(tictactoe, [0, 3, 1, 4, 2]);
    const again = tictactoe.move(won, 'b', { type: 'rematch' }, ctx)!.state;
    expect(again).toMatchObject({ first: 'b', second: 'a', score: { a: 1, b: 0 }, result: null });
  });
});

describe('Dame', () => {
  const start = checkers.start({ white: 'a', black: 'b' }, ctx)!.state;
  const at = (men: Record<number, DraughtsMan>, more: Partial<CheckersState> = {}): CheckersState => ({
    ...start,
    board: Array.from({ length: 64 }, (_, i) => men[i] ?? null),
    ...more,
  });
  const go = (s: CheckersState, from: number, to: number, id = 'a') => checkers.move(s, id, { type: 'move', from, to }, ctx);

  it('beginnt mit 12 Steinen je Seite und 7 möglichen Zügen', () => {
    expect(start.board.filter((m) => m === 'w')).toHaveLength(12);
    expect(start.board.filter((m) => m === 'b')).toHaveLength(12);
    expect(legalMoves(start.board, 'white')).toHaveLength(7);
    expect(legalMoves(start.board, 'black')).toHaveLength(7);
  });
  it('erzwingt das Schlagen und das Weiterschlagen mit demselben Stein', () => {
    const s = at({ 44: 'w', 56: 'w', 37: 'b', 21: 'b', 1: 'b' });
    expect(go(s, 56, 49)).toBeNull();
    const first = go(s, 44, 30)!.state;
    expect(first).toMatchObject({ turn: 'white', chain: 30 });
    expect(first.board[37]).toBeNull();
    expect(checkers.view(first, 'a')).toMatchObject({ legal: { 30: [12] }, mustJump: true });
    expect(checkers.view(first, 'b').legal).toEqual({});
    expect(go(first, 30, 12)!.state).toMatchObject({ turn: 'black', chain: null });
  });
  it('schlägt mit Steinen nicht rückwärts', () => {
    expect(legalMoves(at({ 28: 'w', 37: 'b' }).board, 'white').every((m) => m.over === null)).toBe(true);
  });
  it('krönt am Rand und beendet damit den Zug', () => {
    // Nach der Krönung stünde noch ein Schlag offen.
    const s = go(at({ 17: 'w', 10: 'b', 12: 'b', 40: 'b' }), 17, 3)!.state;
    expect(s.board[3]).toBe('W');
    expect(s.turn).toBe('black');
  });
  it('lässt Damen weit ziehen und direkt hinter dem Geschlagenen landen', () => {
    expect(legalMoves(at({ 56: 'W' }).board, 'white').map((m) => m.to)).toEqual([49, 42, 35, 28, 21, 14, 7]);
    expect(legalMoves(at({ 56: 'W', 35: 'b' }).board, 'white')).toEqual([{ from: 56, to: 28, over: 35 }]);
    expect(legalMoves(at({ 56: 'W', 35: 'b', 28: 'b' }).board, 'white').map((m) => m.to)).toEqual([49, 42]);
  });
  it('endet ohne gegnerische Steine, ohne Zug und nach langem Schieben', () => {
    expect(go(at({ 44: 'w', 37: 'b' }), 44, 30)!.state.result).toEqual({ winner: 'a', reason: 'captured' });
    expect(go(at({ 40: 'b', 58: 'w', 49: 'w', 62: 'w' }), 62, 53)!.state.result).toEqual({ winner: 'a', reason: 'stalemate' });
    expect(go(at({ 56: 'W', 7: 'B', 1: 'b' }, { quiet: 29 }), 56, 49)!.state.result).toEqual({ winner: null, reason: 'quiet' });
  });
});

describe('Schiffe versenken', () => {
  const fleet: Ship[] = FLEET.map((size, i) => ({ at: i * 20, size, down: false }));
  const ready = (): ShipsState => {
    const s = ships.start(pair, ctx)!.state;
    const one = ships.move(s, 'a', { type: 'ready', ships: fleet }, ctx)!.state;
    expect(ships.key(one)).toBe(ships.key(s));
    return ships.move(one, 'b', { type: 'ready', ships: fleet }, ctx)!.state;
  };
  const shoot = (s: ShipsState, id: string, at: number) => ships.move(s, id, { type: 'shoot', at }, ctx);

  it('stellt zufällig immer gültig auf', () => {
    const random = rng(7);
    for (let i = 0; i < 60; i++) expect(misplaced(randomFleet(random))).toEqual([]);
  });
  it('lehnt Berührungen, Überstand und falsche Flotten ab', () => {
    const s = ships.start(pair, ctx)!.state;
    const put = (i: number, ship: Partial<Ship>) => fleet.map((f, j) => (i === j ? { ...f, ...ship } : f));
    for (const bad of [put(1, { at: 15 }), put(1, { at: 28 }), put(4, { at: 99, down: true })]) {
      expect(ships.move(s, 'a', { type: 'ready', ships: bad }, ctx)).toBeNull();
    }
    expect(ships.parseMove({ type: 'ready', ships: put(0, { size: 2 }) })).toBeNull();
    expect(ships.parseMove({ type: 'ready', ships: fleet.slice(1) })).toBeNull();
  });
  it('lässt nach einem Treffer weiterschießen und markiert Wasser um versenkte Schiffe', () => {
    let s = shoot(ready(), 'a', 80)!.state;
    expect(s).toMatchObject({ turn: 0, last: { hit: true, sunk: null } });
    s = shoot(s, 'a', 81)!.state;
    expect(s.last).toEqual({ by: 'a', at: 81, hit: true, sunk: 2 });
    expect(ships.view(s, 'a').seas[1].shots.slice().sort((x, y) => x - y)).toEqual([70, 71, 72, 80, 81, 82, 90, 91, 92]);
    expect(shoot(s, 'a', 70)).toBeNull();
    s = shoot(s, 'a', 99)!.state;
    expect(s.turn).toBe(1);
    expect(shoot(s, 'a', 98)).toBeNull();
  });
  it('verrät Schiffe nie vor dem Ende, auch nicht Zuschauern', () => {
    let s = ready();
    expect(ships.view(s, 'a').seas.map((x) => x.ships !== null)).toEqual([true, false]);
    expect(ships.view(s, 'zuschauer').seas.map((x) => x.ships)).toEqual([null, null]);
    for (const at of fleet.flatMap((x) => shipCells(x)!)) s = shoot(s, 'a', at)!.state;
    expect(s.result).toEqual({ winner: 'a', reason: 'sunk' });
    expect(ships.view(s, 'b').seas[0].ships).toEqual(fleet);
  });
});

it('spielt ganze Zufallspartien bis zum Ende', () => {
  const random = rng(3);
  for (let n = 0; n < 40; n++) {
    let s = checkers.start({ white: 'a', black: 'b' }, ctx)!.state;
    for (let i = 0; !s.result; i++) {
      expect(i).toBeLessThan(2000);
      const moves = legalMoves(s.board, s.turn, s.chain);
      const { from, to } = moves[random(moves.length)]!;
      s = checkers.move(s, s[s.turn], { type: 'move', from, to }, ctx)!.state;
    }
  }
  for (const game of [connect, tictactoe] as GameModule<LinesState, { type: 'place'; at: number }, typeof pair, unknown>[]) {
    let s = game.start(pair, ctx)!.state;
    for (let i = 0; !s.result; i++) {
      expect(i).toBeLessThan(5000);
      s = game.move(s, s.turn ? 'b' : 'a', { type: 'place', at: random(s.cells.length) }, ctx)?.state ?? s;
    }
  }
});
