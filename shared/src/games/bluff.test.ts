import { describe, expect, it } from 'vitest';
import { bluff, LIE_GRACE_MS, PICK_LIE_MS, tellsTruth, type BluffState } from './bluff.ts';
import { memes, photosNeeded, SHOW_MS, VOTE_MS, type MemesState } from './memes.ts';
import type { Ctx } from './module.ts';
import { QUIZ_FACTS } from './quizfacts.ts';
import { rng, table } from './testing.ts';

const people = (ids: string, now = 0, photos: Ctx['photos'] = [], away = ''): Ctx => {
  const ctx = table(Object.fromEntries([...ids].map((id) => [id, 0])), rng(5), now);
  return { ...ctx, photos: photos!, seats: ctx.seats.map((s, i) => ({ ...s, host: i === 0, connected: !away.includes(s.id) })) };
};

describe('Fragen', () => {
  it('sind vollständig, verschieden und kurz genug', () => {
    expect(QUIZ_FACTS.length).toBeGreaterThanOrEqual(80);
    expect(new Set(QUIZ_FACTS.map((f) => f.question)).size).toBe(QUIZ_FACTS.length);
    for (const f of QUIZ_FACTS) {
      expect(f.question.endsWith('?'), f.question).toBe(true);
      expect(f.spare, f.question).toHaveLength(2);
      for (const text of [f.truth, ...f.spare]) expect(text.length > 0 && text.length <= 48, text).toBe(true);
      expect(tellsTruth(f, f.truth), f.question).toBe(true);
      expect(f.keys.some((k) => tellsTruth({ ...f, truth: '' }, k)), f.question).toBe(true);
      for (const text of f.spare) expect(tellsTruth(f, text), `${f.question} ${text}`).toBe(false);
    }
  });
});

describe('Lügenquiz', () => {
  const start = (): BluffState => ({ ...bluff.start({ rounds: 5, seconds: 45 }, people('abc'))!.state, fact: 0 });
  const lie = (s: BluffState, id: string, text: string) => bluff.move(s, id, bluff.parseMove({ type: 'lie', text })!, people('abc'))!.state;
  const written = () => lie(lie(lie(start(), 'a', 'das Hochlandrind'), 'b', 'Das Hochlandrind.'), 'c', 'Nessie');

  it('braucht drei Personen und feste Vorgaben', () => {
    expect(bluff.start({ rounds: 5, seconds: 45 }, people('ab'))).toBeNull();
    expect(bluff.parseOptions({ rounds: 4, seconds: 45 })).toBeNull();
    expect(bluff.parseMove({ type: 'lie', text: ' ?! ' })).toBeNull();
  });
  it('nimmt die richtige Antwort nicht als Lüge an', () => {
    const s = lie(start(), 'a', 'ein einhorn');
    expect(bluff.view(s, 'a')).toMatchObject({ knew: true, lie: null });
    expect(bluff.view(s, 'b').knew).toBe(false);
    expect(bluff.view(lie(s, 'a', 'Nessie'), 'a').lie).toBe('Nessie');
  });
  it('zeigt vor der Auflösung nicht, was stimmt und von wem etwas ist', () => {
    const s = written();
    expect(s.phase).toBe('pick');
    expect(s.choices).toHaveLength(4);
    const view = bluff.view(s, 'c');
    expect(view.choices.every((c) => c.truth === null && c.by.length === 0 && c.picked.length === 0)).toBe(true);
    expect(view.choices.filter((c) => c.own).map((c) => c.text)).toEqual(['Nessie']);
  });
  it('gibt 2 Punkte für die Wahrheit und 1 pro hereingelegter Person', () => {
    let s = written();
    const at = (text: string) => s.choices.findIndex((c) => c.text === text);
    const pick = (id: string, text: string) => (s = bluff.move(s, id, { type: 'pick', choice: at(text) }, people('abc'))!.state);
    expect(bluff.move(s, 'c', { type: 'pick', choice: at('Nessie') }, people('abc'))).toBeNull();
    pick('a', 'Nessie');
    pick('b', 'Das Einhorn');
    pick('c', 'Das Hochlandrind');
    expect(s.phase).toBe('reveal');
    expect(s.seats.map((x) => x.points)).toEqual([1, 3, 1]);
    expect(bluff.move(s, 'b', { type: 'next' }, people('abc'))).toBeNull();
    expect(bluff.move(s, 'a', { type: 'next' }, people('abc'))!.state).toMatchObject({ phase: 'write', round: 2 });
  });
  it('geht nach Ablauf der Zeit weiter und füllt mit Ersatzlügen auf', () => {
    const s = lie(start(), 'a', 'Nessie');
    const late = 45_000 + LIE_GRACE_MS;
    expect(bluff.wake(s, people('abc', late - 1)).state.phase).toBe('write');
    const next = bluff.wake(s, people('abc', late)).state;
    expect(next).toMatchObject({ phase: 'pick', until: late + PICK_LIE_MS });
    expect(next.choices).toHaveLength(4);
    expect(bluff.wake(next, people('abc', late + PICK_LIE_MS + LIE_GRACE_MS)).state.phase).toBe('reveal');
  });
  it('wartet nicht auf Getrennte, auch wenn jemand geht', () => {
    const s = lie(lie(start(), 'a', 'Nessie'), 'b', 'Der Troll');
    expect(bluff.sync(s, people('abc', 0, [], 'c')).state.phase).toBe('pick');
    expect(bluff.sync(s, people('ab')).state.phase).toBe('pick');
  });
  it('stellt keine Frage doppelt', () => {
    let s = start();
    for (let i = 0; i < 4; i++) s = bluff.move({ ...s, phase: 'reveal' }, 'a', { type: 'next' }, people('abc'))!.state;
    expect(new Set(s.used).size).toBe(5);
    const end = bluff.move({ ...s, phase: 'reveal' }, 'a', { type: 'next' }, people('abc'))!.state;
    expect(end.phase).toBe('done');
    const again = bluff.move(end, 'a', { type: 'next' }, people('abc'))!.state;
    expect(new Set(again.used).size).toBe(6);
    expect(bluff.key(again)).not.toBe(bluff.key(start()));
  });
});

describe('Memes', () => {
  const photos = [{ id: 'p1', by: 'a' }, { id: 'p2', by: 'b' }, { id: 'p3', by: 'c' }, { id: 'p4', by: 'c' }];
  const open = () => memes.start({ rounds: 2, seconds: 60, source: 'own' }, people('abc', 0, photos))!.state;
  const run = (s: MemesState, id: string, move: unknown, now = 0) => memes.move(s, id, memes.parseMove(move)!, people('abc', now, photos))?.state ?? null;
  const write = () => run(open(), 'a', { type: 'next' })!;
  const vote = () => ['a', 'b', 'c'].reduce((s, id) => run(s, id, { type: 'caption', text: `Spruch ${id}` })!, write());

  it('beginnt erst mit genug Bildern', () => {
    expect(photosNeeded(2)).toBe(3);
    const few = memes.sync(open(), people('abc', 0, photos.slice(0, 2))).state;
    expect(memes.move(few, 'a', { type: 'next' }, people('abc'))).toBeNull();
    expect(run(open(), 'b', { type: 'next' })).toBeNull();
    expect(memes.takesPhotos!(open())).toBe(true);
    expect(memes.takesPhotos!(write())).toBe(false);
  });
  it('zeigt beim Sammeln nur die eigenen Bilder', () => {
    expect(memes.view(open(), 'a')).toMatchObject({ photos: ['p1'], total: 4 });
    expect(JSON.stringify(memes.view(open(), 'a'))).not.toContain('p2');
  });
  it('gibt allen ein anderes, fremdes und danach ein neues Bild', () => {
    const s = write();
    expect(new Set(s.seats.map((x) => x.photo)).size).toBe(3);
    const second = memes.move({ ...s, phase: 'scores' }, 'a', { type: 'next' }, people('abc', 0, photos))!.state;
    for (const seat of second.seats) expect(new Set(seat.seen).size).toBe(2);
  });
  it('verrät beim Bewerten nicht, von wem das Meme ist', () => {
    const s = vote();
    expect(s.phase).toBe('vote');
    const by = s.shown[0]!.by;
    const other = ['a', 'b', 'c'].find((id) => id !== by)!;
    expect(memes.view(s, other).meme).toMatchObject({ own: false, by: null, score: null });
    expect(memes.view(s, by).meme!.own).toBe(true);
    expect(run(s, by, { type: 'vote', value: 2 })).toBeNull();
    expect(memes.parseMove({ type: 'vote', value: 3 })).toBeNull();
  });
  it('rechnet den Durchschnitt und läuft bis zur Rangliste', () => {
    let s = vote();
    const by = s.shown[0]!.by;
    const [x, y] = ['a', 'b', 'c'].filter((id) => id !== by);
    s = run(run(s, x!, { type: 'vote', value: 2 })!, y!, { type: 'vote', value: 1 })!;
    expect(s).toMatchObject({ phase: 'show', score: 75 });
    expect(memes.view(s, x!).meme!.by).toBe(by);
    let now = SHOW_MS;
    for (let i = 0; i < 2; i++) {
      s = memes.wake(s, people('abc', now, photos)).state;
      expect(s).toMatchObject({ phase: 'vote', at: i + 1 });
      now += VOTE_MS + 2_000;
      s = memes.wake(s, people('abc', now, photos)).state;
      expect(s).toMatchObject({ phase: 'show', score: 0 });
      now += SHOW_MS;
    }
    s = memes.wake(s, people('abc', now, photos)).state;
    expect(s.phase).toBe('scores');
    s = memes.move({ ...s, round: 2 }, 'a', { type: 'next' }, people('abc', now, photos))!.state;
    expect(memes.view(s, 'a')).toMatchObject({ phase: 'done', winners: [by], made: [{ score: 75, by }, { score: 0 }, { score: 0 }] });
    expect(memes.view({ ...s, phase: 'scores', round: 1 }, 'a').made).toHaveLength(3);
    expect(memes.view({ ...s, phase: 'scores', round: 2 }, 'a').made).toHaveLength(0);
    expect(memes.move(s, 'a', { type: 'next' }, people('abc', now, photos))!.state).toMatchObject({ phase: 'collect', game: 2, round: 0 });
  });
  it('nimmt bekannte Vorlagen ohne Hochladen und wiederholt sie auch danach nicht', () => {
    const known = { ...people('abc', 0, photos), memes: Array.from({ length: 9 }, (_, i) => `m-${i}`) };
    let s = memes.start({ rounds: 2, seconds: 60, source: 'known' }, known)!.state;
    expect(s).toMatchObject({ phase: 'write', round: 1 });
    expect(memes.takesPhotos!(s)).toBe(false);
    expect(memes.view(s, 'a')).toMatchObject({ photos: [], missing: false, made: [] });
    s = memes.move({ ...s, phase: 'scores' }, 'a', { type: 'next' }, known)!.state;
    s = memes.move({ ...s, phase: 'done' }, 'a', { type: 'next' }, known)!.state;
    expect(s).toMatchObject({ phase: 'write', game: 2, round: 1, made: [] });
    expect(Object.values(s.uses)).toEqual(Array(9).fill(1));
  });
  it('fragt nach eigenen Bildern, wenn keine Vorlagen da sind', () => {
    const s = memes.start({ rounds: 2, seconds: 60, source: 'known' }, people('abc', 0, photos))!.state;
    expect(memes.view(s, 'a')).toMatchObject({ phase: 'collect', missing: true });
    expect(memes.parseOptions({ rounds: 2, seconds: 60 })).toBeNull();
  });
  it('überspringt, wer nichts schreibt, und bleibt auch ohne Sprüche nicht hängen', () => {
    const s = run(write(), 'a', { type: 'caption', text: 'Nur ich' })!;
    expect(memes.wake(s, people('abc', 62_000, photos)).state.shown).toHaveLength(1);
    expect(memes.wake(write(), people('abc', 62_000, photos)).state.phase).toBe('scores');
    // Wer die einzige andere Person war, ist gegangen: Die Zeit beendet die Bewertung.
    expect(memes.sync(vote(), people('a', 0, photos)).state.phase).toBe('vote');
  });
});
