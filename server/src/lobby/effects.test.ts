import { beforeEach, describe, expect, it } from 'vitest';
import { EFFECT_MS, EFFECT_TABLE_MS, TINT_MS, type Switch } from 'shared';
import { Lobbies, type Lobby, type Member } from './lobbies.ts';
import type { MatchReport } from './matches.ts';

let time: number;
let off: Switch[];
let reports: MatchReport[];
let lobbies: Lobbies;
let lobby: Lobby;
let host: Member;
let guest: Member;
let fans: Member[];

const join = (name: string, account: string | null = null): Member => {
  const result = lobbies.join(lobby.code, { name, avatar: 'a' }, { account });
  if (!result.ok) throw new Error(result.error);
  return result.data.member;
};
const view = (who: Member) => lobbies.view(lobby, who.id, false);
const error = (code: string) => ({ ok: false, error: code });
const applause = { type: 'applause' } as const;

beforeEach(() => {
  time = 1_000_000;
  off = [];
  reports = [];
  lobbies = new Lobbies(() => time, (m) => reports.push(m), () => off);
  const result = lobbies.create({ name: 'Host', avatar: 'a' }, 'hier', { account: 'konto-host' });
  if (!result.ok) throw new Error(result.error);
  ({ lobby, member: host } = result.data);
  guest = join('Gast', 'konto-gast');
  fans = ['X', 'Y', 'Z'].map((n) => join(n));
  for (const f of fans) lobbies.setRole(lobby, f.id, 'spectator');
  lobbies.setGame(lobby, host.id, 'lastcard');
  expect(lobbies.startGame(lobby, host.id, {}).ok).toBe(true);
});

describe('Harmlose Effekte', () => {
  it('sind aus, bis der Host sie erlaubt, und alle sehen das', () => {
    expect(lobbies.effect(lobby, fans[0]!.id, applause)).toEqual(error('effectsOff'));
    expect(lobbies.allowEffects(lobby, guest.id, true, true)).toEqual(error('notAllowed'));
    lobbies.allowEffects(lobby, host.id, true, true);
    for (const m of [host, guest, fans[0]!]) expect(view(m).effects).toMatchObject({ calm: true, twists: false });
    expect(lobbies.effect(lobby, fans[0]!.id, applause).ok).toBe(true);
  });

  it('nur von Zuschauern, mit Pause pro Person und pro Tisch, ohne das Spiel zu berühren', () => {
    lobbies.allowEffects(lobby, host.id, true, true);
    const before = JSON.stringify(lobby.table!.state);
    expect(lobbies.effect(lobby, host.id, applause)).toEqual(error('effectsOff'));
    expect(lobbies.effect(lobby, fans[0]!.id, applause).ok).toBe(true);
    expect(lobbies.effect(lobby, fans[1]!.id, applause)).toEqual(error('tooFast'));
    time += EFFECT_TABLE_MS;
    expect(lobbies.effect(lobby, fans[0]!.id, applause)).toEqual(error('tooFast'));
    expect(lobbies.effect(lobby, fans[1]!.id, { type: 'cheer', to: guest.id }).ok).toBe(true);
    time += EFFECT_MS;
    expect(lobbies.effect(lobby, fans[0]!.id, { type: 'cheer', to: fans[1]!.id })).toEqual(error('invalid'));
    expect(JSON.stringify(lobby.table!.state)).toBe(before);
  });

  it('wer geht und wiederkommt, umgeht die Pause nicht', () => {
    lobbies.allowEffects(lobby, host.id, true, true);
    const sly = join('Schlau', 'konto-schlau');
    lobbies.setRole(lobby, sly.id, 'spectator');
    lobbies.effect(lobby, sly.id, applause);
    lobbies.leave(lobby, sly.id);
    const back = join('Schlau', 'konto-schlau');
    lobbies.setRole(lobby, back.id, 'spectator');
    time += EFFECT_TABLE_MS;
    expect(lobbies.effect(lobby, back.id, applause)).toEqual(error('tooFast'));
  });

  it('färbt den Tisch eine Minute lang, auch nach dem Neuladen', () => {
    lobbies.allowEffects(lobby, host.id, true, true);
    lobbies.effect(lobby, fans[0]!.id, { type: 'tint', tint: 'rose' });
    expect(view(guest).effects.tint?.tint).toBe('rose');
    time += TINT_MS;
    expect(view(guest).effects.tint).toBeNull();
  });

  it('gehorchen dem Schalter und der Stummschaltung durch Admins', () => {
    lobbies.allowEffects(lobby, host.id, true, true);
    lobbies.silence(lobby, fans[0]!.id, true);
    expect(lobbies.effect(lobby, fans[0]!.id, applause)).toEqual(error('silenced'));
    expect(lobbies.say(lobby, fans[0]!.id, 'Hallo', null)).toEqual(error('silenced'));
    off = ['effects', 'chat'];
    expect(lobbies.effect(lobby, fans[1]!.id, applause)).toEqual(error('switchedOff'));
    expect(lobbies.say(lobby, fans[1]!.id, 'Hallo', null)).toEqual(error('switchedOff'));
    expect(view(guest).effects.calm).toBe(false);
  });
});

describe('Eingriffe ins Spiel', () => {
  const hands = () => (lobby.table!.state as { seats: { hand: string[] }[] }).seats.map((s) => s.hand.length);

  it('brauchen mehr als die Hälfte der Zuschauer und einen eigenen Schalter', () => {
    lobbies.allowEffects(lobby, host.id, true, true);
    expect(lobbies.vote(lobby, fans[0]!.id, true)).toEqual(error('effectsOff'));
    lobbies.allowEffects(lobby, host.id, false, true);
    expect(lobbies.vote(lobby, guest.id, true)).toEqual(error('effectsOff'));
    expect(lobbies.vote(lobby, fans[0]!.id, true)).toEqual({ ok: true, data: { done: false } });
    expect(lobbies.vote(lobby, fans[0]!.id, true)).toEqual({ ok: true, data: { done: false } });
    expect(view(fans[0]!).effects.vote).toEqual({ yes: 1, needed: 2, mine: true });
    expect(view(guest).effects.vote).toEqual({ yes: 1, needed: 2, mine: false });
    expect(hands()).toEqual([7, 7]);
    expect(lobbies.vote(lobby, fans[1]!.id, true)).toEqual({ ok: true, data: { done: true } });
    expect(hands()).toEqual([8, 8]);
    expect(view(guest).effects).toMatchObject({ unranked: true, vote: { yes: 0 } });
  });

  it('Tischfarbe und Zurückziehen stören die Abstimmung nicht', () => {
    lobbies.allowEffects(lobby, host.id, true, true);
    lobbies.allowEffects(lobby, host.id, false, true);
    for (const f of fans) lobbies.vote(lobby, f.id, false);
    lobbies.vote(lobby, fans[0]!.id, true);
    lobbies.effect(lobby, fans[2]!.id, { type: 'tint', tint: 'blue' });
    // Zwei gehen: Jetzt reicht eine Stimme, aber ein Nein löst nichts aus.
    lobbies.leave(lobby, fans[2]!.id);
    lobbies.disconnect(lobby, fans[1]!.id);
    lobbies.resume(lobby.code, fans[1]!.token);
    lobbies.leave(lobby, fans[1]!.id);
    const late = join('Spät');
    lobbies.setRole(lobby, late.id, 'spectator');
    lobbies.disconnect(lobby, late.id);
    expect(view(fans[0]!).effects.vote).toEqual({ yes: 1, needed: 1, mine: true });
    expect(hands()).toEqual([7, 7]);
    expect(lobbies.vote(lobby, fans[0]!.id, false)).toEqual({ ok: true, data: { done: false } });
    expect(hands()).toEqual([7, 7]);
    expect(lobbies.vote(lobby, fans[0]!.id, true)).toEqual({ ok: true, data: { done: true } });
    expect(hands()).toEqual([8, 8]);
  });

  it('höchstens zweimal pro Partie', () => {
    lobbies.allowEffects(lobby, host.id, false, true);
    const both = () => fans.slice(0, 2).map((f) => lobbies.vote(lobby, f.id, true));
    both();
    expect(both()[1]).toEqual(error('tooFast'));
    time += EFFECT_TABLE_MS;
    expect(lobbies.vote(lobby, fans[1]!.id, true)).toEqual({ ok: true, data: { done: true } });
    time += EFFECT_TABLE_MS;
    expect(both()).toEqual([error('effectsOff'), error('effectsOff')]);
    expect(hands()).toEqual([9, 9]);
  });

  /** Spielt zu Ende: Wer dran ist, hat nur noch eine Karte, die immer passt. */
  const finish = () => {
    const state = lobby.table!.state as { turn: number; seats: { id: string; hand: string[] }[]; drawn: null; pending: number };
    const seat = state.seats[state.turn]!;
    seat.hand = ['W'];
    expect(lobbies.move(lobby, seat.id, lobbies.keyFor(lobby, seat.id), { type: 'play', card: 'W', color: 'r' }).ok).toBe(true);
  };

  it('eine Partie mit Eingriff zählt nicht, die nächste wieder', () => {
    lobbies.allowEffects(lobby, host.id, false, true);
    for (const f of fans.slice(0, 2)) lobbies.vote(lobby, f.id, true);
    finish();
    expect(reports).toHaveLength(0);
    expect(lobbies.move(lobby, host.id, lobbies.keyFor(lobby, host.id), { type: 'next' }).ok).toBe(true);
    expect(view(host).effects.unranked).toBe(false);
    finish();
    expect(reports).toHaveLength(1);
    expect(reports[0]!.people).toHaveLength(2);
  });

  it('gibt es an Turniertischen gar nicht und am Tisch eines Abends nur harmlos', () => {
    lobbies.allowEffects(lobby, host.id, true, true);
    lobbies.allowEffects(lobby, host.id, false, true);
    lobby.event = { code: 'ABCDEF', title: 'Abend', match: null };
    expect(lobbies.vote(lobby, fans[0]!.id, true)).toEqual(error('effectsOff'));
    expect(lobbies.effect(lobby, fans[0]!.id, applause).ok).toBe(true);
    time += EFFECT_MS;
    lobby.event.match = { id: 'm', players: ['a', 'b'], names: ['A', 'B'], options: () => ({}), over: false, againAt: null };
    expect(lobbies.effect(lobby, fans[0]!.id, applause)).toEqual(error('effectsOff'));
    expect(lobbies.vote(lobby, fans[0]!.id, true)).toEqual(error('effectsOff'));
    expect(view(host).effects).toMatchObject({ calm: false, twists: false, vote: null });
  });
});
