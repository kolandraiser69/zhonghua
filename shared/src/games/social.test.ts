import { describe, expect, it } from 'vitest';
import { FORTUNE_MS, SKETCH_FILLS, SKETCH_OWN } from '../party.ts';
import { city, GRACE_MS, LAST_CALL_MS, type CityState } from './city.ts';
import { fortune } from './fortune.ts';
import type { Ctx } from './module.ts';
import { nearly, PICK_MS, REVEAL_MS, sketch } from './sketch.ts';
import { rng, table } from './testing.ts';
import { whoami, type WhoamiState } from './whoami.ts';

const people = (ids: string, now = 0, away = ''): Ctx => {
  const ctx = table(Object.fromEntries([...ids].map((id) => [id, 0])), rng(3), now);
  return { ...ctx, seats: ctx.seats.map((s, i) => ({ ...s, host: i === 0, connected: !away.includes(s.id) })) };
};

describe('Glücksrad', () => {
  const start = () => fortune.start({ entries: ['x', 'y', 'z'] }, people('ab'))!.state;
  it('prüft die Einträge', () => {
    expect(fortune.parseOptions({ entries: ['a', '  b '] })).toEqual({ entries: ['a', 'b'] });
    for (const entries of [['a'], ['a', ' '], Array(25).fill('a'), ['a', 3], 'ab']) expect(fortune.parseOptions({ entries })).toBeNull();
  });
  it('dreht nicht doppelt, nur der Host ändert das Rad', () => {
    let s = fortune.move(start(), 'b', { type: 'spin' }, people('ab', 100))!.state;
    expect(fortune.move(s, 'a', { type: 'spin' }, people('ab', 200))).toBeNull();
    const later = people('ab', 100 + FORTUNE_MS);
    expect(fortune.move(s, 'b', { type: 'drop' }, later)).toBeNull();
    const gone = s.entries[s.result!.index];
    s = fortune.move(s, 'a', { type: 'drop' }, later)!.state;
    expect(s.entries).toHaveLength(2);
    expect(s.entries).not.toContain(gone);
    expect(fortune.move({ ...s, result: { index: 0, shift: 0.5, by: 'a' } }, 'a', { type: 'drop' }, later)).toBeNull();
  });
  it('trifft jedes Feld gleich oft', () => {
    const ctx = { ...people('a'), random: rng(9) };
    const hits = [0, 0, 0];
    for (let i = 0; i < 9000; i++) hits[fortune.move(start(), 'a', { type: 'spin' }, ctx)!.state.result!.index]!++;
    for (const n of hits) expect(Math.abs(n - 3000)).toBeLessThan(200);
  });
});

describe('Stadt, Land, Fluss', () => {
  const options = { categories: ['Stadt', 'Land', 'Tier'], rounds: 3, seconds: 60 };
  const start = () => ({ ...city.start(options, people('abc'))!.state, letter: 'B' });
  const check = (sheets: Record<string, string[]>): CityState => {
    let s = start();
    for (const [id, answers] of Object.entries(sheets)) s = city.move(s, id, { type: 'draft', answers }, people('abc'))!.state;
    return city.wake(s, people('abc', 60_000 + GRACE_MS)).state;
  };
  it('zeigt fremde Antworten erst beim Vergleichen', () => {
    const s = city.move(start(), 'a', { type: 'draft', answers: ['Bern', '', ''] }, people('abc'))!.state;
    expect(JSON.stringify(city.view(s, 'b'))).not.toContain('Bern');
    expect(city.view(s, 'a').mine).toEqual(['Bern', '', '']);
  });
  it('gibt den anderen noch kurz Zeit, wenn jemand fertig ist', () => {
    const now = people('abc', 5_000);
    expect(city.move(start(), 'a', { type: 'finish', answers: ['B', 'B', ''] }, now)).toBeNull();
    let s = city.move(start(), 'a', { type: 'finish', answers: ['Bern', 'Belgien', 'Biber'] }, now)!.state;
    expect(s.until).toBe(5_000 + LAST_CALL_MS);
    for (const id of ['b', 'c']) s = city.move(s, id, { type: 'finish', answers: ['Bonn', 'Brasilien', 'Bär'] }, now)!.state;
    expect(s.phase).toBe('check');
  });
  it('zählt 20, 10, 5 und 0', () => {
    const s = check({ a: ['Bern', 'Belgien', 'Bär'], b: ['bern ', 'Österreich', 'Biene'], c: ['Basel', '', ''] });
    const points = Object.fromEntries(city.view(s, 'a').sheets.map((x) => [x.id, x.answers.map((y) => y.points)]));
    expect(points).toEqual({ a: [5, 20, 10], b: [5, 0, 10], c: [10, 0, 0] });
  });
  it('streicht erst, wenn mehr als die Hälfte der anderen zweifelt', () => {
    let s = check({ a: ['Bxyz', '', ''] });
    s = city.move(s, 'b', { type: 'doubt', id: 'a', category: 0 }, people('abc'))!.state;
    expect(city.view(s, 'b').sheets[0]!.answers[0]).toMatchObject({ points: 20, doubts: 1, mine: true });
    s = city.move(s, 'c', { type: 'doubt', id: 'a', category: 0 }, people('abc'))!.state;
    expect(city.view(s, 'b').sheets[0]!.answers[0]!.points).toBe(0);
    expect(city.move(s, 'a', { type: 'doubt', id: 'a', category: 0 }, people('abc'))).toBeNull();
    s = city.move(s, 'c', { type: 'doubt', id: 'a', category: 0 }, people('abc'))!.state;
    expect(city.view(s, 'b').sheets[0]!.answers[0]!.points).toBe(20);
  });
  it('spielt bis zum Ende, nie zweimal derselbe Buchstabe', () => {
    let s = start();
    for (let i = 0; i < 3; i++) {
      s = city.wake(s, people('abc', s.until! + GRACE_MS)).state;
      expect(city.move(s, 'b', { type: 'next' }, people('abc'))).toBeNull();
      s = city.move(s, 'a', { type: 'next' }, people('abc'))!.state;
    }
    expect(s.phase).toBe('done');
    expect(new Set(s.used).size).toBe(3);
  });
});

describe('Wer bin ich', () => {
  const start = () => {
    let s = whoami.start({}, people('abc'))!.state;
    for (const { id } of s.seats) s = whoami.move(s, id, { type: 'write', text: `Figur ${id}` }, people('abc'))!.state;
    return s;
  };
  const asker = (s: WhoamiState) => whoami.view(s, 'a').turn!;
  it('verteilt an die nächste Person und verrät den eigenen Namen nicht', () => {
    const s = start();
    expect(s.phase).toBe('play');
    for (const { id, name } of s.seats) {
      expect(name).not.toBe(`Figur ${id}`);
      expect(JSON.stringify(whoami.view(s, id))).not.toContain(name!);
      expect(whoami.view(s, id).seats.filter((x) => x.name)).toHaveLength(2);
    }
  });
  it('lässt nach Ja weiterfragen und nach Nein wechseln', () => {
    let s = start();
    const id = asker(s);
    const others = 'abc'.replace(id, '');
    const answer = (yes: boolean) => {
      s = whoami.move(s, id, { type: 'ask', text: 'Lebe ich noch?' }, people('abc'))!.state;
      expect(whoami.move(s, id, { type: 'answer', yes: true }, people('abc'))).toBeNull();
      for (const o of others) if (s.question) s = whoami.move(s, o, { type: 'answer', yes }, people('abc'))!.state;
    };
    answer(true);
    expect(asker(s)).toBe(id);
    answer(false);
    expect(asker(s)).not.toBe(id);
    expect(whoami.view(s, id).notes).toHaveLength(2);
  });
  it('erkennt den Namen selbst und endet bei einer übrigen Person', () => {
    let s = start();
    for (let i = 0; i < 2; i++) {
      const id = asker(s);
      const { name } = s.seats.find((x) => x.id === id)!;
      s = whoami.move(s, id, { type: 'guess', text: name!.toUpperCase() }, people('abc'))!.state;
      expect(s.last).toMatchObject({ id, yes: true });
    }
    expect(s.phase).toBe('done');
  });
  it('wartet nicht auf Getrennte und läuft weiter, wenn jemand geht', () => {
    let s = start();
    const id = asker(s);
    const [x, y] = 'abc'.replace(id, '');
    s = whoami.move(s, id, { type: 'ask', text: '' }, people('abc'))!.state;
    s = whoami.move(s, x!, { type: 'answer', yes: false }, people('abc', 0, y))!.state;
    expect(asker(s)).not.toBe(id);
    expect(whoami.sync(s, people(`${id}${x}`)).state.phase).toBe('play');
    expect(whoami.sync(s, people(id)).state.phase).toBe('done');
  });
});

describe('Kritzeln', () => {
  const options = { language: 'de', rounds: 1, seconds: 60 } as const;
  const draw = () => {
    const s = sketch.start(options, people('abc'))!.state;
    return sketch.move(s, 'a', { type: 'pick', choice: 1 }, people('abc'))!.state;
  };
  it('zeigt Auswahl und Wort nur der zeichnenden Person', () => {
    const s = sketch.start(options, people('abc'))!.state;
    expect(sketch.view(s, 'a').choices).toHaveLength(3);
    expect(sketch.view(s, 'b').choices).toBeNull();
    const d = draw();
    expect(sketch.view(d, 'a').word).toBe(d.word);
    expect(sketch.view(d, 'b').word).toMatch(/^[_ ]+$/);
    expect(JSON.stringify(sketch.view(d, 'b'))).not.toContain(d.word);
  });
  it('sammelt Striche, nimmt sie zurück und begrenzt das Bild', () => {
    let s = draw();
    const ink = (fresh: boolean, p = [1, 2, 3, 4]) => ({ type: 'ink', fresh, stroke: { c: 0, w: 0, p } }) as const;
    expect(sketch.move(s, 'b', ink(true), people('abc'))).toBeNull();
    for (const fresh of [true, false, true]) s = sketch.move(s, 'a', ink(fresh), people('abc'))!.state;
    expect(s.ink.map((x) => x.p.length)).toEqual([8, 4]);
    s = sketch.move(s, 'a', { type: 'undo' }, people('abc'))!.state;
    expect(s).toMatchObject({ size: 8 });
    expect(sketch.move({ ...s, size: 15_999 }, 'a', ink(false), people('abc'))).toBeNull();
    for (const p of [[1], [1, 2, 3], [1001, 0], [0, 751], [-1, 0], [0.5, 1], []]) expect(sketch.parseMove(ink(true, p))).toBeNull();
    expect(sketch.relay!(ink(true))).toEqual(ink(true));
    expect(sketch.relay!({ type: 'guess', text: 'x' })).toBeNull();
  });
  it('nimmt eigene Farben und begrenzt Füllungen', () => {
    const ink = (c: number, fresh: boolean, p: number[], f?: true) => ({ type: 'ink', fresh, stroke: { c, w: 0, p, ...(f ? { f } : {}) } }) as const;
    for (const c of [SKETCH_OWN, SKETCH_OWN + 0x7ec8e3, 2 * SKETCH_OWN - 1]) expect(sketch.parseMove(ink(c, true, [1, 2]))).toEqual(ink(c, true, [1, 2]));
    for (const c of [7, -1, SKETCH_OWN - 1, 2 * SKETCH_OWN, SKETCH_OWN + 0.5]) expect(sketch.parseMove(ink(c, true, [1, 2]))).toBeNull();
    expect(sketch.parseMove(ink(1, true, [1, 2, 3, 4], true))).toBeNull();
    let s = sketch.move(draw(), 'a', ink(1, true, [1, 2], true), people('abc'))!.state;
    // Eine Füllung steht für sich: nichts verlängert sie, und sie verlängert nichts.
    expect(sketch.move(s, 'a', ink(1, false, [3, 4]), people('abc'))).toBeNull();
    expect(sketch.move(s, 'a', ink(1, false, [3, 4], true), people('abc'))).toBeNull();
    for (let i = 1; i < SKETCH_FILLS; i++) s = sketch.move(s, 'a', ink(1, true, [1, 2], true), people('abc'))!.state;
    expect(sketch.move(s, 'a', ink(1, true, [1, 2], true), people('abc'))).toBeNull();
    expect(sketch.move(s, 'a', ink(1, true, [1, 2]), people('abc'))).not.toBeNull();
  });
  it('gibt früh mehr Punkte und verrät richtige Tipps nicht im Verlauf', () => {
    let s = draw();
    s = sketch.move(s, 'b', { type: 'guess', text: s.word.toUpperCase() }, people('abc', 1_000))!.state;
    expect(s.seats[1]).toMatchObject({ solved: true, gained: 100 });
    expect(s.chat.at(-1)).toMatchObject({ id: 'b', text: null });
    expect(JSON.stringify(sketch.view(s, 'c'))).not.toMatch(new RegExp(s.word, 'i'));
    expect(sketch.move(s, 'b', { type: 'guess', text: 'x' }, people('abc'))).toBeNull();
    s = sketch.move(s, 'c', { type: 'guess', text: s.word }, people('abc', 50_000))!.state;
    expect(s.phase).toBe('reveal');
    expect(s.seats[0]!.gained).toBe(Math.round((100 + s.seats[2]!.gained) / 2));
  });
  it('erkennt fast richtige Tipps', () => {
    expect(nearly('Schlnge', 'Schlange')).toBe(true);
    expect(nearly('Schalnge', 'Schlange')).toBe(true);
    expect(nearly('Schnecke', 'Schlange')).toBe(false);
    expect(nearly('Hud', 'Hund')).toBe(true);
    expect(nearly('Ei', 'Hai')).toBe(false);
  });
  it('läuft von selbst durch alle Personen und Tipps', () => {
    let s = sketch.start(options, people('abc'))!.state;
    const drew = new Set<string>();
    let hints = 0;
    for (let i = 0; i < 40 && s.phase !== 'done'; i++) {
      const at = sketch.wakeAt(s)!;
      drew.add(s.drawer);
      const next = sketch.wake(s, people('abc', at)).state;
      if (next.phase === 'draw' && s.phase === 'draw') hints++;
      expect(sketch.wakeAt(next) === null || sketch.wakeAt(next)! > at).toBe(true);
      s = next;
    }
    expect(s.phase).toBe('done');
    expect(drew.size).toBe(3);
    expect(hints).toBeGreaterThan(0);
    expect(PICK_MS + REVEAL_MS).toBeLessThan(60_000);
  });
});
