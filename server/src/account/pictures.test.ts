import { expect, it } from 'vitest';
import { isPublic, parsePictureUrl, Pictures, pictureType, type Picture } from './pictures.ts';

const PNG: Picture = { type: 'image/png', data: Buffer.from('89504e470d0a1a0a', 'hex') };

it('fragt nie eigene oder private Netze ab', () => {
  for (const ip of ['127.0.0.1', '10.1.2.3', '172.20.0.1', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '224.0.0.1', '::1', 'fe80::1', 'fd00::1', '::ffff:127.0.0.1', '64:ff9b::7f00:1', '2002:7f00:1::', 'quatsch']) expect(isPublic(ip), ip).toBe(false);
  for (const ip of ['1.1.1.1', '151.101.1.140', '2606:4700::1111']) expect(isPublic(ip), ip).toBe(true);
  for (const url of ['http://bild.ch/a.png', 'https://127.0.0.1/a.png', 'https://[::1]/a', 'https://2130706433/', 'https://a:b@bild.ch/', 'https://bild.ch:8443/', 'file:///etc/passwd', 'quatsch']) expect(parsePictureUrl(url), url).toBeNull();
  expect(parsePictureUrl('https://bild.ch/a.png?x=1')?.hostname).toBe('bild.ch');
});

it('nimmt nur echte Bilder', () => {
  const pad = (s: string) => Buffer.concat([Buffer.from(s, 'latin1'), Buffer.alloc(40)]);
  expect([pad('GIF89a'), pad('RIFF0000WEBP'), pad('\x89PNG\r\n'), pad('\xff\xd8\xff'), pad('0000ftypavif')].map(pictureType)).toEqual(['image/gif', 'image/webp', 'image/png', 'image/jpeg', 'image/avif']);
  for (const bad of [pad('<svg xmlns='), pad('<html>'), Buffer.alloc(3)]) expect(pictureType(bad)).toBeNull();
});

it('behält das alte Bild, wenn das neue nicht lädt, und holt den Stand nach einem Neustart zurück', async () => {
  const saved = new Map<string, string>();
  const store = {
    enabled: true,
    loadPictures: async () => [...saved].map(([id, picture]) => ({ id, picture })),
    savePicture: async (id: string, url: string | null) => void (url ? saved.set(id, url) : saved.delete(id)),
  };
  let works = true;
  let loads = 0;
  let now = 0;
  const load = async () => (loads++, works ? PNG : null);
  const pictures = new Pictures(store, load, () => now);
  expect(await pictures.set('a', 'https://bild.ch/1')).toBe(true);
  const { id } = await pictures.of('a');
  expect(pictures.face('a', 'abc')).toBe(`abc~${id}`);
  expect([pictures.face('b', 'abc'), pictures.face(null, 'abc')]).toEqual(['abc', 'abc']);
  works = false;
  expect(await pictures.set('a', 'https://bild.ch/2')).toBe(false);
  expect(saved.get('a')).toBe('https://bild.ch/1');
  now += 48 * 60 * 60_000;
  expect(await pictures.get(id!)).toBe(PNG);

  const again = new Pictures(store, load, () => now);
  expect((await again.of('a')).id).toBe(id);
  loads = 0;
  expect(await again.get(id!)).toBeNull();
  expect(await again.get(id!)).toBeNull();
  expect(loads).toBe(1);
  works = true;
  now += 5 * 60_000;
  expect(await again.get(id!)).toBe(PNG);
  await again.set('a', null);
  expect([again.face('a', 'abc'), saved.size, await again.get(id!)]).toEqual(['abc', 0, null]);
});
