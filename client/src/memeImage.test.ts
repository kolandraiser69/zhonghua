import { expect, it } from 'vitest';
import { breakLines, memeAddress } from './memeImage.ts';

it('bricht Sprüche um, auch ohne Leerzeichen', () => {
  const fits = (line: string) => [...line].length <= 10;
  expect(breakLines('Wenn der Chef kommt', fits)).toEqual(['Wenn der', 'Chef kommt']);
  expect(breakLines('Donaudampfschiff ahoi', fits)).toEqual(['Donaudampf', 'schiff', 'ahoi']);
  expect(breakLines('老板突然走进来的那一刻', fits)).toEqual(['老板突然走进来的那一', '刻']);
  expect(breakLines('', fits)).toEqual([]);
});
it('unterscheidet Vorlagen und eigene Bilder', () => {
  expect(memeAddress('m-123')).toBe('/api/meme/m-123');
  expect(memeAddress('abc')).toBe('/api/photo/abc');
});
