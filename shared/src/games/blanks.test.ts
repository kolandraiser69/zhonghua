import { describe, expect, it } from 'vitest';
import { gapsIn } from '../words.ts';
import { ANSWERS, QUESTIONS } from './blankcards.ts';
import { blanks, type BlanksState } from './blanks.ts';
import type { Ctx } from './module.ts';
import { rng, table } from './testing.ts';

const room = (n: number, seed = 1): Ctx => {
  const ctx = table(Object.fromEntries('abcdefgh'.slice(0, n).split('').map((id) => [id, 0])), rng(seed));
  return { ...ctx, seats: ctx.seats.map((s) => ({ ...s, host: s.id === 'a' })) };
};
const without = (ctx: Ctx, id: string): Ctx => ({ ...ctx, seats: ctx.seats.filter((s) => s.id !== id) });
const go = (state: BlanksState, id: string, move: object, ctx: Ctx): BlanksState => {
  const step = blanks.move(state, id, blanks.parseMove(move)!, ctx);
  expect(step, `${id} ${JSON.stringify(move)}`).not.toBeNull();
  return step!.state;
};
const others = (s: BlanksState) => s.seats.map((x) => x.id).filter((id) => id !== s.judge);
const playAll = (state: BlanksState, ctx: Ctx, ids = others(state)) =>
  ids.reduce((s, id) => go(s, id, { type: 'play', cards: gapsIn(s.question) === 2 ? [3, 0] : [0] }, ctx), state);
const start = (ctx: Ctx, own = false, goal = 3) => blanks.start({ goal, own }, ctx)!.state;

describe('Lückenfüller', () => {
  it('hat saubere Karten', () => {
    expect(new Set(ANSWERS).size).toBe(ANSWERS.length);
    expect(new Set(QUESTIONS).size).toBe(QUESTIONS.length);
    expect(ANSWERS.every((a) => a.length <= 60 && !a.includes('_') && a === a.trim())).toBe(true);
    expect(QUESTIONS.every((q) => q.length <= 100 && gapsIn(q) >= 1 && gapsIn(q) <= 2)).toBe(true);
    // Acht volle Hände und mehrere Runden ohne Wiederholung.
    expect(ANSWERS.length).toBeGreaterThan(8 * 7 + 100);
  });

  it('verlangt drei Personen und gültige Einstellungen', () => {
    expect(blanks.start({ goal: 5, own: false }, room(2))).toBeNull();
    expect(blanks.parseOptions({ goal: 4, own: false })).toBeNull();
    expect(blanks.parseOptions({ goal: 5 })).toBeNull();
    expect(start(room(4)).seats.every((s) => s.hand.length === 7)).toBe(true);
  });

  it('zeigt fremde Hände nie und Antworten erst ohne Namen, wenn alle gelegt haben', () => {
    const ctx = room(4);
    let state = start(ctx);
    const [x, y] = others(state) as [string, string];
    state = playAll(state, ctx, [x]);
    const card = state.seats.find((s) => s.id === x)!.played![0]!;
    const hand = state.seats.find((s) => s.id === y)!.hand;
    for (const id of [y, state.judge, 'zuschauer']) {
      expect(JSON.stringify(blanks.view(state, id))).not.toContain(JSON.stringify(card));
      expect(blanks.view(state, id).seats.find((s) => s.id === x)!.ready).toBe(true);
    }
    expect(hand.some((c) => JSON.stringify(blanks.view(state, x)).includes(JSON.stringify(c)))).toBe(false);
    expect(blanks.key(state)).toBe(blanks.key(start(ctx)));
    expect(blanks.move(state, x, { type: 'play', cards: [0] }, ctx)).toBeNull();
    expect(blanks.move(state, state.judge, { type: 'play', cards: [0] }, ctx)).toBeNull();

    state = playAll(state, ctx, others(state).slice(1));
    expect(state.phase).toBe('judge');
    const seen = blanks.view(state, state.judge);
    expect(seen.answers).toHaveLength(3);
    expect(seen.answers.every((a) => a.by === null && !a.won)).toBe(true);
  });

  it('lässt nur die wählende Person wählen, gibt den Punkt und reicht weiter', () => {
    const ctx = room(3);
    let state = playAll(start(ctx), ctx);
    const first = state.judge;
    expect(blanks.move(state, others(state)[0]!, { type: 'choose', at: 0 }, ctx)).toBeNull();
    const by = state.table[1]!;
    state = go(state, first, { type: 'choose', at: 1 }, ctx);
    expect(state.phase).toBe('result');
    expect(blanks.view(state, 'a').answers[1]).toMatchObject({ by, won: true });
    expect(state.seats.find((s) => s.id === by)!.points).toBe(1);
    state = go(state, 'a', { type: 'next' }, ctx);
    expect(state.judge).not.toBe(first);
    expect(state.seats.every((s) => s.hand.length === 7)).toBe(true);
  });

  it('nimmt eigene Karten an, zeigt sie nur einem selbst und mischt sie früh ein', () => {
    const ctx = room(3);
    let state = start(ctx, true);
    expect(state.phase).toBe('write');
    expect(blanks.move(state, 'b', { type: 'begin' }, ctx)).toBeNull();
    state = go(state, 'b', { type: 'write', kind: 'answer', text: '  Kais   Gitarre ' }, ctx);
    state = go(state, 'b', { type: 'write', kind: 'question', text: 'Wer hat ____ gesehen?' }, ctx);
    expect(blanks.view(state, 'b').written).toEqual([{ kind: 'answer', text: 'Kais Gitarre' }, { kind: 'question', text: 'Wer hat _ gesehen?' }]);
    expect(JSON.stringify(blanks.view(state, 'a'))).not.toContain('Kais');
    expect(blanks.view(state, 'a').seats[1]!.written).toBe(2);
    expect(blanks.parseMove({ type: 'write', kind: 'question', text: 'Warum?' })).toMatchObject({ text: 'Warum? _' });
    expect(blanks.parseMove({ type: 'write', kind: 'question', text: '_ _ _ x' })).toBeNull();
    expect(blanks.parseMove({ type: 'write', kind: 'question', text: '___' })).toBeNull();
    expect(blanks.parseMove({ type: 'write', kind: 'answer', text: ' ' })).toBeNull();
    for (const text of ['1', '2', '3']) state = go(state, 'b', { type: 'write', kind: 'answer', text }, ctx);
    expect(blanks.move(state, 'b', { type: 'write', kind: 'answer', text: '4' }, ctx)).toBeNull();
    state = go(state, 'b', { type: 'erase', at: 4 }, ctx);
    state = go(state, 'a', { type: 'begin' }, ctx);
    expect([...state.seats.flatMap((s) => s.hand), ...state.answers.slice(0, 10)]).toContain('Kais Gitarre');
    expect([state.question, ...state.questions.slice(0, 9)]).toContain('Wer hat _ gesehen?');
  });

  it('beginnt neu, wenn die wählende Person geht, und endet unter drei', () => {
    const ctx = room(4);
    let state = start(ctx);
    const { judge } = state;
    state = playAll(state, ctx, others(state).slice(0, 2));
    const less = without(ctx, judge);
    const next = blanks.sync(state, less).state;
    expect(next.phase).toBe('answer');
    expect(next.judge).not.toBe(judge);
    expect(next.seats.every((s) => s.hand.length === 7 && !s.played)).toBe(true);
    const slow = others(state)[2]!;
    expect(blanks.sync(state, without(ctx, slow)).state.phase).toBe('judge');
    expect(blanks.sync(next, without(less, next.judge)).state).toMatchObject({ phase: 'done', winner: null });
  });

  it('spielt mit acht Personen bis zum Ziel, ohne dass eine Karte doppelt ist', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const ctx = room(8, seed);
      let state = start(ctx, false, 8);
      for (let n = 0; n < 200 && state.phase !== 'done'; n++) {
        const held = state.seats.flatMap((s) => s.hand);
        expect(new Set(held).size).toBe(held.length);
        state = playAll(state, ctx);
        state = go(state, state.judge, { type: 'choose', at: ctx.random(7) }, ctx);
        if (state.phase === 'result') state = go(state, 'c', { type: 'next' }, ctx);
      }
      expect(state.winner).not.toBeNull();
      expect(go(state, 'a', { type: 'next' }, ctx).seats.every((s) => s.points === 0)).toBe(true);
    }
  });
});
