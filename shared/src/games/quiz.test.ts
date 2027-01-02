import { describe, expect, it } from 'vitest';
import { FLAG_TWINS, isOldFlag, NOW_FLAGS, OLD_FLAG_IDS, yearsOf } from '../flags.ts';
import type { Ctx } from './module.ts';
import { flags, GUESS_SHOW_MS, runes, wrongFlags, type QuizState } from './quiz.ts';
import { RUNE_FACTS } from './runefacts.ts';
import { rng } from './testing.ts';

const random = rng(7);
const people = (ids: string, now = 0, gone = ''): Ctx => ({
  now, random, seal: () => 'geheim', seats: [...ids].map((id, i) => ({ id, role: 'player' as const, connected: !gone.includes(id), chips: 0, host: i === 0 })),
});
const start = (ids = 'ab', options: object = { rounds: 10, seconds: 20, set: 'now' }) => flags.start(flags.parseOptions(options)!, people(ids))!.state;
const pick = (s: QuizState, id: string, choice: number, now = 0, ids = 'ab') => flags.move(s, id, { type: 'pick', choice }, people(ids, now))?.state ?? null;

describe('Daten', () => {
  it('hat für jede Flagge genau einen Eintrag und für jede alte einen Zeitraum', () => {
    expect(new Set(NOW_FLAGS).size).toBe(NOW_FLAGS.length);
    expect(NOW_FLAGS.length).toBe(197);
    for (const id of OLD_FLAG_IDS) expect(yearsOf(id)![1]).toBeGreaterThanOrEqual(yearsOf(id)![0] ?? 0);
    expect(yearsOf('de')).toBeNull();
  });
  it('hat zu jeder Frage vier verschiedene Antworten', () => {
    expect(RUNE_FACTS.length).toBeGreaterThan(130);
    expect(new Set(RUNE_FACTS.map((f) => f.question)).size).toBe(RUNE_FACTS.length);
    for (const f of RUNE_FACTS) {
      expect(f.question).toMatch(/\?$/);
      expect(new Set([f.truth, ...f.wrong]).size, f.question).toBe(4);
      expect([f.truth, ...f.wrong].every((a) => a.length > 0 && a.length < 60)).toBe(true);
    }
  });
});

describe('Flaggenquiz und Runeterra-Quiz', () => {
  it('stellt nie fast gleiche Flaggen zur Wahl und mischt alt nicht mit neu', () => {
    for (const id of [...NOW_FLAGS, ...OLD_FLAG_IDS]) {
      for (let i = 0; i < 8; i++) {
        const all = [id, ...wrongFlags(id, people('a'))];
        expect(new Set(all).size).toBe(4);
        expect(new Set(all.map(isOldFlag)).size).toBe(1);
        expect(FLAG_TWINS.some((pair) => pair.every((t) => all.includes(t)))).toBe(false);
      }
    }
  });
  it('gibt Punkte für richtig und für schnell', () => {
    let s = start();
    s = pick(s, 'a', s.truth, 0)!;
    expect(s.phase).toBe('ask');
    expect(flags.view(s, 'b').truth).toBeNull();
    expect(flags.view(s, 'b').seats[0]).toMatchObject({ ready: true, pick: null, gained: 0 });
    expect(pick(s, 'a', 1)).toBeNull();
    s = pick(s, 'b', s.truth, 10_000)!;
    expect(s.phase).toBe('reveal');
    expect(s.seats.map((x) => x.points)).toEqual([150, 125]);
    expect(pick(s, 'b', 0)).toBeNull();
  });
  it('löst nach Ablauf auf und geht von selbst weiter bis zum Ende', () => {
    let s = start('ab', { rounds: 10, seconds: 10, set: 'old' });
    const seen = new Set<string>();
    for (let i = 0; i < 10; i++) {
      seen.add(s.choices[s.truth]!);
      expect(flags.wake(s, people('ab', flags.wakeAt(s)! - 1)).state).toBe(s);
      s = flags.wake(s, people('ab', flags.wakeAt(s)!)).state;
      expect(s.phase).toBe('reveal');
      const shown = flags.wakeAt(s)!;
      expect(shown - GUESS_SHOW_MS).toBeGreaterThan(0);
      s = flags.wake(s, people('ab', shown)).state;
    }
    expect([...seen].every(isOldFlag)).toBe(true);
    expect(seen.size).toBe(10);
    expect(s.phase).toBe('done');
    expect(flags.wakeAt(s)).toBeNull();
    expect(flags.view(s, 'a').winners).toEqual([]);
  });
  it('lässt nur den Host neu beginnen, erst am Ende, und wartet nicht auf Getrennte', () => {
    let s = start('abc');
    s = pick(s, 'a', s.truth, 0, 'abc')!;
    s = pick(s, 'b', (s.truth + 1) % 4, 0, 'abc')!;
    expect(s.phase).toBe('ask');
    s = flags.sync(s, people('abc', 0, 'c')).state;
    expect(s.phase).toBe('reveal');
    expect(flags.move(s, 'a', { type: 'next' }, people('abc'))).toBeNull();
    s = { ...s, phase: 'done', until: null };
    expect(flags.move(s, 'b', { type: 'next' }, people('abc'))).toBeNull();
    expect(flags.move(s, 'a', { type: 'next' }, people('abc'))!.state).toMatchObject({ game: 2, round: 1 });
  });
  it('mischt bei „alle“ beide Arten', () => {
    let old = 0;
    for (let i = 0; i < 200; i++) {
      const s = start('a', { rounds: 10, seconds: 10, set: 'all' });
      if (isOldFlag(s.choices[s.truth]!)) old++;
    }
    expect(old).toBeGreaterThan(60);
    expect(old).toBeLessThan(140);
  });
  it('verrät bei den Fragen die Antwort erst mit der Auflösung und braucht keine Sammlung', () => {
    expect(runes.parseOptions({ rounds: 10, seconds: 20 })).toEqual({ rounds: 10, seconds: 20, set: null });
    expect(flags.parseOptions({ rounds: 10, seconds: 20 })).toBeNull();
    const s = runes.start({ rounds: 10, seconds: 20, set: null }, people('a'))!.state;
    expect(runes.view(s, 'a')).toMatchObject({ image: null, truth: null });
    expect(RUNE_FACTS.find((f) => f.question === s.question)!.truth).toBe(s.choices[s.truth]);
  });
});
