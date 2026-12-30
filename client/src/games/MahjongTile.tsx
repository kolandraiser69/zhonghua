import type { ReactElement } from 'react';
import type { Tile } from 'shared';
import { useI18n, type MessageKey } from '../i18n/index.ts';
import { TILE_GLYPHS } from './tileGlyphs.ts';

const NUMERALS = [...'一二三四五六七八九'];
const HONORS: Record<string, { glyph: string; red?: boolean; letter?: string; name: MessageKey }> = {
  we: { glyph: '東', letter: 'E', name: 'east' },
  ws: { glyph: '南', letter: 'S', name: 'south' },
  ww: { glyph: '西', letter: 'W', name: 'west' },
  wn: { glyph: '北', letter: 'N', name: 'north' },
  dr: { glyph: '中', red: true, name: 'tile.dr' },
  dg: { glyph: '發', name: 'tile.dg' },
};
const FLOWERS: Record<string, string> = { f: '梅蘭菊竹', g: '春夏秋冬' };

type Spot = [x: number, y: number, red?: boolean];
/** Kreise auf 60 × 80, Größe nach Anzahl. */
const DOTS: Record<number, { r: number; at: Spot[] }> = {
  1: { r: 21, at: [[30, 40, true]] },
  2: { r: 13, at: [[30, 22], [30, 58, true]] },
  3: { r: 10, at: [[15, 17], [30, 40, true], [45, 63]] },
  4: { r: 11, at: [[17, 22], [43, 22], [17, 58], [43, 58]] },
  5: { r: 9.5, at: [[16, 19], [44, 19], [30, 40, true], [16, 61], [44, 61]] },
  6: { r: 9.5, at: [[18, 17], [42, 17], [18, 42, true], [42, 42, true], [18, 64, true], [42, 64, true]] },
  7: { r: 7.5, at: [[14, 13], [30, 20], [46, 27], [19, 47, true], [41, 47, true], [19, 66, true], [41, 66, true]] },
  8: { r: 7.5, at: [13, 31, 49, 67].flatMap((y): Spot[] => [[19, y], [41, y]]) },
  9: { r: 7.5, at: [16, 40, 64].flatMap((y, row): Spot[] => [[13, y, row === 1], [30, y, row === 1], [47, y, row === 1]]) },
};
/** Bambusstäbe, Mitte jedes Stabs. */
const STICKS: Record<number, { h: number; at: Spot[] }> = {
  2: { h: 29, at: [[30, 22], [30, 58]] },
  3: { h: 29, at: [[30, 22], [17, 58], [43, 58]] },
  4: { h: 29, at: [[17, 22], [43, 22], [17, 58], [43, 58]] },
  5: { h: 27, at: [[14, 22], [46, 22], [30, 40, true], [14, 58], [46, 58]] },
  6: { h: 29, at: [22, 58].flatMap((y): Spot[] => [[13, y], [30, y], [47, y]]) },
  7: { h: 19, at: [[30, 16, true], ...[40, 64].flatMap((y): Spot[] => [[13, y], [30, y], [47, y]])] },
  8: { h: 19, at: [[13, 16], [30, 16], [47, 16], [20, 40, true], [40, 40, true], [13, 64], [30, 64], [47, 64]] },
  9: { h: 19, at: [16, 40, 64].flatMap((y): Spot[] => [[13, y], [30, y, true], [47, y]]) },
};
const color = (red?: boolean) => (red ? 'var(--red)' : 'var(--ink)');

function Glyph({ char, x, y, size, red }: { char: string; x: number; y: number; size: number; red?: boolean }) {
  return <path transform={`translate(${x} ${y}) scale(${size / 1000})`} fill={color(red)} d={TILE_GLYPHS[char]} />;
}

function face(tile: Tile): ReactElement | null {
  const n = Number(tile[1]);
  const corner = (text: string, red = false) => (
    <text x="5" y="15" fontSize="14" fontWeight="600" fill={color(red)}>
      {text}
    </text>
  );
  switch (tile[0]) {
    case 'm':
      return (
        <>
          <Glyph char={NUMERALS[n - 1]!} x={14} y={4} size={35} />
          <Glyph char="萬" x={11} y={37} size={38} red />
          {corner(String(n))}
        </>
      );
    case 'p':
      return (
        <>
          {DOTS[n]!.at.map(([x, y, red]) => (
            <g key={`${x}-${y}`} fill="none" stroke={color(red)}>
              <circle cx={x} cy={y} r={DOTS[n]!.r - 1.5} strokeWidth="3" />
              <circle cx={x} cy={y} r={DOTS[n]!.r * 0.3} fill={color(red)} stroke="none" />
            </g>
          ))}
        </>
      );
    case 's':
      if (n === 1) {
        // Ein einzelner Bambus mit Blättern, eigene Zeichnung.
        return (
          <g fill="var(--ink)">
            <path d="M26 74V56h8v18ZM26 53V33h8v20ZM26 30V12h8v18Z" />
            <path fill="var(--red)" d="M36 34c2-10 9-15 18-16-1 10-8 16-18 16ZM24 55C22 45 15 40 6 39c1 10 8 16 18 16Z" />
          </g>
        );
      }
      return (
        <>
          {STICKS[n]!.at.map(([x, y, red]) => {
            const { h } = STICKS[n]!;
            return (
              <g key={`${x}-${y}`} fill={color(red)}>
                <rect x={x - 4} y={y - h / 2} width="8" height={h} rx="3" />
                <rect x={x - 6} y={y - 2} width="12" height="4" rx="2" />
              </g>
            );
          })}
        </>
      );
    case 'f':
    case 'g':
      return (
        <>
          <Glyph char={FLOWERS[tile[0]]![n - 1]!} x={9} y={22} size={42} red={tile[0] === 'f'} />
          {corner(String(n), tile[0] === 'f')}
        </>
      );
    default: {
      const honor = HONORS[tile];
      if (!honor) return <rect x="10" y="12" width="40" height="56" rx="4" fill="none" stroke="var(--ink)" strokeWidth="3" />;
      return (
        <>
          <Glyph char={honor.glyph} x={6} y={18} size={48} red={honor.red ?? false} />
          {honor.letter && corner(honor.letter)}
        </>
      );
    }
  }
}

/** Name eines Ziegels in der gewählten Sprache. */
export function useTileName() {
  const { t } = useI18n();
  return (tile: Tile): string => {
    if ('mpsfg'.includes(tile[0]!)) return t(`tile.${tile[0]}` as MessageKey, { n: Number(tile[1]) });
    return t(HONORS[tile]?.name ?? 'tile.dw');
  };
}

export function MahjongTile({ tile }: { tile: Tile }) {
  const name = useTileName();
  return (
    <svg className="tile" viewBox="0 0 60 80" role="img" aria-label={name(tile)}>
      <rect width="60" height="80" rx="9" fill="var(--piece)" />
      {face(tile)}
    </svg>
  );
}
