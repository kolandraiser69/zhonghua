import { describe, expect, it } from 'vitest';
import { DOODLE_LIMIT, DOODLE_TEXT_SECONDS } from '../party.ts';
import { CHAIN_GRACE_MS, chainOf, doodles, tales, type ChainState } from './chains.ts';
import type { Ctx } from './module.ts';
import { rng } from './testing.ts';

const people = (ids: string, now = 0, off = ''): Ctx => ({
  now, random: rng(7), seats: [...ids].map((id, i) => ({ id, role: 'player', connected: !off.includes(id), chips: 1000, host: i === 0 })),
});
const stroke = { c: 0, w: 1, p: [1, 2, 30, 40] };
const go = (module: typeof doodles, s: ChainState, id: string, move: unknown, ctx: Ctx) => {
  const parsed = module.parseMove(move);
  return parsed && (module.move(s, id, parsed, ctx)?.state ?? null);
};
/** Alle erledigen ihre Aufgabe. */
function round(module: typeof doodles, s: ChainState, ids: string): ChainState {
  for (const id of ids) {
    const view = module.view(s, id);
    if (view.task === 'draw') s = go(module, s, id, { type: 'ink', fresh: true, stroke }, people(ids))!;
    s = go(module, s, id, { type: 'ready', text: `${id}${view.step}` }, people(ids))!;
  }
  return s;
}

describe('Kritzelpost', () => {
  const start = (ids = 'abc') => doodles.start({ language: 'de', seconds: 60, parts: 0 }, people(ids))!.state;

  it('braucht 3 Personen und feste Zeiten', () => {
    expect(doodles.start({ language: 'de', seconds: 60, parts: 0 }, people('ab'))).toBeNull();
    expect(doodles.parseOptions({ language: 'de', seconds: 61 })).toBeNull();
    expect(doodles.parseOptions({ language: 'de', seconds: 90 })).toEqual({ language: 'de', seconds: 90, parts: 0 });
  });

  it('wechselt Satz und Zeichnung, und jede Person kommt in jeder Kette einmal dran', () => {
    for (const ids of ['abc', 'abcd', 'abcdefgh']) {
      let s = start(ids);
      for (let step = 0; step < ids.length; step++) {
        expect(doodles.view(s, 'a').task).toBe(step % 2 ? 'draw' : 'text');
        s = round(doodles, s, ids);
      }
      expect(s.phase).toBe('show');
      for (const chain of s.chains) {
        expect(chain.parts.map((p) => p.by).sort().join('')).toBe(ids);
        expect(chain.parts.every((p, i) => (i % 2 ? p.ink !== null : p.text !== null))).toBe(true);
        expect(chain.parts[0]!.by).toBe(chain.owner);
      }
    }
  });

  it('zeigt nur das letzte Glied und nie, von wem es ist', () => {
    const s = round(doodles, start(), 'abc');
    const view = doodles.view(s, 'a');
    expect(view.prompt).toEqual({ text: chainOf(s, 'a')!.parts[0]!.text, ink: null });
    expect(view.album).toBeNull();
    expect(doodles.view(s, 'fremd')).toMatchObject({ task: null, prompt: null, ink: [], text: '' });
  });

  it('schickt Zwischenstände niemandem und behält sie für die Person selbst', () => {
    let s = round(doodles, start(), 'abc');
    const ink = doodles.parseMove({ type: 'ink', fresh: true, stroke })!;
    expect(doodles.relay!(ink)).toEqual({});
    s = doodles.move(s, 'a', ink, people('abc'))!.state;
    s = go(doodles, s, 'a', { type: 'ink', fresh: false, stroke: { ...stroke, p: [5, 6] } }, people('abc'))!;
    expect(doodles.view(s, 'a').ink).toEqual([{ ...stroke, p: [1, 2, 30, 40, 5, 6] }]);
    expect(doodles.view(s, 'b').ink).toEqual([]);
    expect(go(doodles, s, 'b', { type: 'ready', text: '' }, people('abc'))).toBeNull();
  });

  it('begrenzt die Zeichnung', () => {
    let s = round(doodles, start(), 'abc');
    const big = { c: 0, w: 0, p: Array.from({ length: 400 }, () => 5) };
    let n = 0;
    for (let next: ChainState | null = s; next; n++) next = go(doodles, (s = next), 'a', { type: 'ink', fresh: true, stroke: big }, people('abc'));
    expect(s.work.a!.size).toBe(DOODLE_LIMIT + 400);
    expect(n).toBe(DOODLE_LIMIT / 400 + 2);
  });

  it('nimmt nach Ablauf, was da ist, sonst den Vorschlag', () => {
    let s = start();
    s = go(doodles, s, 'a', { type: 'draft', text: 'halber Satz' }, people('abc'))!;
    const late = DOODLE_TEXT_SECONDS * 1000 + CHAIN_GRACE_MS;
    expect(doodles.wake(s, people('abc', late - 1)).state).toBe(s);
    s = doodles.wake(s, people('abc', late)).state;
    const first = (id: string) => s.chains.find((c) => c.owner === id)!;
    expect(first('a').parts[0]!.text).toBe('halber Satz');
    expect(first('b').parts[0]!.text).toBe(first('b').idea);
    // Niemand zeichnet: Danach beschreibt man wieder den letzten Satz.
    s = doodles.wake(s, people('abc', 1e9)).state;
    expect(doodles.view(s, 'a')).toMatchObject({ task: 'text', prompt: { text: expect.any(String), ink: null } });
  });

  it('wartet auf Getrennte, aber nicht auf Gegangene', () => {
    let s = start('abcd');
    for (const id of 'abc') s = go(doodles, s, id, { type: 'ready', text: 'x' }, people('abcd', 0, 'd'))!;
    s = doodles.sync(s, people('abcd', 0, 'd')).state;
    expect(s.step).toBe(0);
    s = doodles.sync(s, people('abc')).state;
    expect(s.step).toBe(1);
    expect(doodles.sync(s, people('a')).state.phase).toBe('show');
  });

  it('blättert nur der Host, danach jede Person für sich', () => {
    let s = start();
    for (let i = 0; i < 3; i++) s = round(doodles, s, 'abc');
    expect(go(doodles, s, 'b', { type: 'next' }, people('abc'))).toBeNull();
    expect(doodles.view(s, 'b').album).toMatchObject({ index: 0, of: 3, more: true, parts: [{}] });
    expect(go(doodles, s, 'b', { type: 'look', chain: 1 }, people('abc'))).toBeNull();
    for (let i = 0; i < 9; i++) s = go(doodles, s, 'a', { type: 'next' }, people('abc'))!;
    expect(s.phase).toBe('done');
    s = go(doodles, s, 'b', { type: 'look', chain: 2 }, people('abc'))!;
    expect(doodles.view(s, 'b').album!.index).toBe(2);
    expect(doodles.view(s, 'c').album!.index).toBe(0);
    expect(go(doodles, s, 'b', { type: 'look', chain: 3 }, people('abc'))).toBeNull();
    const again = go(doodles, s, 'a', { type: 'next' }, people('abc'))!;
    expect(again).toMatchObject({ phase: 'make', step: 0 });
    expect(doodles.key(again)).not.toBe(doodles.key(start()));
  });
});

describe('Fortsetzung folgt', () => {
  const start = (ids: string, parts = 5) => tales.start({ language: 'de', seconds: 60, parts }, people(ids))!.state;

  it('ergibt so viele Geschichten wie Anfänge, jede mit allen Teilen', () => {
    for (const ids of ['ab', 'abcd']) {
      let s = start(ids);
      for (let i = 0; i < 5; i++) s = round(tales, s, ids);
      expect(s.phase).toBe('show');
      expect(s.chains).toHaveLength(ids.length);
      for (const chain of s.chains) {
        expect(chain.parts).toHaveLength(5);
        expect(chain.parts.map((p) => p.text!.slice(1))).toEqual(['1', '2', '3', '4', '5']);
        for (const [i, part] of chain.parts.entries()) expect(part.by).not.toBe(chain.parts[i - 1]?.by);
      }
      expect(tales.view(s, 'b').album).toMatchObject({ more: false, parts: { length: 5 } });
    }
  });

  it('lässt fehlende Teile aus und leere Geschichten weg', () => {
    let s = go(tales, start('ab', 3), 'a', { type: 'draft', text: 'Es war\neinmal' }, people('ab'))!;
    for (let i = 0; i < 3; i++) s = tales.wake(s, people('ab', 1e9 * (i + 1))).state;
    expect(s.chains).toHaveLength(1);
    expect(s.chains[0]!.parts).toEqual([{ by: 'a', text: 'Es war einmal', ink: null }]);
    let none = start('ab', 3);
    for (let i = 0; i < 3; i++) none = tales.wake(none, people('ab', 1e9 * (i + 1))).state;
    expect(tales.view(none, 'a')).toMatchObject({ phase: 'done', album: null });
  });

  it('nimmt keine Zeichnungen an, und ein später Entwurf ändert nichts mehr', () => {
    let s = start('ab');
    expect(go(tales, s, 'a', { type: 'ink', fresh: true, stroke }, people('ab'))).toBeNull();
    s = go(tales, s, 'a', { type: 'ready', text: 'fertig' }, people('ab'))!;
    expect(go(tales, s, 'a', { type: 'draft', text: 'zu spät' }, people('ab'))).toBe(s);
  });
});
