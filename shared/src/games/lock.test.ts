import { describe, expect, it } from 'vitest';
import { LOCK_REST_MS, markWord } from '../lock.ts';
import { dayOf, lock, nextDay, type LockState } from './lock.ts';
import { ALLOWED, ANSWERS } from './lockwords.ts';
import type { Ctx } from './module.ts';
import { rng, table } from './testing.ts';

const NOON = Date.parse('2027-01-05T12:00:00Z');
const ctx = (ids: string[], more: Partial<Ctx> = {}): Ctx => ({ ...table(Object.fromEntries(ids.map((id) => [id, 0])), rng(3), NOON), ...more });
const race = (word = 'apfel'): LockState => ({ ...lock.start({ mode: 'race', language: 'de' }, ctx(['a', 'b']))!.state, word });
const guess = (s: LockState, id: string, word: string, now = NOON, people = ['a', 'b']) => lock.move(s, id, { type: 'guess', word }, ctx(people, { now }))?.state ?? null;
const must = (s: LockState | null) => s!;

describe('Wortlisten', () => {
  it('enthalten nur Wörter mit fünf Buchstaben, jede Lösung darf man auch eingeben', () => {
    for (const language of ['de', 'en'] as const) {
      expect(ANSWERS[language].length).toBeGreaterThan(600);
      expect(new Set(ANSWERS[language]).size).toBe(ANSWERS[language].length);
      for (const w of ANSWERS[language]) expect(ALLOWED[language].has(w), w).toBe(true);
      for (const w of ALLOWED[language]) expect(w).toMatch(/^[a-zäöü]{5}$/);
    }
  });
});

describe('Hinweise', () => {
  it('zählen doppelte Buchstaben nur so oft, wie sie vorkommen', () => {
    expect(markWord('apfel', 'apfel')).toEqual([2, 2, 2, 2, 2]);
    expect(markWord('abbey', 'babes')).toEqual([1, 1, 2, 2, 0]);
    expect(markWord('lampe', 'pappe')).toEqual([0, 2, 0, 2, 2]);
    expect(markWord('kanne', 'nonne')).toEqual([0, 0, 2, 2, 2]);
  });
});

describe('Wettrennen', () => {
  it('lehnt Unbekanntes und Wiederholtes ab, ohne einen Versuch zu kosten', () => {
    const s = race();
    expect(guess(s, 'a', 'xxxxx')).toBeNull();
    const next = must(guess(s, 'a', 'birne'));
    expect(guess(next, 'a', 'birne')).toBeNull();
    expect(next.seats[0]!.tries).toEqual(['birne']);
  });

  it('zeigt fremde Wörter und die Lösung erst am Ende', () => {
    const s = must(guess(race(), 'a', 'lampe'));
    const view = lock.view(s, 'b');
    expect(view.word).toBeNull();
    expect(view.seats[0]).toMatchObject({ tries: null, marks: [markWord('apfel', 'lampe')] });
    expect(JSON.stringify(view)).not.toContain('apfel');
  });

  it('gewinnt, wer weniger Versuche braucht, sonst wer schneller war', () => {
    let s = must(guess(race(), 'a', 'lampe'));
    s = must(guess(s, 'a', 'apfel'));
    expect(s.until).toBe(NOON + LOCK_REST_MS);
    const fewer = must(guess(s, 'b', 'apfel', NOON + 5));
    expect(fewer.winners).toEqual(['b']);
    const same = must(guess(must(guess(s, 'b', 'birne', NOON + 5)), 'b', 'apfel', NOON + 9));
    expect(same.winners).toEqual(['a']);
  });

  it('endet nach der Frist, und niemand gewinnt ohne Lösung', () => {
    const s = must(guess(race(), 'a', 'apfel'));
    expect(lock.wake(s, ctx(['a', 'b'], { now: NOON + 10 })).state.phase).toBe('play');
    expect(lock.wake(s, ctx(['a', 'b'], { now: NOON + LOCK_REST_MS })).state).toMatchObject({ phase: 'done', winners: ['a'] });
    let none = race();
    for (const id of ['a', 'b']) for (const w of ['birne', 'lampe', 'blume', 'feder', 'tisch', 'stuhl']) none = must(guess(none, id, w));
    expect(none).toMatchObject({ phase: 'done', winners: [] });
  });

  it('nimmt für die nächste Runde ein neues Wort', () => {
    const s = must(guess(must(guess(race(), 'a', 'apfel')), 'b', 'apfel'));
    const next = lock.move(s, 'b', { type: 'next' }, ctx(['a', 'b']))!.state;
    expect(s.used).not.toContain(next.word);
    expect(next.seats.find((x) => x.id === 'a')!.wins).toBe(1);
  });
});

describe('Tageswort', () => {
  const fixed = (label: string, max: number) => [...label].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % max;
  const daily = (now: number, more: Partial<Ctx> = {}) => lock.start({ mode: 'daily', language: 'de' }, ctx(['a', 'b'], { now, fixed, ...more }))!.state;

  it('ist für alle gleich und wechselt jeden Tag, ohne sich bald zu wiederholen', () => {
    expect(daily(NOON).word).toBe(daily(NOON + 3_600_000).word);
    const words = Array.from({ length: 200 }, (_, i) => daily(NOON + i * 86_400_000).word);
    expect(new Set(words).size).toBe(200);
  });

  it('wechselt um Mitternacht, auch im Sommer und bei der Zeitumstellung', () => {
    for (const at of ['2027-01-05T12:00:00Z', '2027-07-05T21:59:00Z', '2027-07-05T22:01:00Z', '2027-03-28T00:30:00Z', '2027-10-31T00:30:00Z', '2027-12-31T23:30:00Z']) {
      const now = Date.parse(at);
      const next = nextDay(now);
      expect(next).toBeGreaterThan(now);
      expect(dayOf(next - 1)).toBe(dayOf(now));
      expect(dayOf(next)).not.toBe(dayOf(now));
    }
  });

  it('macht weiter, wo man heute aufgehört hat', () => {
    const word = daily(NOON).word;
    const diary = (id: string) => (id === 'a' ? [word] : null);
    const s = daily(NOON, { diary });
    expect(guess(s, 'a', 'birne')).toBeNull();
    expect(lock.view(s, 'a').word).toBe(word);
    expect(lock.view(s, 'b')).toMatchObject({ word: null, phase: 'play' });
    expect(lock.diary!(s)).toEqual({ key: 'de:2027-01-05', tries: { a: [word], b: [] } });
  });

  it('lässt Nachzügler dazu und verrät ihnen und Zuschauern nichts', () => {
    const { word } = daily(NOON);
    let s = must(guess(must(guess(daily(NOON), 'a', word)), 'b', word));
    expect(s).toMatchObject({ phase: 'done', winners: [] });
    expect(lock.view(s, 'zuschauer')).toMatchObject({ word: null, seats: [{ tries: null }, { tries: null }] });
    s = lock.sync(s, ctx(['a', 'b', 'c'])).state;
    expect(s.phase).toBe('play');
    expect(lock.view(s, 'c').word).toBeNull();
    expect(lock.move(s, 'a', { type: 'next' }, ctx(['a', 'b', 'c']))).toBeNull();
    expect(lock.move(s, 'a', { type: 'next' }, ctx(['a', 'b', 'c'], { now: s.nextAt!, fixed }))!.state.day).toBe('2027-01-06');
  });
});
