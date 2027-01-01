import { useState } from 'react';
import { Press } from '../ui/Press.tsx';

/** Nur in der Scherzsprache zu sehen, darum nicht in den Sprachdateien. */
const LINES = [
  'Okaeri, Senpai!',
  'I-ich hab nicht auf dich gewartet, baka!',
  'Heute gewinnst du, hontou ni!',
  'Ohne Nakama kein Geemu.',
  'Chips sind kein Okane, desu.',
  'Nani?! Du bist noch wach?',
  'Ganbatte, Noah-sama!',
  'Mein Powerlevel ist heute kawaii.',
];
const MOODS = ['open', 'smile', 'wink'] as const;
type Mood = (typeof MOODS)[number];

const INK = '#4a1236';

/** Eigene Figur: Miko, halb Katze, ganz peinlich. Antippen wechselt Spruch und Gesicht. */
export function Mascot() {
  const [n, setN] = useState(() => new Date().getDate());
  return (
    <div className="weebMascot">
      <p className="weebBubble" role="status" key={n}>
        {LINES[n % LINES.length]}
      </p>
      <Press kind="play" className="weebMiko" aria-label="Miko" onClick={() => setN(n + 1)}>
        <Miko mood={MOODS[n % MOODS.length]!} />
      </Press>
    </div>
  );
}

export function Miko({ mood }: { mood: Mood }) {
  return (
    <svg viewBox="0 0 240 230" aria-hidden stroke={INK} strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">
      {/* Zöpfe */}
      <path fill="#ff8fc0" d="M58 92C18 82 2 120 12 158 18 186 8 200 2 208 30 212 52 194 54 166 56 146 60 130 68 120Z" />
      <path fill="#ff8fc0" d="M182 92C222 82 238 120 228 158 222 186 232 200 238 208 210 212 188 194 186 166 184 146 180 130 172 120Z" />
      <path fill="none" stroke="#e0559a" d="M30 116C24 136 30 160 24 186M210 116C216 136 210 160 216 186" />
      {/* Kleid mit Matrosenkragen */}
      <path fill="#fffafd" d="M84 176C66 184 54 206 50 232H190C186 206 174 184 156 176Z" />
      <path fill="#6a4bc4" d="M88 174 120 208 152 174 174 186 150 222 120 210 90 222 66 186Z" />
      <path fill="none" stroke="#fffafd" strokeWidth="3" d="M78 190 94 211 120 200 146 211 162 190" />
      {/* Hinterkopf und Ohren */}
      <path fill="#ff8fc0" d="M56 62 52 8C74 12 94 26 104 42M184 62 188 8C166 12 146 26 136 42" />
      <path fill="#ffd3e4" stroke="none" d="M64 48 63 24C74 28 84 35 90 43ZM176 48 177 24C166 28 156 35 150 43Z" />
      <path fill="#ff8fc0" d="M120 28C72 28 46 62 48 108 49 132 60 150 76 158H164C180 150 191 132 192 108 194 62 168 28 120 28Z" />
      {/* Gesicht */}
      <path fill="#ffe7da" d="M62 100C60 144 88 176 120 180 152 176 180 144 178 100 176 72 150 58 120 58 90 58 64 72 62 100Z" />
      <Eye x={91} closed={mood === 'smile'} />
      <Eye x={149} closed={mood !== 'open'} />
      <g stroke="#ff6f9f" strokeWidth="3">
        <path d="M70 142l4-7M78 144l4-7M86 145l4-7M150 145l4-7M158 144l4-7M166 142l4-7" />
      </g>
      {mood === 'smile' ? (
        <path fill="#c2405f" d="M107 148Q120 154 133 148 131 167 120 167 109 167 107 148Z" />
      ) : (
        <path fill="none" strokeWidth="3.500" d="M106 149Q113 157 120 149 127 157 134 149" />
      )}
      {/* Pony */}
      <path fill="#ff8fc0" d="M58 116C54 70 82 40 120 40 158 40 186 70 182 116 176 104 170 94 162 86 162 96 160 102 158 106 150 94 142 86 134 82 134 90 132 98 128 104 122 94 114 86 106 82 106 92 102 100 96 106 92 100 88 94 86 86 74 94 64 104 58 116Z" />
      <path fill="none" stroke="#ffd3e4" strokeWidth="6" d="M84 66Q100 54 118 54" />
      {/* Schleifen und Glöckchen */}
      <Bow x={56} y={88} />
      <Bow x={184} y={88} />
      <path fill="#e0336e" d="M120 200 98 188V214ZM120 200 142 188V214Z" />
      <circle cx="120" cy="201" r="9" fill="#ffd35c" />
      <path strokeWidth="3" d="M113 202H127M120 202V207" />
    </svg>
  );
}

function Eye({ x, closed }: { x: number; closed: boolean }) {
  if (closed) return <path fill="none" strokeWidth="5" d={`M${x - 15} 126Q${x} 106 ${x + 15} 126`} />;
  return (
    <g>
      <ellipse cx={x} cy="122" rx="14" ry="19" fill="#6a4bc4" />
      <ellipse cx={x} cy="132" rx="9" ry="8" fill="#b79cff" stroke="none" />
      <ellipse cx={x} cy="121" rx="6" ry="9" fill={INK} stroke="none" />
      <circle cx={x - 5} cy="113" r="6" fill="#fff" stroke="none" />
      <circle cx={x + 6} cy="130" r="3" fill="#fff" stroke="none" />
      <path fill="none" strokeWidth="6" d={`M${x - 17} 114Q${x} 92 ${x + 17} 114`} />
    </g>
  );
}

function Bow({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`} fill="#e0336e">
      <path d="M0 0-18-12V12ZM0 0 18-12V12Z" />
      <circle r="6" />
    </g>
  );
}
