import { describe, expect, it } from 'vitest';
import { JADE_CARDS, JADE_PLACES, JADE_TOOLS, JADE_WHO, jadeReach, type JadeCard, type JadeTip } from '../jade.ts';
import { jade, type JadeState } from './jade.ts';
import { rng, table } from './testing.ts';

const IDS = ['a', 'b', 'c', 'd', 'e', 'f'];
const ctx = (ids: string[], seed = 4) => table(Object.fromEntries(ids.map((id) => [id, 0])), rng(seed));
const start = (n: number, seed = 4) => jade.start({}, ctx(IDS.slice(0, n), seed))?.state ?? null;
/** Fester Fall: Koch, Leiter, Teehaus. a ist dran. */
function fixed(): JadeState {
  const s = start(3)!;
  s.solution = { who: 'cook', tool: 'ladder', place: 'tea' };
  const deck = JADE_CARDS.filter((c) => !['cook', 'ladder', 'tea'].includes(c));
  s.seats.forEach((seat, i) => (seat.hand = deck.filter((_, k) => k % 3 === i)));
  s.turn = 'a';
  return s;
}
const ownerOf = (s: JadeState, card: JadeCard) => s.seats.find((x) => x.hand.includes(card))!.id;
const go = (s: JadeState, id: string, move: Parameters<typeof jade.move>[2], ids = ['a', 'b', 'c']) => jade.move(s, id, move, ctx(ids))?.state ?? null;
const tip = (over: Partial<JadeTip> = {}): JadeTip => ({ who: 'cook', tool: 'ladder', place: 'harbor', ...over });

describe('Nachtmarkt', () => {
  it('erreicht in einem Zug mindestens vier andere Orte, aber nicht alle', () => {
    for (const place of JADE_PLACES) {
      const reach = jadeReach(place);
      expect(reach).not.toContain(place);
      expect(reach.length).toBeGreaterThanOrEqual(4);
      expect(reach.length).toBeLessThan(JADE_PLACES.length - 1);
    }
  });
});

describe('Jadedieb', () => {
  it('geht mit 3 bis 6 Personen, alle bekommen gleich viele Karten', () => {
    expect(start(2)).toBeNull();
    for (const n of [3, 4, 5, 6]) {
      const s = start(n)!;
      expect(new Set(s.seats.map((x) => x.hand.length)).size).toBe(1);
      const all = [...Object.values(s.solution), ...s.open, ...s.seats.flatMap((x) => x.hand)];
      expect(all.sort()).toEqual([...JADE_CARDS].sort());
      expect(s.open.length).toBeLessThan(n);
      expect(JADE_WHO).toContain(s.solution.who);
      expect(JADE_TOOLS).toContain(s.solution.tool);
    }
    expect(jade.start({}, ctx([...IDS, 'g']))).toBeNull();
  });

  it('fragt reihum und zeigt die Karte nur der fragenden Person', () => {
    const s = fixed();
    const owner = ownerOf(s, 'harbor');
    const asker = ['a', 'b', 'c'].find((id) => id !== owner)!;
    s.turn = asker;
    const asked = go(s, asker, { type: 'ask', ...tip() })!;
    expect(asked).toMatchObject({ step: 'show', shower: owner });
    expect(go(asked, asker, { type: 'end' })).toBeNull();
    expect(go(asked, owner, { type: 'show', card: 'temple' })).toBeNull();
    const shown = go(asked, owner, { type: 'show', card: 'harbor' })!;
    const third = ['a', 'b', 'c'].find((id) => id !== owner && id !== asker)!;
    expect(jade.view(shown, asker).mine!.seen).toEqual([{ from: owner, card: 'harbor', n: 1 }]);
    expect(jade.view(shown, third).mine!.seen).toEqual([]);
    expect(jade.view(shown, third).log[0]).toMatchObject({ by: asker, shower: owner });
    expect(jade.view(asked, third).mine!.choices).toEqual([]);
    expect(go(shown, asker, { type: 'end' })!.step).toBe('ask');
  });

  it('merkt sich, wer nichts zeigen konnte', () => {
    const s = fixed();
    s.seats[0]!.hand = [...s.seats[0]!.hand, 'harbor'];
    for (const x of s.seats.slice(1)) x.hand = x.hand.filter((c) => c !== 'harbor');
    const asked = go(s, 'a', { type: 'ask', ...tip() })!;
    expect(asked).toMatchObject({ step: 'after', shower: null });
    expect(asked.log[0]!.passed).toEqual(['b', 'c']);
  });

  it('verlangt, dass man weitergeht, und nicht zu weit', () => {
    const s = fixed();
    expect(go(s, 'a', { type: 'ask', ...tip({ place: 'bridge' }) })).toBeNull();
    const far = JADE_PLACES.find((p) => p !== 'bridge' && !jadeReach('bridge').includes(p));
    if (far) expect(go(s, 'a', { type: 'ask', ...tip({ place: far }) })).toBeNull();
    expect(go(s, 'b', { type: 'ask', ...tip() })).toBeNull();
  });

  it('gewinnt mit der richtigen Anklage von jedem Ort aus', () => {
    const won = go(fixed(), 'a', { type: 'accuse', ...tip({ place: 'tea' }) })!;
    expect(won).toMatchObject({ phase: 'done', winner: 'a' });
    expect(jade.view(won, 'b').solution).toEqual(won.solution);
  });

  it('nimmt Personen nach falscher Anklage aus dem Rennen, sie zeigen aber weiter Karten', () => {
    const s = go(fixed(), 'a', { type: 'accuse', ...tip() })!;
    expect(s).toMatchObject({ phase: 'play', turn: 'b' });
    expect(jade.view(s, 'a').solution).toBeNull();
    expect(s.seats[0]).toMatchObject({ out: true });
    const card = s.seats[0]!.hand.find((c) => (JADE_WHO as readonly string[]).includes(c)) as JadeTip['who'];
    const asked = go(s, 'b', { type: 'ask', ...tip({ who: card, place: s.seats[2]!.hand.includes('harbor') ? 'stall' : 'harbor' }) })!;
    expect(asked.step).toBe('show');
    const last = go(s, 'b', { type: 'accuse', ...tip() })!;
    expect(last).toMatchObject({ phase: 'done', winner: 'c' });
  });

  it('legt Karten offen, wenn jemand geht, und spielt weiter', () => {
    const s = fixed();
    const gone = s.seats[0]!.hand;
    const next = jade.sync(s, ctx(['b', 'c'])).state;
    expect(next).toMatchObject({ phase: 'play', turn: 'b', step: 'ask' });
    expect(next.open).toEqual(expect.arrayContaining(gone));
    s.turn = 'c';
    expect(jade.sync(s, ctx(['a', 'b'])).state.turn).toBe('a');
    s.turn = 'b';
    expect(jade.sync(s, ctx(['a', 'c'])).state.turn).toBe('c');
    expect(jade.sync(s, ctx(['c'])).state).toMatchObject({ phase: 'done', winner: 'c' });
  });

  it('speichert den Notizblock nur für die eigene Person', () => {
    const marks = { b: 'x'.padEnd(JADE_CARDS.length) };
    const s = go(fixed(), 'c', { type: 'notes', marks })!;
    expect(jade.view(s, 'c').mine!.marks).toEqual(marks);
    expect(jade.view(s, 'a').mine!.marks).toEqual({});
    expect(go(s, 'c', { type: 'notes', marks: { fremd: marks.b } })).toBeNull();
    expect(jade.parseMove({ type: 'notes', marks: { b: 'zu kurz' } })).toBeNull();
  });
});
