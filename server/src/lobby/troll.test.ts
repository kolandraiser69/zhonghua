import { beforeEach, expect, it } from 'vitest';
import { LUCK_GAMES, PRANK_MS, START_CHIPS, type GameId } from 'shared';
import type { MatchReport } from './matches.ts';
import { Lobbies, type Lobby, type Member } from './lobbies.ts';

let now = 0;
let lobbies: Lobbies;
let reports: MatchReport[];
beforeEach(() => {
  now = 1_000_000;
  reports = [];
  lobbies = new Lobbies(() => now, (m) => reports.push(m));
});
function table(game: GameId, options: object | ((ids: string[]) => object) = {}) {
  const made = lobbies.create({ name: 'Admin', avatar: 'a' }, 'x', { account: 'A', admin: true, device: 'd1' });
  if (!made.ok) throw new Error(made.error);
  const { lobby, member: boss } = made.data;
  const other = lobbies.join(lobby.code, { name: 'Nils', avatar: 'b' }, { account: 'B', device: 'd2' });
  if (!other.ok) throw new Error(other.error);
  lobbies.setGame(lobby, boss.id, game);
  const ids = [boss.id, other.data.member.id];
  expect(lobbies.startGame(lobby, boss.id, typeof options === 'function' ? options(ids) : options)).toMatchObject({ ok: true });
  return { lobby, boss, friend: other.data.member };
}
const act = (lobby: Lobby, who: Member, wish: Parameters<Lobbies['prankster']>[3], owner = who.admin) => lobbies.prankster(lobby, owner, who.id, wish);
const move = (lobby: Lobby, who: Member, input: unknown) => lobbies.move(lobby, who.id, lobbies.keyFor(lobby, who.id), input);

it('ist nur für Admins da und verrät sich nicht', () => {
  const { lobby, boss, friend } = table('roulette');
  expect(act(lobby, friend, { type: 'prank', prank: 'flip' })).toMatchObject({ error: 'notAllowed' });
  expect(act(lobby, boss, { type: 'luck', to: friend.id, luck: -1 })).toMatchObject({ ok: true });
  const seen = lobbies.view(lobby, friend.id, false);
  expect(seen).toMatchObject({ troll: null, prank: null, reveal: null, effects: { unranked: false } });
  expect(lobbies.view(lobby, boss.id, true).troll).toMatchObject({ active: true, luck: { [friend.id]: -1 } });
});

it('verdreht Namen und Avatare nur in der Anzeige und hört von selbst auf', () => {
  const { lobby, boss, friend } = table('roulette');
  act(lobby, boss, { type: 'prank', prank: 'names' });
  const names = () => lobbies.view(lobby, friend.id, false).members.map((m) => m.name);
  expect(names()).toEqual(['nimdA', 'sliN']);
  expect(act(lobby, boss, { type: 'prank', prank: 'swap' })).toMatchObject({ error: 'tooFast' });
  expect(lobbies.wakeAt(lobby)).toBe(now + PRANK_MS);
  now += PRANK_MS;
  lobbies.wake(lobby);
  expect(names()).toEqual(['Admin', 'Nils']);
  act(lobby, boss, { type: 'prank', prank: 'swap' });
  expect(lobbies.view(lobby, friend.id, false).members.map((m) => m.avatar)).toEqual(['b', 'a']);
  expect(lobby.members.map((m) => m.avatar)).toEqual(['a', 'b']);
  act(lobby, boss, { type: 'reveal' });
  expect(lobbies.view(lobby, friend.id, false)).toMatchObject({ prank: null, reveal: { name: 'Admin', pranks: ['names', 'swap'], restored: false } });
  // Ohne gelenktes Glück läuft das Spiel weiter.
  expect(lobby.table).not.toBeNull();
});

it.each([1, -1] as const)('lenkt das Glück (%i), stellt danach die Chips zurück und zählt nicht', (luck) => {
  const { lobby, boss, friend } = table('pegs');
  friend.chips = 5_000;
  act(lobby, boss, { type: 'luck', to: friend.id, luck });
  for (let i = 0; i < 20; i++) {
    expect(move(lobby, friend, { type: 'drop', risk: 'low', balls: 10, stake: 10, n: lobbyN(lobby, friend) })).toMatchObject({ ok: true });
    now += 60_000;
    lobbies.wake(lobby);
  }
  expect(Math.sign(friend.chips - 5_000)).toBe(luck);
  lobbies.giveChips(lobby, true, friend.id, 50);
  expect(act(lobby, boss, { type: 'reveal' })).toMatchObject({ ok: true });
  expect(friend.chips).toBe(5_050);
  expect(boss.chips).toBe(START_CHIPS);
  expect(lobby.table).toBeNull();
  expect(reports).toEqual([]);
  expect(lobbies.view(lobby, friend.id, false).reveal).toMatchObject({ restored: true, luck: [{ name: 'Nils', luck }] });
});

it('zählt offene Einsätze zum alten Stand', () => {
  const { lobby, boss, friend } = table('pegs');
  move(lobby, friend, { type: 'drop', risk: 'low', balls: 1, stake: 100, n: lobbyN(lobby, friend) });
  const owed = lobbies.view(lobby, friend.id, false);
  expect(owed.members[1]!.chips).toBe(START_CHIPS - 100);
  act(lobby, boss, { type: 'luck', to: friend.id, luck: 1 });
  const before = lobby.troll!.before!.get(friend.id)!;
  expect(before).toBeGreaterThan(START_CHIPS - 100);
  lobbies.endGame(lobby, boss.id);
  expect(friend.chips).toBe(before);
  expect(lobby.reveal).toMatchObject({ restored: true });
});

it('fliegt auf, wenn der Admin geht', () => {
  const { lobby, boss, friend } = table('roulette');
  act(lobby, boss, { type: 'luck', to: boss.id, luck: 1 });
  lobbies.leave(lobby, boss.id);
  expect(lobbies.view(lobby, friend.id, false).reveal).toMatchObject({ name: 'Admin', restored: true });
  expect(lobby.troll).toBeNull();
});

it('lenkt keine Spiele mit verdeckten Karten', () => {
  for (const game of ['poker', 'blackjack', 'skat', 'mahjong', 'lastcard'] as const) expect(LUCK_GAMES).not.toContain(game);
  const { lobby, boss, friend } = table('blackjack');
  expect(act(lobby, boss, { type: 'luck', to: friend.id, luck: 1 })).toMatchObject({ error: 'invalid' });
});

it('gibt beim Ludo bessere Würfe', () => {
  const rolls = (luck: 1 | -1) => {
    const { lobby, boss, friend } = table('ludo', (ids) => ({ players: ids }));
    for (const who of [boss, friend]) act(lobby, boss, { type: 'luck', to: who.id, luck });
    let sum = 0;
    let n = 0;
    for (let i = 0; i < 30; i++) {
      const t = lobbies.view(lobby, '', false).table as { view: { turn: string; die: number | null; options: number[]; rolls: number; last: { die: number } | null } };
      const who = lobby.members.find((m) => m.id === t.view.turn)!;
      const r = t.view.die === null ? move(lobby, who, { type: 'roll' }) : move(lobby, who, { type: 'move', piece: (lobbies.view(lobby, who.id, false).table as typeof t).view.options[0] });
      if (!r.ok) throw new Error(r.error);
      const next = (lobbies.view(lobby, '', false).table as typeof t).view;
      if (next.rolls > t.view.rolls) {
        sum += next.die ?? next.last!.die;
        n++;
      }
    }
    return sum / n;
  };
  expect(rolls(1)).toBeGreaterThan(5);
  expect(rolls(-1)).toBeLessThan(2);
});

const lobbyN = (lobby: Lobby, who: Member) => (lobbies.view(lobby, who.id, false).table as { view: { mine: { n: number } } }).view.mine.n;
