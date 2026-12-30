import { GLYPHS } from './glyphs.ts';

/** 中华 als zwei Mahjong-Ziegel. Das rote 中 ist dort der rote Drache. */
export function Brand({ width }: { width: number }) {
  return (
    <svg viewBox="0 0 212 140" width={width} role="img" aria-label="中华">
      <Tile x={0} glyph={GLYPHS.zhong} color="var(--red)" />
      <Tile x={112} glyph={GLYPHS.hua} color="var(--ink)" />
    </svg>
  );
}

function Tile({ x, glyph, color }: { x: number; glyph: string; color: string }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <rect y="12" width="100" height="128" rx="10" fill="var(--muted)" />
      <rect width="100" height="128" rx="10" fill="var(--piece)" />
      <path transform="translate(11 21) scale(.078 .086)" fill={color} d={glyph} />
    </g>
  );
}
