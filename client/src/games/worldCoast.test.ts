import { LANDS } from 'shared';
import { expect, it } from 'vitest';
import { COASTS, MAP_H, MAP_W } from './worldCoast.ts';
import { SHAPES } from './worldShapes.ts';

const points = (path: string) => path.slice(1, -1).split('L');

it('zeichnet jedes Gebiet innerhalb der Karte und feiner als am Handy', () => {
  for (const id of LANDS) {
    const list = points(COASTS[id].path);
    expect(list.length).toBeGreaterThan(SHAPES[id].path.split(/[ML]/).length);
    for (const point of list) {
      const [x, y] = point.split(' ').map(Number);
      expect(x! >= -1 && x! <= MAP_W + 1 && y! >= -1 && y! <= MAP_H + 1, `${id} ${point}`).toBe(true);
    }
  }
});

it('lässt zwischen Nachbarn keine Lücke', () => {
  // Eine gemeinsame Grenze hat auf beiden Seiten dieselben Punkte.
  const inner = (a: 'alaska' | 'china' | 'brazil', b: 'canada' | 'india' | 'andes') => {
    const other = new Set(points(COASTS[b].path));
    return points(COASTS[a].path).filter((p) => other.has(p)).length;
  };
  expect(inner('alaska', 'canada')).toBeGreaterThan(4);
  expect(inner('china', 'india')).toBeGreaterThan(4);
  expect(inner('brazil', 'andes')).toBeGreaterThan(4);
});
