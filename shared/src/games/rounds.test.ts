import { describe, expect, it } from 'vitest';
import { FIVES } from '../views.ts';
import { code, markGuess, type CodeState } from './code.ts';
import { fives, points, totals, type FivesState } from './fives.ts';
import { rng, table } from './testing.ts';

const ctx = table({ a: 1000, b: 1000, c: 1000 });

describe('Kombiraten', () => {
  const start = (): CodeState => ({ ...code.start({ length: 4 }, ctx)!.state, secret: [0, 1, 2, 2] });
  const guess = (s: CodeState, id: string, colors: number[]) => code.move(s, id, { type: 'guess', colors }, ctx);

  it('wertet auch doppelte Farben richtig', () => {
    expect(markGuess([0, 1, 2, 2], [0, 1, 2, 2])).toEqual([4, 0]);
    expect(markGuess([0, 1, 2, 2], [2, 2, 0, 1])).toEqual([0, 4]);
    expect(markGuess([0, 1, 2, 2], [2, 2, 2, 2])).toEqual([2, 0]);
    expect(markGuess([0, 0, 1, 1], [1, 0, 0, 3])).toEqual([1, 2]);
  });
  it('lässt andere bis zur selben Zahl von Versuchen gleichziehen', () => {
    let s = guess(start(), 'a', [5, 5, 5, 5])!.state;
    s = guess(s, 'a', [0, 1, 2, 2])!.state;
    expect(guess(s, 'a', [0, 1, 2, 2])).toBeNull();
    s = guess(s, 'b', [0, 1, 2, 2])!.state;
    // Mit einem Versuch gelöst. Alle anderen sind damit durch, außer c mit dem ersten.
    expect(s.phase).toBe('play');
    s = guess(s, 'c', [0, 1, 2, 2])!.state;
    expect(s).toMatchObject({ phase: 'done', winners: ['b', 'c'] });
    expect(s.seats.map((x) => x.wins)).toEqual([0, 1, 1]);
    expect(code.move(s, 'a', { type: 'next' }, ctx)!.state).toMatchObject({ round: 2, phase: 'play' });
  });
  it('verrät weder den Code noch fremde Farben', () => {
    const s = guess(start(), 'a', [0, 1, 5, 5])!.state;
    const seen = code.view(s, 'b');
    expect(seen.secret).toBeNull();
    expect(seen.seats[0]).toMatchObject({ tries: null, marks: [[2, 0]] });
    expect(code.view(s, 'a').seats[0]!.tries).toEqual([[0, 1, 5, 5]]);
  });
  it('endet nach zehn Versuchen ohne Sieger, und wer geht, hält niemanden auf', () => {
    let s = start();
    for (let i = 0; i < 10; i++) for (const id of ['a', 'b']) s = guess(s, id, [5, 5, 5, 5])!.state;
    expect(s.phase).toBe('play');
    expect(code.sync(s, table({ a: 0, b: 0 })).state).toMatchObject({ phase: 'done', winners: [] });
  });
  it('lehnt falsche Eingaben ab', () => {
    expect(code.parseMove({ type: 'guess', colors: [0, 1, 2, 6] })).toBeNull();
    expect(guess(start(), 'a', [0, 1, 2])).toBeNull();
    expect(code.parseOptions({ length: 7 })).toBeNull();
  });
});

describe('Fünf Würfel', () => {
  it('zählt jede Kombination', () => {
    const cases: [Parameters<typeof points>[0], number[], number][] = [
      ['threes', [3, 3, 1, 3, 6], 9],
      ['threeKind', [2, 2, 2, 5, 6], 17],
      ['threeKind', [2, 2, 1, 5, 6], 0],
      ['fourKind', [4, 4, 4, 4, 1], 17],
      ['fullHouse', [2, 2, 3, 3, 3], 25],
      ['fullHouse', [2, 2, 3, 3, 4], 0],
      ['smallRun', [3, 4, 5, 6, 3], 30],
      ['smallRun', [1, 2, 3, 5, 6], 0],
      ['largeRun', [2, 3, 4, 5, 6], 40],
      ['largeRun', [1, 2, 3, 4, 6], 0],
      ['fiveKind', [6, 6, 6, 6, 6], 50],
      ['chance', [1, 2, 3, 4, 6], 16],
    ];
    for (const [kind, dice, want] of cases) expect(points(kind, dice), `${kind} ${dice}`).toBe(want);
  });
  it('gibt 35 Punkte Bonus ab 63 oben', () => {
    const card = { ones: 3, twos: 6, threes: 9, fours: 12, fives: 15, sixes: 18 };
    expect(totals(card)).toEqual({ upper: 63, bonus: 35, total: 98 });
    expect(totals({ ...card, ones: 2 }).bonus).toBe(0);
  });
  it('behält gewählte Würfel, erlaubt drei Würfe und nur freie Felder', () => {
    const roll = (s: FivesState, keep = [false, false, false, false, false]) => fives.move(s, 'a', { type: 'roll', keep }, ctx);
    let s = fives.start({}, ctx)!.state;
    expect(fives.move(s, 'a', { type: 'write', kind: 'chance' }, ctx)).toBeNull();
    expect(fives.move(s, 'b', { type: 'roll', keep: s.kept }, ctx)).toBeNull();
    s = roll(s)!.state;
    const [first, , third] = s.dice;
    s = roll(s, [true, false, true, false, false])!.state;
    expect([s.dice[0], s.dice[2]]).toEqual([first, third]);
    expect(roll(s, [true, true, true, true, true])).toBeNull();
    s = roll(s)!.state;
    expect(roll(s)).toBeNull();
    s = fives.move(s, 'a', { type: 'write', kind: 'chance' }, ctx)!.state;
    expect(s).toMatchObject({ turn: 1, rolls: 0, dice: [], last: { id: 'a', kind: 'chance' } });
  });
  it('gibt den Zug weiter, wenn die Person am Zug geht', () => {
    const s = fives.move(fives.start({}, ctx)!.state, 'a', { type: 'roll', keep: Array<boolean>(5).fill(false) }, ctx)!.state;
    const next = fives.sync(s, table({ b: 0, c: 0 })).state;
    expect(next.seats[next.turn]!.id).toBe('b');
    expect(next.rolls).toBe(0);
    // Geht jemand anderes, bleibt der Wurf liegen.
    expect(fives.sync(s, table({ a: 0, c: 0 })).state).toMatchObject({ turn: 0, dice: s.dice });
  });
  it('endet nach 13 Runden und nennt die beste Person', () => {
    const c = table({ a: 0, b: 0, c: 0 }, rng(9));
    let s = fives.start({}, c)!.state;
    for (let i = 0; s.phase === 'play'; i++) {
      expect(i).toBeLessThan(200);
      const id = s.seats[s.turn]!.id;
      s = fives.move(s, id, { type: 'roll', keep: s.kept }, c)!.state;
      const kind = FIVES.find((k) => s.seats[s.turn]!.card[k] === undefined)!;
      s = fives.move(s, id, { type: 'write', kind }, c)!.state;
    }
    const v = fives.view(s, 'a');
    const best = Math.max(...v.seats.map((x) => x.total));
    expect(v.winners).toEqual(v.seats.filter((x) => x.total === best).map((x) => x.id));
    expect(fives.move(s, 'c', { type: 'next' }, c)!.state.seats.map((x) => x.id)).toEqual(['b', 'c', 'a']);
  });
});
