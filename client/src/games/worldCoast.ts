import { LANDS, type LandId } from 'shared';
import { SHAPES } from './worldShapes.ts';

/** Die Karte fürs Handy ist hochkant. Am PC wird sie in die Breite gezogen und bekommt unruhige Küsten. */
export const WIDE = 1.9;
export const MAP_W = 380 * WIDE;
export const MAP_H = 424;

type Point = readonly [number, number];
const read = (path: string): Point[] => [...path.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((m) => [Number(m[1]) * WIDE, Number(m[2])]);

/** Immer derselbe Wert für dieselbe Kante, damit Nachbarn genau aneinander liegen. Zwischen -1 und 1. */
function chance(a: Point, b: Point): number {
  const n = Math.sin(a[0] * 12.9898 + a[1] * 78.233 + b[0] * 37.719 + b[1] * 4.581) * 43758.5453;
  return (n - Math.floor(n)) * 2 - 1;
}

/** Teilt eine Kante und rückt die Mitte etwas zur Seite, mehrmals hintereinander. */
function bend(a: Point, b: Point, depth: number): Point[] {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (depth === 0 || long < 7) return [a];
  const turned = a[0] > b[0] || (a[0] === b[0] && a[1] > b[1]);
  const [p, q] = turned ? [b, a] : [a, b];
  const off = chance(p, q) * 0.13;
  const mid: Point = [(p[0] + q[0]) / 2 - (q[1] - p[1]) * off, (p[1] + q[1]) / 2 + (q[0] - p[0]) * off];
  return [...bend(a, mid, depth - 1), ...bend(mid, b, depth - 1)];
}

function coast(id: LandId): string {
  const corners = read(SHAPES[id].path);
  const points = corners.flatMap((corner, i) => bend(corner, corners[(i + 1) % corners.length]!, 4));
  return `M${points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z`;
}

export const COASTS = Object.fromEntries(LANDS.map((id) => [id, { path: coast(id), x: SHAPES[id].x * WIDE, y: SHAPES[id].y }])) as Record<
  LandId,
  { path: string; x: number; y: number }
>;
