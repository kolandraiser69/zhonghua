import { describe, expect, it } from 'vitest';
import type { Ctx } from './module.ts';
import { givesAway, songspy, type SongspyState } from './songspy.ts';
import { rng } from './testing.ts';
import { word } from './words.ts';

const people = (ids = 'abc'): Ctx => ({ now: 0, random: rng(3), seats: [...ids].map((id, i) => ({ id, role: 'player', connected: true, chips: 1000, host: i === 0 })) });
const start = (perPerson = 2): SongspyState => ({ ...songspy.start({ language: 'de', perPerson }, people())!.state, impostor: 'b' });
const go = (s: SongspyState, id: string, move: unknown) => songspy.move(s, id, songspy.parseMove(move)!, people())?.state ?? null;
const song = (n: string, title = `Lied ${n}`) => ({ type: 'add', video: `video_${n}`.padEnd(11, '0'), title });
function lap(s: SongspyState, n: number): SongspyState {
  for (const id of 'abc') s = go(s, id, song(`${id}${n}`))!;
  for (let i = 0; i < 3; i++) s = go(s, 'a', { type: 'next' })!;
  return s;
}

describe('Songpostor', () => {
  it('braucht 3 Personen', () => {
    expect(songspy.start({ language: 'de', perPerson: 1 }, people('ab'))).toBeNull();
    expect(songspy.parseOptions({ language: 'de', perPerson: 3 })).toBeNull();
    expect(songspy.parseMove({ type: 'add', video: 'https://x', title: '' })).toBeNull();
  });

  it('hält Songs geheim, bis sie laufen', () => {
    let s = go(start(), 'a', song('a1'))!;
    expect(songspy.view(s, 'a').mine?.title).toBe('Lied a1');
    expect(JSON.stringify(songspy.view(s, 'b'))).not.toContain('Lied a1');
    expect(songspy.view(s, 'b').seats.find((x) => x.id === 'a')).toMatchObject({ ready: true, songs: [] });
    expect(go(s, 'a', song('a2'))).toBeNull();
    s = go(go(s, 'a', { type: 'remove' })!, 'a', song('a2'))!;
    s = go(go(s, 'b', song('b1'))!, 'c', song('c1'))!;
    const view = songspy.view(s, 'b');
    expect(view).toMatchObject({ phase: 'play', playing: { number: 1, of: 3 } });
    expect(view.seats.flatMap((x) => x.songs)).toHaveLength(1);
    expect(go(s, 'b', { type: 'next' })).toBeNull();
  });

  it('lehnt verräterische Titel nur bei der Gruppe ab', () => {
    const s = start();
    const title = `Mein ${word(s.row, 'de')} und ich`;
    expect(go(s, 'a', song('a1', title))).toBeNull();
    expect(go(s, 'b', song('b1', title))).not.toBeNull();
    expect(givesAway('Heidelberg', 'Ei')).toBe(false);
    expect(givesAway('Das Ei ist da', 'Ei')).toBe(true);
    expect(givesAway('Lokomotiven (Live)', 'Loko\u00ADmotive')).toBe(true);
    expect(givesAway('我的猫咪', '猫')).toBe(true);
  });

  it('spielt alle Durchgänge, stimmt ab und lässt den Impostor raten', () => {
    let s = lap(start(), 1);
    expect(s).toMatchObject({ phase: 'submit', lap: 2 });
    // Schon gelaufene Songs gehen nicht noch einmal.
    expect(go(s, 'a', song('c1'))).toBeNull();
    s = lap(s, 2);
    expect(s.phase).toBe('vote');
    s = go(go(go(s, 'a', { type: 'vote', id: 'b' })!, 'b', { type: 'vote', id: 'a' })!, 'c', { type: 'vote', id: 'b' })!;
    expect(songspy.view(s, 'b').choices).toHaveLength(8);
    expect(songspy.view(s, 'a').choices).toBeNull();
    const wrong = s.choices.findIndex((r) => r !== s.row);
    s = go(s, 'b', { type: 'guess', choice: wrong })!;
    expect(s.result).toBe('found');
    expect(s.seats.map((x) => x.points)).toEqual([1, 0, 1]);
    const next = go(s, 'c', { type: 'next' })!;
    expect(next).toMatchObject({ phase: 'submit', round: 2, lap: 1 });
    expect(next.seats.map((x) => x.points)).toEqual([1, 0, 1]);
  });

  it('macht weiter, wenn jemand geht', () => {
    const four = people('abcd');
    let s: SongspyState = { ...songspy.start({ language: 'de', perPerson: 1 }, four)!.state, impostor: 'b' };
    for (const id of 'abc') s = go(s, id, song(id))!;
    s = songspy.sync(s, people('abc')).state;
    expect(s.phase).toBe('play');
    s = { ...songspy.start({ language: 'de', perPerson: 1 }, four)!.state, impostor: 'b' };
    for (const id of 'abcd') s = go(s, id, song(id))!;
    s = { ...s, queue: ['d', 'a', 'b', 'c'], seats: s.seats.map((x) => ({ ...x, songs: x.id === 'd' ? [{ video: 'x', title: 'x' }] : [], next: x.id === 'd' ? null : { video: x.id, title: x.id } })) };
    s = songspy.sync(s, people('abc')).state;
    expect(songspy.view(s, 'a').playing).toMatchObject({ by: 'a', number: 1, of: 3 });
    expect(songspy.sync(s, people('ac')).state.result).toBe('left');
  });
});
