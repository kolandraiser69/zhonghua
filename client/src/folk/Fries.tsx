import { useState } from 'react';
import { Press } from '../ui/Press.tsx';

/** Nur in dieser Sprache zu sehen, darum nicht in den Sprachdateien. */
const LINES = [
  'Dobro došli kod Dina!',
  'Pomfrit je skoro gotov. Skoro.',
  'Duplo soli? Nema problema.',
  'Ko izgubi, plaća ćevape.',
  'Polako, ulje se još grije.',
  'Kečap je gratis, pobjeda nije.',
  'Jedna velika i jedan blef, molim!',
  'Kod Dina svi dobiju još jednu šansu.',
];
const INK = '#0b1b4d';

/** Eigene Figur: eine Tüte Pommes, deren Karton die Flagge ist. Antippen wechselt Spruch und Gesicht. */
export function Fries() {
  const [n, setN] = useState(() => new Date().getDate());
  return (
    <div className="friesSpot">
      <p className="friesBubble" role="status" key={n}>
        {LINES[n % LINES.length]}
      </p>
      <Press kind="play" className="friesDin" aria-label="Din" onClick={() => setN(n + 1)}>
        <Din cool={n % 2 === 0} />
      </Press>
    </div>
  );
}

const STICKS = [[52, 46, -9], [68, 26, -5], [84, 38, 3], [99, 16, -2], [114, 32, 4], [129, 20, 2], [144, 40, 7], [158, 52, 11]] as const;

function Din({ cool }: { cool: boolean }) {
  return (
    <svg viewBox="0 0 240 230" aria-hidden stroke={INK} strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">
      {/* Fähnchen in der rechten Hand */}
      <g transform="rotate(12 206 130)">
        <path d="M206 176V58" strokeWidth="6" />
        <g className="friesFlag">
          <path fill="#1b45b4" d="M206 60Q218 52 232 58T258 56V96Q246 104 232 98T206 100Z" transform="translate(412 0) scale(-1 1)" />
          <path fill="#fecb00" strokeWidth="3" d="M198 62 166 59 196 94Z" />
        </g>
      </g>
      {STICKS.map(([x, y, turn], i) => (
        <rect key={x} x={x} y={y} width="15" height="100" rx="3" fill={i % 2 ? '#ffd866' : '#f5b91f'} transform={`rotate(${turn} ${x} 120)`} />
      ))}
      {/* Karton: Blau, gelbes Dreieck, Sterne am Rand */}
      <path fill="#1b45b4" d="M40 92Q112 128 184 92L168 214Q112 226 56 214Z" />
      <path fill="#fecb00" d="M92 113 178 96 166 214 158 216Z" />
      <g fill="#fff" stroke="none">
        {[[74, 116], [56, 122], [64, 198], [138, 210]].map(([x, y]) => (
          <path key={x} transform={`translate(${x} ${y}) scale(.62)`} d="M0-11 3-3.500 11-3.500 4.500 1.500 7 9.500 0 4.500-7 9.500-4.500 1.500-11-3.500-3-3.500Z" />
        ))}
      </g>
      {/* Gesicht */}
      {cool ? (
        <path fill={INK} d="M66 136H158L152 158Q140 168 124 160L114 146 104 160Q88 168 74 158Z" />
      ) : (
        <>
          <circle cx="90" cy="148" r="14" fill="#fff" />
          <circle cx="134" cy="148" r="14" fill="#fff" />
          <circle cx="93" cy="150" r="6" fill={INK} stroke="none" />
          <circle cx="137" cy="150" r="6" fill={INK} stroke="none" />
          <path fill="none" d="M74 126 98 130M150 126 126 130" strokeWidth="6" />
        </>
      )}
      <path fill="#b93a32" d="M88 178Q112 190 136 178 133 204 112 204 91 204 88 178Z" />
      <path fill="#fff" strokeWidth="3" d="M94 181Q112 188 130 181L128 188Q112 194 96 188Z" />
      {/* Arme */}
      <path fill="none" strokeWidth="13" d="M48 158Q20 166 24 134M176 158Q200 168 196 146" />
      <path fill="none" stroke="#ffd866" strokeWidth="7" d="M46 158Q20 166 24 134M178 158Q200 168 196 146" />
      <circle cx="24" cy="130" r="9" fill="#ffd866" />
      <circle cx="197" cy="142" r="9" fill="#ffd866" />
    </svg>
  );
}
