import { describe, expect, it } from 'vitest';
import { swissAdvice, swissLimit } from 'shared';
import { editable, joinKnockout, knockout, knockoutTable, openTable, settleKnockout, settleSwiss, swissRound, swissTable, type Match } from './tournament.ts';

const people = (n: number) => Array.from({ length: n }, (_, i) => `p${i}`);
/** Wiederholbarer Zufall. */
const dice = (seed: number) => (max: number) => (seed = (seed * 48_271) % 2_147_483_647) % max;
const win = (m: Match, winner: string | null) => (m.result = { winner, how: 'played' });
const none = new Set<string>();
const idle = () => false;

describe('K.-o.-Baum', () => {
  it('führt jede Zahl von Personen zu genau einem Sieg, Freilose nur in der ersten Runde', () => {
    for (let n = 2; n <= 32; n++) {
      const rounds = knockout(people(n), dice(n + 1));
      const size = rounds[0]!.length * 2;
      expect(rounds[0]!.filter((m) => m.result?.how === 'bye')).toHaveLength(size - n);
      expect(rounds[0]!.every((m) => m.a)).toBe(true);
      let played = 0;
      for (let open; (open = rounds.flat().find((m) => m.a && m.b && !m.result)); played++) {
        win(open, played % 2 ? open.a : open.b);
        settleKnockout(rounds, none);
      }
      expect(played).toBe(n - 1);
      const table = knockoutTable(people(n), rounds);
      expect(table.filter((r) => r.place === 1)).toHaveLength(1);
      expect(table.every((r) => r.place !== null)).toBe(true);
      expect(table.filter((r) => r.place === 2)).toHaveLength(1);
    }
  });

  it('lässt Nachzügler ein Freilos nehmen, bis die Person daraus weitergespielt hat', () => {
    const rounds = knockout(people(3), dice(5));
    const final = rounds[1]![0]!;
    expect(joinKnockout(rounds, 'x', (m) => m === final)).toBe(false);
    expect(joinKnockout(rounds, 'neu', idle)).toBe(true);
    expect(rounds[0]!.every((m) => m.a && m.b && !m.result)).toBe(true);
    expect([final.a, final.b]).toEqual([null, null]);
    expect(joinKnockout(rounds, 'noch', idle)).toBe(false);
    expect(joinKnockout(knockout(people(2), dice(1)), 'x', idle)).toBe(false);
  });

  it('wertet Aussteiger kampflos, auch wenn der Gegner noch nicht feststeht', () => {
    const rounds = knockout(people(4), dice(9));
    const [first, second] = rounds[0]!;
    win(first!, first!.a);
    settleKnockout(rounds, none);
    settleKnockout(rounds, new Set([first!.a!]));
    expect(rounds[1]![0]!.result).toBeNull();
    win(second!, second!.b);
    settleKnockout(rounds, new Set([first!.a!]));
    expect(rounds[1]![0]!.result).toEqual({ winner: second!.b, how: 'forfeit' });
  });

  it('erlaubt Korrekturen nur, solange danach nichts gespielt ist', () => {
    const rounds = knockout(people(4), dice(3));
    const [m, n] = rounds[0]!;
    win(m!, m!.a);
    win(n!, n!.a);
    settleKnockout(rounds, none);
    const final = rounds[1]![0]!;
    expect(editable('knockout', rounds, m!, idle)).toBe(true);
    expect(editable('knockout', rounds, m!, (x) => x === final)).toBe(false);
    win(m!, m!.b);
    settleKnockout(rounds, none);
    expect(final.a).toBe(m!.b);
    win(final, final.a);
    expect(editable('knockout', rounds, m!, idle)).toBe(false);
    expect(editable('knockout', rounds, final, idle)).toBe(true);
  });
});

describe('Schweizer System', () => {
  it('paart nie zweimal dieselben, gibt niemandem zwei Freilose und schafft alle erlaubten Runden', () => {
    for (let n = 3; n <= 32; n++) {
      const random = dice(n * 7 + 1);
      const ids = people(n);
      const rounds: Match[][] = [];
      // Volle Länge ist bei kleinen Feldern nicht immer möglich, die empfohlene aber immer.
      for (let r = 0; r < swissAdvice(n); r++) {
        const round = swissRound(ids, rounds, random);
        expect(round, `${n} Personen, Runde ${r + 1}`).not.toBeNull();
        round!.filter((m) => !m.result).forEach((m) => win(m, [m.a, m.b, null][random(3)]!));
        expect(round!.flatMap((m) => [m.a, m.b]).filter(Boolean).sort()).toEqual([...ids].sort());
        rounds.push(round!);
      }
      const pairs = rounds.flat().filter((m) => m.b).map((m) => [m.a, m.b].sort().join());
      expect(new Set(pairs).size).toBe(pairs.length);
      const byes = rounds.flat().filter((m) => !m.b).map((m) => m.a);
      expect(new Set(byes).size).toBe(byes.length);
      // Jede Partie verteilt genau einen Punkt, ein Freilos auch.
      expect(swissTable(ids, rounds).reduce((sum, r) => sum + r.points, 0)).toBe(rounds.flat().length);
    }
  });

  it('sagt, wenn es keine neue Paarung mehr gibt', () => {
    const rounds: Match[][] = [];
    for (let r = 0; r < 3; r++) {
      const round = swissRound(people(4), rounds, dice(r + 2))!;
      round.forEach((m) => win(m, m.a));
      rounds.push(round);
    }
    expect(swissLimit(4)).toBe(3);
    expect(swissRound(people(4), rounds, dice(1))).toBeNull();
  });

  it('rechnet Punkte, Buchholz und Sonneborn-Berger und teilt Plätze bei völligem Gleichstand', () => {
    const m = (id: string, a: string, b: string | null, winner: string | null): Match => ({ id, a, b, draws: 0, result: { winner, how: b ? 'played' : 'bye' } });
    const rounds = [[m('1-1', 'a', 'b', 'a'), m('1-2', 'c', 'd', null)], [m('2-1', 'a', 'c', 'a'), m('2-2', 'b', 'd', 'b')]];
    const table = swissTable(['a', 'b', 'c', 'd'], rounds);
    // a: 2 Punkte, Gegner b (1) und c (0,5).
    expect(table[0]).toMatchObject({ id: 'a', place: 1, points: 2, buchholz: 1.5, berger: 1.5 });
    expect(table[1]).toMatchObject({ id: 'b', place: 2, points: 1, buchholz: 2.5, berger: 0.5 });
    expect(table[2]).toMatchObject({ id: 'c', place: 3, points: 0.5, buchholz: 2.5, berger: 0.25 });
    expect(table[3]).toMatchObject({ id: 'd', place: 4, points: 0.5, buchholz: 1.5 });
    const even = swissTable(['a', 'b', 'c'], [[m('1-1', 'a', 'b', null), m('1-2', 'c', null, 'c')]]);
    expect(even.map((r) => [r.id, r.place])).toEqual([['c', 1], ['a', 2], ['b', 2]]);
    expect(swissTable(['a', 'b'], []).every((r) => r.place === null)).toBe(true);
  });

  it('gibt beim Aussteigen dem Gegner den Punkt', () => {
    const round = swissRound(people(4), [], dice(4))!;
    settleSwiss([round], new Set([round[0]!.a!]));
    expect(round[0]!.result).toEqual({ winner: round[0]!.b, how: 'forfeit' });
    expect(round[1]!.result).toBeNull();
  });
});

it('ordnet offene Abende nach Siegen, dann nach weniger Spielen', () => {
  const games = [{ players: ['a', 'b', 'c'], winners: ['a'] }, { players: ['a', 'b'], winners: ['b'] }, { players: ['a', 'c'], winners: [] }];
  expect(openTable(['a', 'b', 'c'], games).map((r) => [r.id, r.place, r.won, r.played])).toEqual([['b', 1, 1, 2], ['a', 2, 1, 3], ['c', 3, 0, 2]]);
});
