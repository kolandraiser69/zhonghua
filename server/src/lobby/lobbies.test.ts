import { beforeEach, describe, expect, it } from 'vitest';
import { cleanName, MAX_PLAYERS, MAX_SPECTATORS, parseCode, START_CHIPS } from 'shared';
import { EMPTY_LOBBY_MS, HOST_GRACE_MS, Lobbies, MAX_LOBBIES_EACH, type Lobby, type Member } from './lobbies.ts';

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
  const result = lobbies.create({ name: 'Host', avatar: 'a' }, 'hier');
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

  it('lässt einen Anschluss nur begrenzt viele Lobbys öffnen', () => {
    const open = (from: string) => lobbies.create({ name: 'X', avatar: 'a' }, from);
    for (let i = 1; i < MAX_LOBBIES_EACH; i++) expect(open('hier').ok).toBe(true);
    expect(open('hier')).toEqual({ ok: false, error: 'lobbyFull' });
    expect(open('dort').ok).toBe(true);
    lobbies.leave(lobby, host.id);
    expect(open('hier').ok).toBe(true);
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

describe('Spiel in der Lobby', () => {
  const begin = (game: 'poker' | 'chess' | 'lastcard', options: unknown) => {
    lobbies.setGame(lobby, host.id, game);
    return lobbies.startGame(lobby, host.id, options);
  };
  const keyOf = () => lobbies.view(lobby, host.id, false).table!.key;

  it('startet nur durch den Host und mit gültigen Einstellungen', () => {
    const guest = join('Gast');
    expect(begin('poker', { small: 3, seconds: 0 })).toEqual({ ok: false, error: 'cannotStart' });
    expect(lobbies.startGame(lobby, guest.id, { small: 5, seconds: 0 }).ok).toBe(false);
    expect(begin('poker', { small: 5, seconds: 0 }).ok).toBe(true);
    expect(lobbies.setGame(lobby, host.id, 'go').ok).toBe(false);
    expect(lobbies.endGame(lobby, guest.id).ok).toBe(false);
    expect(lobbies.endGame(lobby, host.id).ok).toBe(true);
  });

  it('verbucht Pokergewinne einmal und lehnt veraltete Züge ab', () => {
    const guest = join('Gast');
    begin('poker', { small: 5, seconds: 0 });
    const key = keyOf();
    expect(lobbies.move(lobby, host.id, key, { type: 'fold' }).ok).toBe(true);
    expect(lobbies.move(lobby, host.id, key, { type: 'fold' })).toEqual({ ok: false, error: 'stale' });
    lobbies.disconnect(lobby, guest.id);
    lobbies.resume(lobby.code, guest.token);
    expect([host.chips, guest.chips]).toEqual([START_CHIPS - 5, START_CHIPS + 5]);
  });

  it('ändert Name und Avatar mitten im Spiel, ohne den Stand zu berühren', () => {
    const guest = join('Gast');
    begin('poker', { small: 5, seconds: 0 });
    const key = keyOf();
    expect(lobbies.setProfile(lobby, guest.id, { name: 'Mia', avatar: 'neu' }).ok).toBe(true);
    expect(lobbies.setProfile(lobby, guest.id, { name: '', avatar: 'neu' })).toEqual({ ok: false, error: 'nameNeeded' });
    expect(lobbies.view(lobby, host.id, false).members[1]).toMatchObject({ name: 'Mia', avatar: 'neu', chips: START_CHIPS });
    expect(keyOf()).toBe(key);
  });

  it('lässt bei zwei gleichzeitigen Zwischenwürfen nur den ersten gelten', () => {
    type Table = { seats: { hand: string[] }[]; discard: string[] };
    const ids = [host, join('Mia'), join('Luca')].map((m) => m.id);
    expect(begin('lastcard', { jump: true }).ok).toBe(true);
    const state = lobby.table!.state as Table;
    state.seats.forEach((s, i) => (s.hand = [['r1', 'r2'], ['g5', 'g1'], ['b5', 'b1']][i]!));
    Object.assign(state, { discard: ['r5'], color: 'r', turn: 0 });
    // Beide haben denselben Stand gesehen und werfen im selben Moment.
    const key = keyOf();
    const jump = (id: string, card: string) => lobbies.move(lobby, id, key, { type: 'play', card });
    expect(jump(ids[2]!, 'b5')).toMatchObject({ ok: true });
    expect(jump(ids[1]!, 'g5')).toEqual({ ok: false, error: 'stale' });
    const after = lobby.table!.state as Table;
    expect(after.discard).toEqual(['r5', 'b5']);
    expect(after.seats[1]!.hand).toEqual(['g5', 'g1']);
  });

  it('schickt niemandem fremde Karten, auch nicht den Zuschauern', () => {
    const guest = join('Gast');
    const viewer = join('Zuschauer');
    lobbies.setRole(lobby, viewer.id, 'spectator');
    begin('poker', { small: 5, seconds: 0 });
    for (const id of [host.id, guest.id, viewer.id]) {
      const table = lobbies.view(lobby, id, true).table!;
      if (table.game !== 'poker') throw new Error('falsches Spiel');
      const visible = table.view.seats.filter((s) => s.cards.some((c) => c !== null)).map((s) => s.id);
      expect(visible).toEqual(id === viewer.id ? [] : [id]);
      expect(JSON.stringify(table)).not.toContain('deck');
    }
  });

  it('beendet eine Schachpartie, wenn jemand geht, und weckt bei Zeitablauf', () => {
    const guest = join('Gast');
    const options = { white: host.id, black: guest.id, minutes: 5, increment: 3 };
    begin('chess', options);
    expect(lobbies.wakeAt(lobby)).toBeNull();
    lobbies.move(lobby, host.id, keyOf(), { type: 'move', from: 'e2', to: 'e4' });
    expect(lobbies.wakeAt(lobby)).toBe(time + 300_000);
    lobbies.leave(lobby, guest.id);
    const table = lobbies.view(lobby, host.id, false).table!;
    expect(table.game === 'chess' && table.view.result).toEqual({ winner: host.id, reason: 'left' });
  });

  it('übersteht unsinnige Züge und Einstellungen in jedem Spiel', () => {
    const guest = join('Gast');
    const junk = [null, 5, 'x', [], {}, { type: 'move' }, { type: 'place', x: -1, y: 1.5 }, { type: 'raise', to: 'a' }];
    const good = {
      blackjack: {},
      poker: { small: 5, seconds: 0 },
      chess: { white: host.id, black: guest.id, minutes: 0, increment: 0 },
      go: { black: host.id, white: guest.id, size: 9, komi: 7.5 },
      shogi: { sente: host.id, gote: guest.id },
    };
    for (const [game, options] of Object.entries(good)) {
      lobbies.setGame(lobby, host.id, game as keyof typeof good);
      if (game !== 'blackjack') for (const bad of junk) expect(lobbies.startGame(lobby, host.id, bad).ok).toBe(false);
      expect(lobbies.startGame(lobby, host.id, options).ok, game).toBe(true);
      for (const bad of junk) expect(lobbies.move(lobby, host.id, keyOf(), bad)).toEqual({ ok: false, error: 'illegal' });
      lobbies.endGame(lobby, host.id);
    }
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
