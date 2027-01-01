import { describe, expect, it } from 'vitest';
import type { LockView } from 'shared';
import { Diary, type DiaryRow } from './diary.ts';
import { Lobbies } from './lobbies.ts';

const AVATAR = 'abc';
const seen = (lobbies: Lobbies, lobby: Parameters<Lobbies['view']>[0], id: string) => lobbies.view(lobby, id, false).table!.view as LockView;

describe('Tageswort über die Lobby hinaus', () => {
  const open = (lobbies: Lobbies, account: string | null, device: string) => {
    const made = lobbies.create({ name: 'Ana', avatar: AVATAR }, `netz${device}`, { account, device });
    if (!made.ok) throw new Error(made.error);
    const { lobby, member } = made.data;
    lobbies.setGame(lobby, member.id, 'lock');
    expect(lobbies.startGame(lobby, member.id, { mode: 'daily', language: 'de' }).ok).toBe(true);
    return { lobby, id: member.id };
  };
  const guess = (lobbies: Lobbies, { lobby, id }: ReturnType<typeof open>, word: string) =>
    lobbies.move(lobby, id, lobbies.view(lobby, id, false).table!.key, { type: 'guess', word });

  it('zählt Versuche in einer zweiten Lobby weiter, bei anderen nicht', () => {
    const lobbies = new Lobbies(() => 1_800_000_000_000);
    const first = open(lobbies, null, 'handy');
    expect(guess(lobbies, first, 'birne').ok).toBe(true);
    const again = open(lobbies, null, 'handy');
    expect(seen(lobbies, again.lobby, again.id).seats[0]!.tries).toEqual(['birne']);
    const other = open(lobbies, null, 'laptop');
    expect(seen(lobbies, other.lobby, other.id).seats[0]!.tries).toEqual([]);
  });

  it('speichert nur Konten und lädt sie nach einem Neustart', async () => {
    const rows: DiaryRow[] = [];
    const store = { load: async () => rows, save: async (row: DiaryRow) => void rows.push(row) };
    const diary = new Diary('geheim', store);
    const lobbies = new Lobbies(() => 1_800_000_000_000, undefined, undefined, diary);
    guess(lobbies, open(lobbies, 'konto1', 'handy'), 'birne');
    guess(lobbies, open(lobbies, null, 'laptop'), 'lampe');
    await diary.close();
    expect(rows).toEqual([{ userId: 'konto1', key: expect.stringMatching(/^de:\d{4}-\d\d-\d\d$/), tries: 'birne' }]);
    const later = new Diary('geheim', store);
    await Promise.resolve();
    await Promise.resolve();
    expect(later.read({ account: 'konto1', device: '' }, rows[0]!.key)).toEqual(['birne']);
  });

  it('würfelt mit demselben Geheimnis immer gleich, mit einem anderen nicht', () => {
    const numbers = (secret: string) => Array.from({ length: 20 }, (_, i) => new Diary(secret).fixed(`de:${i}`, 1_000));
    expect(numbers('a')).toEqual(numbers('a'));
    expect(numbers('a')).not.toEqual(numbers('b'));
  });
});
