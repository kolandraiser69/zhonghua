import { expect, it } from 'vitest';
import { floodMask, hexOf, ownColor } from './ink.ts';

/** `#` ist Strich, alles andere Papier. */
const flood = (rows: string[], x: number, y: number) => {
  const width = rows[0]!.length;
  const data = new Uint8ClampedArray([...rows.join('')].flatMap((c) => (c === '#' ? [21, 23, 26, 255] : c === '~' ? [225, 222, 215, 255] : [237, 234, 227, 255])));
  const mask = floodMask(data, width, rows.length, x, y);
  return rows.map((_, r) => [...mask.slice(r * width, (r + 1) * width)].join(''));
};

it('füllt nur die Fläche, die zusammenhängt', () => {
  const rows = ['.......', '.#####.', '.#...#.', '.#.#.#.', '.#####.', '.......'];
  expect(flood(rows, 2, 2)).toEqual(['0000000', '0000000', '0011100', '0010100', '0000000', '0000000']);
  expect(flood(rows, 0, 0)).toEqual(['1111111', '1000001', '1000001', '1000001', '1000001', '1111111']);
  expect(flood(rows, 1, 1)).toEqual(['0000000', '0111110', '0100010', '0101010', '0111110', '0000000']);
});
it('läuft um Ecken, nie über Eck und nimmt weiche Ränder mit', () => {
  expect(flood(['.#.', '.#.', '...'], 0, 0)).toEqual(['101', '101', '111']);
  expect(flood(['.#', '#.'], 0, 0)).toEqual(['10', '00']);
  expect(flood(['.~#'], 0, 0)).toEqual(['110']);
});
it('rechnet eigene Farben hin und zurück', () => {
  for (const hex of ['#000000', '#00000a', '#7ec8e3', '#ffffff']) expect(hexOf(ownColor(hex))).toBe(hex);
});
