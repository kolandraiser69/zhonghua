import { describe, expect, it } from 'vitest';
import { chess, type ChessOptions, type ChessState } from './chess.ts';
import type { Ctx } from './module.ts';

const ctx = (now = 0, ids = ['w', 'b']): Ctx => ({
  now,
  random: () => 0,
  seats: ids.map((id) => ({ id, role: 'player', connected: true, chips: 0 })),
});
const start = (o: Partial<ChessOptions> = {}) =>
  chess.start({ white: 'w', black: 'b', minutes: 0, increment: 0, shuffled: false, ...o }, ctx())!.state;
const side = (s: ChessState) => (s.fen.split(' ')[1] === 'w' ? 'w' : 'b');
const go = (s: ChessState, line: string, now = 0): ChessState =>
  line.split(' ').reduce((state, m) => {
    const promotion = m[4] as 'q' | undefined;
    const step = chess.move(
      state,
      side(state),
      { type: 'move', from: m.slice(0, 2), to: m.slice(2, 4), ...(promotion ? { promotion } : {}) },
      ctx(now),
    );
    if (!step) throw new Error(`verboten: ${m}`);
    return step.state;
  }, s);
const from = (fen: string): ChessState => ({ ...start(), fen, seen: [fen.split(' ').slice(0, 4).join(' ')] });

describe('Schach', () => {
  it('erkennt Matt', () => {
    expect(go(start(), 'f2f3 e7e5 g2g4 d8h4').result).toEqual({ winner: 'b', reason: 'checkmate' });
  });
  it('erlaubt En passant, Rochade und Umwandlung', () => {
    expect(go(start(), 'e2e4 a7a6 e4e5 d7d5 e5d6').fen).toMatch(/^rnbqkbnr\/1pp1pppp\/p2P4/);
    expect(go(start(), 'e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 e1g1').fen).toContain('RNBQ1RK1');
    const s = from('8/P6k/8/8/8/8/8/K7 w - - 0 1');
    expect(go(s, 'a7a8n').fen).toMatch(/^N7/);
    expect(chess.move(s, 'w', { type: 'move', from: 'a7', to: 'a8' }, ctx())).toBeNull();
  });
  it('erkennt alle Remisarten', () => {
    expect(go(start(), 'g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1 f6g8').result?.reason).toBe('repetition');
    expect(go(from('7k/8/6K1/8/8/8/8/5Q2 w - - 0 1'), 'f1f7').result?.reason).toBe('stalemate');
    expect(go(from('7k/8/8/8/8/8/6p1/6K1 w - - 0 1'), 'g1g2').result?.reason).toBe('material');
    expect(go(from('7k/8/8/8/8/8/R7/K7 w - - 99 80'), 'a2b2').result?.reason).toBe('fifty');
  });
  it('lässt nur die Person am Zug ziehen und zeigt nur ihr die Züge', () => {
    const s = start();
    expect(chess.move(s, 'b', { type: 'move', from: 'e7', to: 'e5' }, ctx())).toBeNull();
    expect(chess.move(s, 'fremd', { type: 'resign' }, ctx())).toBeNull();
    expect(chess.view(s, 'w').legal.e2).toEqual(['e3', 'e4']);
    expect(chess.view(s, 'b').legal).toEqual({});
  });
  it('regelt Remisangebot und Aufgabe', () => {
    const offered = chess.move(start(), 'w', { type: 'offerDraw' }, ctx())!.state;
    expect(chess.move(offered, 'w', { type: 'acceptDraw' }, ctx())).toBeNull();
    expect(chess.move(offered, 'b', { type: 'acceptDraw' }, ctx())!.state.result?.reason).toBe('agreed');
    expect(go(offered, 'e2e4').drawOffer).toBe('w');
    expect(go(offered, 'e2e4 e7e5').drawOffer).toBeNull();
    const done = chess.move(start(), 'b', { type: 'resign' }, ctx())!.state;
    expect(done.result).toEqual({ winner: 'w', reason: 'resign' });
    expect(chess.move(done, 'w', { type: 'rematch' }, ctx())!.state.white).toBe('b');
  });
  it('führt die Uhr mit Zuschlag und beendet bei Zeitablauf', () => {
    let s = start({ minutes: 5, increment: 3 });
    expect(chess.wakeAt(s)).toBeNull();
    s = go(s, 'e2e4', 1_000);
    s = go(s, 'e7e5', 11_000);
    expect(s.clock).toMatchObject({ w: 300_000, b: 293_000 });
    expect(chess.wakeAt(s)).toBe(311_000);
    expect(chess.wake(s, ctx(310_999)).state.result).toBeNull();
    expect(chess.wake(s, ctx(311_000)).state.result).toEqual({ winner: 'b', reason: 'time' });
  });
  it('gibt der verbliebenen Person den Sieg', () => {
    expect(chess.sync(start(), ctx(0, ['b'])).state.result).toEqual({ winner: 'b', reason: 'left' });
  });
});
