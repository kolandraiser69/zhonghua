import { afterEach, describe, expect, it, vi } from 'vitest';
import { Emotes, EMOTES_KEEP_MS } from './emotes.ts';

const reply = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });
const TEMPLATE = 'https://static-cdn.jtvnw.net/emoticons/v2/{{id}}/{{format}}/{{theme_mode}}/{{scale}}';
const LIST = { data: [{ id: '25', name: 'Kappa', format: ['static'] }, { id: 'emotesv2_ab', name: 'Tanz', format: ['static', 'animated'] }, { id: '../x', name: 'Böse' }, { id: '7', name: 'zwei Worte' }], template: TEMPLATE };
const token = (value = 't1') => reply({ access_token: value, expires_in: 5_000_000, token_type: 'bearer' });
afterEach(() => vi.restoreAllMocks());

describe('Emotes', () => {
  it('bleibt ohne Schlüssel aus und fragt niemanden', async () => {
    const load = vi.fn();
    expect(await new Emotes('id', undefined, load).list()).toEqual([]);
    expect(load).not.toHaveBeenCalled();
  });

  it('holt die Liste einmal, prüft sie und verrät keine Schlüssel', async () => {
    const load = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async (url) => (url.includes('oauth2') ? token() : reply(LIST)));
    const emotes = new Emotes('meine-id', 'mein-geheimnis', load, () => 0);
    const [list] = await Promise.all([emotes.list(), emotes.list(), emotes.list()]);
    expect(load).toHaveBeenCalledTimes(2);
    expect(load.mock.calls[1]![1]!.headers).toEqual({ authorization: 'Bearer t1', 'client-id': 'meine-id' });
    expect(list.map((e) => e.name)).toEqual(['Kappa', 'Tanz']);
    expect(list[0]!.dark).toBe('https://static-cdn.jtvnw.net/emoticons/v2/25/static/dark/2.0');
    expect(list[1]!.light).toContain('/animated/light/');
    expect(list[1]!.still.light).toContain('/static/light/');
    expect(JSON.stringify(list)).not.toMatch(/geheimnis|t1|meine-id/);
  });

  it('meldet sich bei abgelaufenem Token neu an und behält nichts über 24 Stunden', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    let now = 0;
    const answers = [token(), reply({}, 401), token('t2'), reply(LIST)];
    const load = vi.fn(async () => answers.shift() ?? reply({}, 503));
    const emotes = new Emotes('id', 'geheim', load, () => now);
    expect(await emotes.list()).toHaveLength(2);
    now = EMOTES_KEEP_MS - 1;
    expect(await emotes.list()).toHaveLength(2);
    const asked = load.mock.calls.length;
    await emotes.list();
    expect(load).toHaveBeenCalledTimes(asked);
    now = EMOTES_KEEP_MS + 1;
    expect(await emotes.list()).toEqual([]);
  });

  it('nimmt keine Bildadressen von anderen Servern', async () => {
    const load = async (url: string) => (url.includes('oauth2') ? token() : reply({ ...LIST, template: 'https://example.com/{{id}}' }));
    expect(await new Emotes('id', 'geheim', load).list()).toEqual([]);
  });
});
