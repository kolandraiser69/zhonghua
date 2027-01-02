import { describe, expect, it } from 'vitest';
import { Memes, MEMES_KEEP_MS, readMemes } from './memes.ts';

const entry = (id: number, more: object = {}) => ({ id: String(id), name: `Vorlage ${id}`, url: `https://i.imgflip.com/${id}.jpg`, width: 600, height: 500, ...more });
const list = (memes: unknown[]) => ({ success: true, data: { memes } });
const many = Array.from({ length: 12 }, (_, i) => entry(i));
const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8]), Buffer.alloc(200)]);

describe('Meme-Vorlagen', () => {
  it('nimmt nur Bilder vom bekannten Server in brauchbarem Format', () => {
    expect(readMemes(list([entry(1), entry(2, { url: 'https://boese.example/2.jpg' }), entry(3, { url: 'http://i.imgflip.com/3.jpg' }), entry(4, { width: 300, height: 1200 }), entry(5, { id: '../5' }), null, 7]))).toEqual([{ id: 'm-1', url: 'https://i.imgflip.com/1.jpg' }]);
    expect(readMemes('x')).toEqual([]);
    expect(readMemes(list([entry(1, { name: 'George Bush 9/11' })]))).toEqual([]);
  });
  it('lädt die Liste einmal am Tag und jedes Bild nur einmal', async () => {
    let now = 0;
    const asked: string[] = [];
    const memes = new Memes(async (url) => {
      asked.push(url);
      return url.includes('api.') ? Response.json(list(many)) : new Response(jpeg);
    }, () => now);
    expect(memes.ids()).toEqual([]);
    await Promise.all([memes.warm(), memes.warm()]);
    expect(memes.ids()).toHaveLength(12);
    await memes.warm();
    await Promise.all([memes.image('m-3'), memes.image('m-3')]);
    expect(await memes.image('m-3')).toMatchObject({ type: 'image/jpeg' });
    expect(await memes.image('m-99')).toBeNull();
    expect(asked).toEqual(['https://api.imgflip.com/get_memes', 'https://i.imgflip.com/3.jpg']);
    now = MEMES_KEEP_MS + 1;
    await memes.warm();
    expect(asked).toHaveLength(3);
  });
  it('kommt ohne Netz aus und weist ab, was kein Bild ist', async () => {
    const broken = new Memes(async () => Promise.reject(new Error('weg')));
    await broken.warm();
    expect(broken.ids()).toEqual([]);
    const odd = new Memes(async (url) => (url.includes('api.') ? Response.json(list(many)) : new Response('<html>'.repeat(40))));
    await odd.warm();
    expect(await odd.image('m-1')).toBeNull();
  });
});
