import { parseSfen } from 'shogiops/sfen';
import { describe, expect, it } from 'vitest';
import type { ShogiMove, ShogiRole } from '../views.ts';
import type { Ctx } from './module.ts';
import { mayDeclare, shogi, type ShogiState } from './shogi.ts';

const ctx: Ctx = {
  now: 0,
  random: () => 0,
  seats: ['s', 'g'].map((id) => ({ id, role: 'player', connected: true, chips: 0 })),
};
const start = () => shogi.start({ sente: 's', gote: 'g' }, ctx)!.state;
const from = (sfen: string): ShogiState => ({
  ...start(),
  sfen,
  history: [{ position: sfen.split(' ').slice(0, 3).join(' '), check: false }],
});
const LETTERS: Record<string, ShogiRole> = { P: 'pawn', G: 'gold', R: 'rook', L: 'lance', N: 'knight', S: 'silver', B: 'bishop' };
const parse = (usi: string): ShogiMove =>
  usi[1] === '*'
    ? { type: 'drop', role: LETTERS[usi[0]!]!, to: usi.slice(2) }
    : { type: 'move', from: usi.slice(0, 2), to: usi.slice(2, 4), promote: usi.endsWith('+') };
const attempt = (s: ShogiState, usi: string) =>
  shogi.move(s, s.sfen.split(' ')[1] === 'b' ? 's' : 'g', parse(usi), ctx)?.state ?? null;
const line = (s: ShogiState, moves: string): ShogiState =>
  moves.split(' ').reduce((state, usi) => {
    const next = attempt(state, usi);
    if (!next) throw new Error(`verboten: ${usi}`);
    return next;
  }, s);

describe('Shogi', () => {
  it('schlägt Steine auf die Hand und setzt sie wieder ein', () => {
    const s = line(start(), '7g7f 3c3d 8h2b+ 3a2b');
    const view = shogi.view(s, 's');
    expect(view.hands).toEqual({ sente: [['bishop', 1]], gote: [['bishop', 1]] });
    expect(view.drops.bishop).toContain('5e');
    expect(shogi.view(s, 'g').drops).toEqual({});
    expect(attempt(s, 'B*5e')).not.toBeNull();
  });
  it('verbietet den Doppelbauern, aber nicht neben einem Tokin', () => {
    expect(attempt(from('4k4/9/9/9/9/9/4P4/9/4K4 b P 1'), 'P*5e')).toBeNull();
    expect(attempt(from('4k4/9/9/9/9/9/4+P4/9/4K4 b P 1'), 'P*5e')).not.toBeNull();
  });
  it('verbietet Matt durch Bauerneinsatz, erlaubt Matt durch andere Steine', () => {
    // König 1a in der Ecke, eigener Springer auf 2a, Turm auf der 2. Linie, Gold auf 1c deckt 1b
    const pawn = from('7nk/9/8G/9/9/9/9/9/K6R1 b PG 1');
    expect(attempt(pawn, 'P*1b')).toBeNull();
    expect(attempt(pawn, 'G*1b')!.result).toEqual({ winner: 's', reason: 'checkmate' });
  });
  it('verbietet Steine ohne spätere Züge und erzwingt die Umwandlung', () => {
    const s = from('4k4/9/9/9/9/9/9/9/4K4 b PLN 1');
    for (const usi of ['P*1a', 'L*1a', 'N*1a', 'N*1b']) expect(attempt(s, usi), usi).toBeNull();
    expect(attempt(s, 'N*1c')).not.toBeNull();
    const edge = from('4k4/8P/9/9/9/9/9/9/4K4 b - 1');
    expect(attempt(edge, '1b1a')).toBeNull();
    expect(attempt(edge, '1b1a+')).not.toBeNull();
    expect(shogi.view(edge, 's').legal['1b']).toEqual([{ to: '1a', promote: 'must' }]);
  });
  it('verbietet, den eigenen König im Schach zu lassen', () => {
    expect(attempt(from('4k4/9/9/9/4r4/9/9/9/4K4 b G 1'), 'G*1e')).toBeNull();
    expect(attempt(from('4k4/9/9/9/4r4/9/9/9/4K4 b G 1'), 'G*5h')).not.toBeNull();
  });
  it('wertet vierfache Wiederholung als unentschieden', () => {
    const loop = '2h3h 8b7b 3h2h 7b8b';
    const three = line(start(), `${loop} ${loop}`);
    expect(three.result).toBeNull();
    expect(line(three, loop).result).toEqual({ winner: null, reason: 'repetition' });
  });
  it('lässt bei Dauerschach die schachbietende Seite verlieren', () => {
    const s = from('8k/9/9/9/9/9/9/9/K6R1 b - 1');
    // Turm bietet abwechselnd auf 1i und 2i Schach, der König weicht hin und her.
    const loop = '2i1i 1a2a 1i2i 2a1a';
    const end = line(line(s, `${loop} ${loop}`), loop);
    expect(end.result).toEqual({ winner: 'g', reason: 'perpetual' });
  });
  it('erlaubt die Ansage des Königseinzugs erst mit genug Punkten', () => {
    const pos = (sfen: string) => parseSfen('standard', sfen).unwrap();
    const zone = 'K+R+B+B5/GGGGSSS2/9/9/9/9/9/9/8k b';
    expect(mayDeclare(pos(`${zone} R5P 1`))).toBe(true);
    expect(mayDeclare(pos(`${zone} P 1`))).toBe(false);
    expect(mayDeclare(pos('9/9/9/K+R+B+B5/GGGGSSS2/9/9/9/8k b R9P 1'))).toBe(false);
  });
  it('regelt Aufgabe und Revanche mit Seitenwechsel', () => {
    const done = shogi.move(start(), 's', { type: 'resign' }, ctx)!.state;
    expect(done.result).toEqual({ winner: 'g', reason: 'resign' });
    expect(shogi.move(done, 'g', { type: 'rematch' }, ctx)!.state.sente).toBe('g');
  });
});
