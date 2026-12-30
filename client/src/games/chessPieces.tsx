import type { ChessColor, ChessRole } from 'shared';

const BASE = 'M11 37h23a2 2 0 0 1 2 2v2.500H9V39a2 2 0 0 1 2-2Z';

/** Eigene Zeichnungen auf 45 × 45. `cut` sind Innenlinien in der Gegenfarbe. */
export const SHAPES: Record<ChessRole, { body: string; cut?: string }> = {
  p: { body: 'M22.500 9a6 6 0 0 1 3.800 10.600H29v2.800h-2.800c.4 5.800 2.400 10.200 5.800 14.600H13c3.400-4.400 5.400-8.800 5.800-14.600H16v-2.800h2.700A6 6 0 0 1 22.500 9Z' },
  r: { body: 'M11.500 7.500h5.200v4h3.300v-4h5v4h3.300v-4h5.200v9.500l-4 3.200v12l3.500 4.800h-21l3.500-4.800v-12l-4-3.200Z', cut: 'M16 20.200h13M16 32h13' },
  n: { body: 'M13.500 37c0-7 2-10.500 6.500-14.500-3.500.3-6 1.700-8.300 4L7.500 23.500c1-5.500 4-10 8.500-12.500l.8-5.500 4.700 4C30 11 35 18.500 34 37Z', cut: 'M17.500 15.500h.1M25 13c3.500 3.500 5.300 8 5.300 13.500' },
  b: { body: 'M22.500 4.500a2.600 2.600 0 0 1 1.700 4.600c4.600 3 7.300 7.300 7.300 11.700 0 3-1.300 5.200-3.500 6.900h1.800v2.800h-3c.5 2.500 1.700 4.500 3.700 6.500h-16c2-2 3.200-4 3.700-6.500h-3v-2.800H17c-2.200-1.700-3.500-3.900-3.500-6.900 0-4.400 2.700-8.700 7.300-11.700a2.600 2.600 0 0 1 1.700-4.600Z', cut: 'M22.500 14v8.500M18.800 17.700h7.400' },
  q: { body: 'M8 10.500a2.200 2.200 0 1 1 2.500 2.200l5 8.300 1.300-11.700a2.200 2.200 0 1 1 2 0l3.700 9.200 3.700-9.200a2.200 2.200 0 1 1 2 0L29.500 21l5-8.300A2.200 2.200 0 1 1 37 10.500L33.500 28l1 9h-24l1-9Z', cut: 'M12.500 28.500h20M12 33h21' },
  k: { body: 'M21 3h3v3.300h3.500v3H24v4.200c7.500-3.300 13 .4 13 6.500 0 4.200-2.600 7.200-4.500 9.500l1 7.500h-22l1-7.500C10.600 27.200 8 24.200 8 20c0-6.100 5.500-9.800 13-6.500V9.300h-3.500v-3H21Z', cut: 'M22.500 15v13.500M12.500 29h20M12 33h21' },
};

export function ChessPiece({ color, role }: { color: ChessColor; role: ChessRole }) {
  const { body, cut } = SHAPES[role];
  const [fill, line] = color === 'w' ? ['var(--piece)', 'var(--ink)'] : ['var(--ink)', 'var(--piece)'];
  return (
    <svg viewBox="0 0 45 45" className="chessPiece" aria-hidden>
      <g fill={fill} stroke={line} strokeWidth={color === 'w' ? 1.4 : 1} strokeLinejoin="round" strokeLinecap="round">
        <path d={body} />
        <path d={BASE} />
        {cut && <path d={cut} fill="none" strokeWidth={role === 'n' ? 2 : 1.4} />}
      </g>
    </svg>
  );
}
