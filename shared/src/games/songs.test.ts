import { describe, expect, it } from 'vitest';
import type { SongsMove } from '../views.ts';
import { parseVideo } from '../youtube.ts';
import type { Ctx } from './module.ts';
import { songs, type SongsState } from './songs.ts';
import { rng } from './testing.ts';

const vid = (n: number) => `video${String(n).padStart(6, '0')}`;
const lobby = (ids: string, more: Partial<Record<string, object>> = {}, random = rng(1)): Ctx => ({
  now: 0,
  random,
  seats: [...ids].map((id, i) => ({
    id,
    role: id === 'z' ? 'spectator' : 'player',
    connected: true,
    chips: 0,
    host: i === 0,
    ...more[id],
  })),
});
const go = (s: SongsState, id: string, move: SongsMove, ctx: Ctx) => songs.move(s, id, move, ctx)?.state ?? null;
const add = (n: number, title = `Song ${n}`): SongsMove => ({ type: 'add', video: vid(n), title });
const NEXT: SongsMove = { type: 'next' };

function filled(ctx: Ctx, count: number): SongsState {
  let s = songs.start({ theme: 'Sommer', perPerson: 16 }, ctx)!.state;
  const players = ctx.seats.filter((x) => x.role === 'player');
  for (let i = 0; i < count; i++) s = go(s, players[i % players.length]!.id, add(i), ctx)!;
  return s;
}
const toVote = (s: SongsState, ctx: Ctx) => go(go(s, 'a', NEXT, ctx)!, 'a', NEXT, ctx)!;

describe('YouTube-Links', () => {
  it('erkennt übliche Formen', () => {
    for (const link of [
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      'https://www.youtube.com/watch?list=PL1&v=dQw4w9WgXcQ&t=30s',
      'youtu.be/dQw4w9WgXcQ?si=abc',
      ' https://m.youtube.com/shorts/dQw4w9WgXcQ ',
      'https://music.youtube.com/watch?v=dQw4w9WgXcQ&feature=share',
      'https://youtube.com/live/dQw4w9WgXcQ?x=1',
    ])
      expect(parseVideo(link), link).toBe('dQw4w9WgXcQ');
  });
  it('lehnt anderes ab', () => {
    for (const link of [
      '',
      'dQw4w9WgXcQ',
      'https://evil.com/watch?v=dQw4w9WgXcQ',
      'https://youtube.com.evil.com/watch?v=dQw4w9WgXcQ',
      'https://evil.com/?youtu.be/dQw4w9WgXcQ',
      'javascript:alert(1)//youtu.be/dQw4w9WgXcQ',
      'https://youtu.be/dQw4w9WgXcQextra',
      'https://www.youtube.com/playlist?list=PL1',
    ])
      expect(parseVideo(link), link).toBeNull();
  });
});

describe('Songbattle', () => {
  it('prüft Thema, Anzahl und Eingaben', () => {
    expect(songs.parseOptions({ theme: '  ', perPerson: 1 })).toBeNull();
    for (const perPerson of [0, 17, 1.5]) expect(songs.parseOptions({ theme: 'x', perPerson })).toBeNull();
    expect(songs.parseOptions({ theme: 'x', perPerson: 16 })).toMatchObject({ perPerson: 16 });
    expect(songs.parseOptions({ theme: ` a${'b'.repeat(99)}`, perPerson: 2 })!.theme).toHaveLength(60);
    expect(songs.parseMove({ type: 'add', video: '"><script>a', title: 'x' })).toBeNull();
    expect(songs.parseMove({ type: 'add', video: vid(1), title: ' ' })).toMatchObject({ title: `youtu.be/${vid(1)}` });
    expect(songs.parseMove({ type: 'vote', choice: 2 })).toBeNull();
    expect(songs.start({ theme: 'x', perPerson: 1 }, lobby('az'))).toBeNull();
    // Zu zweit dürfte niemand abstimmen.
    expect(songs.start({ theme: 'x', perPerson: 1 }, lobby('ab'))).toBeNull();
  });

  it('nimmt Songs an, begrenzt und hält sie geheim', () => {
    const ctx = lobby('abz');
    let s = songs.start({ theme: 'x', perPerson: 1 }, ctx)!.state;
    expect(go(s, 'z', add(1), ctx)).toBeNull();
    s = go(s, 'b', add(1, 'Geheim'), ctx)!;
    expect(songs.key(s)).toBe(songs.key(songs.start({ theme: 'x', perPerson: 1 }, ctx)!.state));
    expect(go(s, 'b', add(2), ctx)).toBeNull();
    expect(go(s, 'a', NEXT, ctx)).toBeNull();
    for (const id of ['a', 'z']) expect(JSON.stringify(songs.view(s, id))).not.toMatch(/Geheim|video0/);
    expect(songs.view(s, 'a').counts).toEqual([{ id: 'a', count: 0 }, { id: 'b', count: 1 }]);
    s = go(s, 'b', { type: 'remove', video: vid(1) }, ctx)!;
    expect(songs.view(s, 'b').mine).toEqual([]);
  });

  it('lässt nur den Host weiterschalten, auch nach einem Wechsel', () => {
    const ctx = lobby('abz');
    const s = filled(ctx, 2);
    expect(go(s, 'b', NEXT, ctx)).toBeNull();
    const moved = lobby('abz', { a: { host: false }, b: { host: true } });
    expect(songs.view(songs.sync(s, moved).state, 'b').mayNext).toBe(true);
    expect(go(s, 'b', NEXT, moved)).toMatchObject({ phase: 'play' });
  });

  it('spielt beide Songs, zählt geheim und zeigt nur Summen', () => {
    const ctx = lobby('abcdz');
    let s = go(filled(ctx, 2), 'a', NEXT, ctx)!;
    expect(songs.view(s, 'b').duel).toMatchObject({ playing: 0, number: 1, of: 1 });
    expect(go(s, 'b', { type: 'vote', choice: 0 }, ctx)).toBeNull();
    s = toVote(s, ctx);
    expect(go(s, 'a', NEXT, ctx)).toBeNull();
    s = go(s, 'z', { type: 'vote', choice: 1 }, ctx)!;
    expect(go(s, 'z', { type: 'vote', choice: 0 }, ctx)).toBeNull();
    expect(songs.view(s, 'a').duel).toMatchObject({ voted: 1, voters: 3, mine: null, votes: null, winner: null, barred: true });
    // Von a und b sind die beiden Songs.
    expect(go(s, 'a', { type: 'vote', choice: 1 }, ctx)).toBeNull();
    expect(go(s, 'b', { type: 'vote', choice: 0 }, ctx)).toBeNull();
    s = go(s, 'c', { type: 'vote', choice: 1 }, ctx)!;
    expect(s.phase).toBe('vote');
    expect(songs.view(s, 'c').duel).toMatchObject({ barred: false, mine: 1 });
    s = go(s, 'd', { type: 'vote', choice: 0 }, ctx)!;
    expect(songs.view(s, 'b').duel).toMatchObject({ votes: [1, 2], winner: 1, lot: false });
    expect(songs.view(s, 'b').ranking).toBeNull();
    s = go(s, 'a', NEXT, ctx)!;
    expect(songs.view(s, 'b').ranking).toMatchObject([{ wins: 1 }, { wins: 0 }]);
  });

  it('lost bei Gleichstand und wartet nicht auf Getrennte', () => {
    const ctx = lobby('abcde');
    let s = toVote(go(filled(ctx, 2), 'a', NEXT, ctx)!, ctx);
    s = go(s, 'c', { type: 'vote', choice: 0 }, ctx)!;
    s = go(s, 'd', { type: 'vote', choice: 1 }, ctx)!;
    const end = songs.sync(s, lobby('abcde', { e: { connected: false } })).state;
    expect(end).toMatchObject({ phase: 'result', duel: { lot: true } });
    expect(go(s, 'a', NEXT, ctx)).toMatchObject({ phase: 'result' });
  });

  it('lässt das Los entscheiden, wenn niemand abstimmen darf', () => {
    const ctx = lobby('abc');
    const s = toVote(go(filled(ctx, 2), 'a', NEXT, ctx)!, ctx);
    expect(go(s, 'a', NEXT, ctx)).toBeNull();
    const alone = lobby('abc', { c: { connected: false } });
    const open = songs.sync(s, alone).state;
    // Entweder ist schon entschieden, oder der Host darf weiter.
    const end = open.phase === 'result' ? open : go(open, 'a', NEXT, alone)!;
    expect(end).toMatchObject({ phase: 'result', duel: { lot: true } });
  });

  it('führt dasselbe Video nur einmal', () => {
    const ctx = lobby('abc');
    let s = songs.start({ theme: 'x', perPerson: 1 }, ctx)!.state;
    s = go(go(s, 'a', add(1), ctx)!, 'b', add(1), ctx)!;
    expect(songs.view(s, 'a').mayNext).toBe(false);
    s = go(go(s, 'c', add(2), ctx)!, 'a', NEXT, ctx)!;
    expect(s.entries.map((e) => e.by)).toEqual([['a', 'b'], ['c']]);
  });

  it('findet für 2 bis 128 Songs genau einen Sieger, mit höchstens einem Freilos am Stück', () => {
    for (const n of [...Array.from({ length: 15 }, (_, i) => i + 2), 33, 128]) {
      const ctx = lobby('abcdefgh', {}, rng(n));
      let s = go(filled(ctx, n), 'a', NEXT, ctx)!;
      let duels = 0;
      while (s.phase !== 'done') {
        expect(s.duel!.number).toBeLessThanOrEqual(s.duel!.of);
        s = toVote(s, ctx);
        for (const id of 'abcdefgh') s = go(s, id, { type: 'vote', choice: ctx.random(2) as 0 | 1 }, ctx) ?? s;
        duels++;
        s = go(s, 'a', NEXT, ctx)!;
      }
      expect(duels).toBe(n - 1);
      const { ranking } = songs.view(s, 'b');
      expect(ranking).toHaveLength(n);
      expect(ranking!.reduce((sum, r) => sum + r.wins, 0)).toBe(n - 1);
      expect(ranking![0]!.song.video).toBe(s.entries[s.queue[0]!]!.video);
      expect(go(s, 'b', { type: 'again', theme: 'Neu' }, ctx)).toBeNull();
      expect(go(s, 'a', { type: 'again', theme: 'Neu' }, ctx)).toMatchObject({ phase: 'submit', theme: 'Neu', submitted: {} });
    }
  });
});
