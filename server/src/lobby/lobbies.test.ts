import { beforeEach, describe, expect, it } from 'vitest';
import { cleanName, MAX_PLAYERS, MAX_SPECTATORS, parseCode, START_CHIPS } from 'shared';
import { EMPTY_LOBBY_MS, HOST_GRACE_MS, Lobbies, type Lobby, type Member } from './lobbies.ts';

let time = 0;
let lobbies: Lobbies;
let lobby: Lobby;
let host: Member;

const join = (name: string): Member => {
  const result = lobbies.join(lobby.code, { name, avatar: 'a' });
  if (!result.ok) throw new Error(result.error);
  return result.data.member;
};

beforeEach(() => {
  time = 1_000;
  lobbies = new Lobbies(() => time);
  const result = lobbies.create({ name: 'Host', avatar: 'a' });
  if (!result.ok) throw new Error(result.error);
  ({ lobby, member: host } = result.data);
});

describe('Plätze', () => {
  it('füllt erst den Tisch, dann die Zuschauer, dann ist voll', () => {
    for (let i = 1; i < MAX_PLAYERS; i++) expect(join(`S${i}`).role).toBe('player');
    for (let i = 0; i < MAX_SPECTATORS; i++) expect(join(`Z${i}`).role).toBe('spectator');
    expect(lobbies.join(lobby.code, { name: 'X', avatar: 'a' })).toEqual({ ok: false, error: 'lobbyFull' });
  });

  it('lässt Zuschauer nur bei freiem Platz mitspielen', () => {
    for (let i = 1; i < MAX_PLAYERS; i++) join(`S${i}`);
    const viewer = join('Z');
    expect(lobbies.setRole(lobby, viewer.id, 'player')).toEqual({ ok: false, error: 'noSeatFree' });
    expect(lobbies.setRole(lobby, host.id, 'spectator').ok).toBe(true);
    expect(lobbies.setRole(lobby, viewer.id, 'player').ok).toBe(true);
  });

  it('gibt nur getrennte Plätze frei und nur durch den Host', () => {
    const guest = join('Gast');
    expect(lobbies.release(lobby, host.id, guest.id)).toEqual({ ok: false, error: 'stillConnected' });
    lobbies.disconnect(lobby, guest.id);
    const other = join('Andere');
    expect(lobbies.release(lobby, other.id, guest.id)).toEqual({ ok: false, error: 'notAllowed' });
    expect(lobbies.release(lobby, host.id, guest.id).ok).toBe(true);
    expect(lobbies.resume(lobby.code, guest.token)).toEqual({ ok: false, error: 'seatLost' });
  });
});

describe('Reconnect und Host', () => {
  it('stellt Platz und Chips über das Token wieder her', () => {
    const guest = join('Gast');
    lobbies.giveChips(lobby, true, guest.id, 500);
    lobbies.disconnect(lobby, guest.id);
    const back = lobbies.resume(lobby.code, guest.token);
    expect(back.ok && back.data.member).toMatchObject({ id: guest.id, connected: true, chips: START_CHIPS + 500 });
  });

  it('lässt erst nach der Schonfrist jemanden nachrücken', () => {
    const guest = join('Gast');
    lobbies.disconnect(lobby, host.id);
    time += HOST_GRACE_MS - 1;
    expect(lobbies.sweep()).toEqual([]);
    expect(lobby.hostId).toBe(host.id);
    time += 1;
    expect(lobbies.sweep()).toEqual([lobby]);
    expect(lobby.hostId).toBe(guest.id);
    lobbies.resume(lobby.code, host.token);
    expect(lobby.hostId).toBe(guest.id);
  });

  it('übergibt beim Verlassen sofort, an Spieler vor Zuschauern', () => {
    const first = join('Erste');
    const second = join('Zweite');
    lobbies.setRole(lobby, first.id, 'spectator');
    lobbies.leave(lobby, host.id);
    expect(lobby.hostId).toBe(second.id);
  });

  it('löscht leere Lobbys erst nach der Frist', () => {
    lobbies.disconnect(lobby, host.id);
    time += EMPTY_LOBBY_MS - 1;
    lobbies.sweep();
    expect(lobbies.get(lobby.code)).toBeDefined();
    time += 1;
    lobbies.sweep();
    expect(lobbies.get(lobby.code)).toBeUndefined();
  });
});

describe('Rechte', () => {
  it('lässt nur den Host das Spiel wählen', () => {
    const guest = join('Gast');
    expect(lobbies.setGame(lobby, guest.id, 'go').ok).toBe(false);
    expect(lobbies.setGame(lobby, host.id, 'go').ok).toBe(true);
  });

  it('verweigert Chips ohne Besitzerrecht und bei unsinnigen Beträgen', () => {
    expect(lobbies.giveChips(lobby, false, host.id, 100)).toEqual({ ok: false, error: 'notAllowed' });
    for (const bad of [0, -5, 1.5, NaN, Infinity, 1_000_001]) {
      expect(lobbies.giveChips(lobby, true, host.id, bad)).toEqual({ ok: false, error: 'invalid' });
    }
    expect(host.chips).toBe(START_CHIPS);
  });

  it('zeigt in keiner Sicht ein Token', () => {
    const guest = join('Gast');
    for (const id of [host.id, guest.id]) {
      const view = JSON.stringify(lobbies.view(lobby, id, false));
      expect(view).not.toContain(host.token);
      expect(view).not.toContain(guest.token);
      expect(view).not.toContain('token');
    }
  });
});

describe('Eingaben', () => {
  it('liest Codes tolerant und lehnt fremde Zeichen ab', () => {
    expect(parseCode(' ab2-cd ')).toBe('AB2CD');
    for (const bad of ['AB2C', 'AB2CDE', 'AB0CD', 'ABÜCD', 5, null]) expect(parseCode(bad)).toBeNull();
  });

  it('säubert Namen, ohne andere Schriften zu beschädigen', () => {
    expect(cleanName('  Ana\u202E   B\n ')).toBe('Ana B');
    expect(cleanName('小龙')).toBe('小龙');
    expect(cleanName('\u200B ')).toBe('');
  });
});
