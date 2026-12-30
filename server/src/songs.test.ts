import { describe, expect, it } from 'vitest';
import { Songs } from './songs.ts';

describe('Titelabfrage', () => {
  const ID = 'dQw4w9WgXcQ';
  it('fragt nur gültige Kennungen ab und merkt sich Antworten', async () => {
    const urls: string[] = [];
    const songs = new Songs(async (url) => (urls.push(url), Response.json({ title: 'Lied' })));
    expect(await songs.info('../../evil')).toEqual({ status: 'missing' });
    expect(await songs.info(null)).toEqual({ status: 'missing' });
    expect(await songs.info(ID)).toEqual({ status: 'ok', title: 'Lied' });
    await songs.info(ID);
    expect(urls).toHaveLength(1);
    expect(new URL(urls[0]!).host).toBe('www.youtube.com');
  });
  it('unterscheidet fehlend, gesperrt und gestört', async () => {
    const status = async (code: number) => (await new Songs(async () => new Response('x', { status: code })).info(ID)).status;
    expect([await status(404), await status(401), await status(500), await status(200)]).toEqual(['missing', 'blocked', 'unknown', 'unknown']);
    const broken = new Songs(() => Promise.reject(new Error('weg')));
    expect(await broken.info(ID)).toEqual({ status: 'unknown' });
  });
  it('begrenzt Anfragen pro Minute', async () => {
    let calls = 0;
    let now = 100_000;
    const songs = new Songs(async () => (calls++, Response.json({ title: 'x' })), () => now);
    for (let i = 0; i < 100; i++) await songs.info(`v${String(i).padStart(10, '0')}`);
    expect(calls).toBe(60);
    now += 61_000;
    expect(await songs.info(ID)).toMatchObject({ status: 'ok' });
  });
});
