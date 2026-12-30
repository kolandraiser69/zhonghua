const PIPS: Record<number, [number, number][]> = {
  1: [[0, 0]],
  2: [[-1, -1], [1, 1]],
  3: [[-1, -1], [0, 0], [1, 1]],
  4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
  6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
};

/** Würfel als Teil einer SVG-Zeichnung, 26 × 26. */
export function Die({ value, x, y, used = false }: { value: number; x: number; y: number; used?: boolean }) {
  return (
    <g transform={`translate(${x} ${y})`} opacity={used ? 0.35 : 1}>
      <rect width="26" height="26" rx="6" fill="var(--piece)" stroke="var(--surface)" />
      {PIPS[value]!.map(([px, py]) => (
        <circle key={`${px}${py}`} cx={13 + px * 6.5} cy={13 + py * 6.5} r="2.6" fill="var(--ink)" />
      ))}
    </g>
  );
}
