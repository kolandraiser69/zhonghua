/** Brettformen, die Server und Oberfläche gleich brauchen. */

/** Mühle: drei Ringe zu acht Feldern, im Uhrzeigersinn ab links oben. Lage im Raster 0 bis 6. */
export function millSpot(at: number): { x: number; y: number } {
  const ring = Math.floor(at / 8);
  const [x, y] = [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2], [1, 2], [0, 2], [0, 1]][at % 8]!;
  return { x: ring + x! * (3 - ring), y: ring + y! * (3 - ring) };
}
/** Alle Dreierreihen. */
export const MILLS: readonly (readonly number[])[] = [
  ...[0, 8, 16].flatMap((ring) => [0, 2, 4, 6].map((p) => [ring + p, ring + p + 1, ring + ((p + 2) % 8)])),
  ...[1, 3, 5, 7].map((p) => [p, 8 + p, 16 + p]),
];
/** Felder, die durch eine Linie verbunden sind. */
export function millNear(at: number): number[] {
  const [ring, p] = [Math.floor(at / 8), at % 8];
  const across = p % 2 === 0 ? [] : [ring - 1, ring + 1].filter((r) => r >= 0 && r < 3).map((r) => r * 8 + p);
  return [ring * 8 + ((p + 1) % 8), ring * 8 + ((p + 7) % 8), ...across];
}

/** Halma-Stern aus Sechsecken, 121 Felder. Die dritte Achse ist -q - r. */
export interface Hex {
  q: number;
  r: number;
}
const third = ({ q, r }: Hex): number => -q - r;
export const HALMA_CELLS: readonly Hex[] = Array.from({ length: 17 * 17 }, (_, i) => ({
  q: (i % 17) - 8,
  r: Math.floor(i / 17) - 8,
})).filter((h) => {
  const all = [h.q, h.r, third(h)];
  return all.every((n) => n >= -4) || all.every((n) => n <= 4);
});
/** Zacke 0 bis 5 im Uhrzeigersinn ab oben, sonst null. Gegenüber liegt `+ 3`. */
export function halmaCorner(h: Hex): number | null {
  const s = third(h);
  const at = [h.r < -4, h.q > 4, s < -4, h.r > 4, h.q < -4, s > 4].indexOf(true);
  return at < 0 ? null : at;
}
/** Dreht das Brett um sechstel Kreise im Uhrzeigersinn. */
export function halmaTurn(h: Hex, sixths: number): Hex {
  let { q, r } = h;
  for (let i = 0; i < ((sixths % 6) + 6) % 6; i++) [q, r] = [-r, q + r];
  return { q, r };
}
/** Wer bei wie vielen Personen in welcher Zacke sitzt. */
export const HALMA_SEATS: Record<number, readonly number[]> = {
  2: [3, 0],
  3: [3, 5, 1],
  4: [3, 4, 0, 1],
  5: [3, 4, 5, 0, 1],
  6: [3, 4, 5, 0, 1, 2],
};

/** Ludo: Kreuz im Raster 11 × 11. Ecke 0 ist links unten, dann im Uhrzeigersinn. */
type Spot = { x: number; y: number };
const spin = ({ x, y }: Spot, quarters: number): Spot =>
  quarters % 4 === 0 ? { x, y } : spin({ x: 10 - y, y: x }, (quarters % 4) - 1);
const LEG: readonly [number, number][] = [[4, 10], [4, 9], [4, 8], [4, 7], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6], [0, 5]];
/** Lage einer Figur: -1 zu Hause, 0 bis 39 Laufbahn, 40 bis 43 Ziel. */
export function ludoSpot(corner: number, progress: number, piece = 0): Spot {
  if (progress < 0) return spin({ x: piece % 2, y: 9 + Math.floor(piece / 2) }, corner);
  if (progress >= 40) return spin({ x: 5, y: 9 - (progress - 40) }, corner);
  const [x, y] = LEG[progress % 10]!;
  return spin({ x, y }, corner + Math.floor(progress / 10));
}
export const LUDO_MAX = 4;
export const HALMA_MAX = 6;
export const PAIR_COUNTS = [12, 18, 24] as const;
