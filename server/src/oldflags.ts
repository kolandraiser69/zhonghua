import type { OldFlagId } from 'shared';

/** Historische Flaggen, alle selbst gezeichnet und vereinfacht, wie die heutigen im Format 4:3. */
const W = 640;
const H = 480;
const bands = (...colors: string[]) => colors.map((c, i) => `<path fill="${c}" d="M0 ${(H / colors.length) * i}h${W}v${H / colors.length + 1}H0z"/>`).join('');
const poles = (...colors: string[]) => colors.map((c, i) => `<path fill="${c}" d="M${(W / colors.length) * i} 0h${W / colors.length + 1}v${H}H${(W / colors.length) * i}z"/>`).join('');
const box = (fill: string, x: number, y: number, w: number, h: number) => `<path fill="${fill}" d="M${x} ${y}h${w}v${h}H${x}z"/>`;
const plain = (fill: string) => box(fill, 0, 0, W, H);
const disc = (fill: string, x: number, y: number, r: number) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const points = (x: number, y: number, r: number, n: number, inner: number, turn = 0) =>
  Array.from({ length: n * 2 }, (_, i) => {
    const a = (Math.PI * i) / n - Math.PI / 2 + turn;
    const d = i % 2 ? r * inner : r;
    return `${(x + d * Math.cos(a)).toFixed(1)},${(y + d * Math.sin(a)).toFixed(1)}`;
  }).join(' ');
const star = (fill: string, x: number, y: number, r: number, n = 5, inner = 0.382, extra = '') => `<polygon fill="${fill}" points="${points(x, y, r, n, inner)}"${extra}/>`;
const cross = (fill: string, x: number, y: number, thick: number) => box(fill, 0, y - thick / 2, W, thick) + box(fill, x - thick / 2, 0, thick, H);
const line = (stroke: string, width: number, d: string) => `<path fill="none" stroke="${stroke}" stroke-width="${width}" d="${d}"/>`;

/** Hammer und Sichel mit Stern darüber, Mitte bei x, y. */
const sickle = (x: number, y: number, s: number) =>
  `<g transform="translate(${x} ${y}) scale(${s})" fill="#ffd700"><path d="M6-46C38-38 54-6 40 22 27 47-6 54-30 36l-12 14-9-8 13-14-7-9 10-8c13 20 38 22 51 4C31-5 27-28 6-46z"/><path d="M-44-22l22-22 14 8-10 10L48 40l-10 10-66-66-8 8z"/><polygon points="${points(0, -76, 20, 5, 0.382)}"/><polygon fill="#cc0000" points="${points(0, -76, 11, 5, 0.382)}"/></g>`;
const LILY = 'M0-46C10-30 15-18 9-2 20-20 42-18 40 2 39 14 26 18 20 9 20 18 12 19 7 16L13 40H-13L-7 16C-12 19-20 18-20 9-26 18-39 14-40 2-42-18-20-20-9-2-15-18-10-30 0-46z';
const lily = (x: number, y: number, s: number) => `<path fill="#f0c400" transform="translate(${x} ${y}) scale(${s})" d="${LILY}"/>`;
const wave = (fill: string, y: number, h: number, up: number) => {
  const edge = (at: number) => `C107 ${at - up} 213 ${at - up} 320 ${at}S533 ${at + up} 640 ${at}`;
  return `<path fill="${fill}" d="M0 ${y}${edge(y)}v${h}C533 ${y + h + up} 427 ${y + h + up} 320 ${y + h}S107 ${y + h - up} 0 ${y + h}z"/>`;
};
/** Ausgeschnittene Mitte: Das Wappen wurde herausgetrennt. */
const hole = (flag: string, r: number) => `<defs><mask id="m">${plain('#fff')}${disc('#000', 320, 240, r)}</mask></defs><g mask="url(#m)">${flag}</g>`;
const rays = Array.from({ length: 11 }, (_, i) => {
  const a = Math.PI + (Math.PI * i) / 10;
  const p = (d: number, off: number) => `${(320 + d * Math.cos(a + off)).toFixed(1)},${(304 + d * Math.sin(a + off)).toFixed(1)}`;
  return `<polygon fill="#fcdd09" points="${p(62, -0.1)} ${p(112, 0)} ${p(62, 0.1)}"/>`;
}).join('');
const patty = (x: number, y: number) => `<path fill="#fff" transform="translate(${x} ${y})" d="M-16-50h32L7-7 50-16v32L7 7l9 43h-32L-7 7l-43 9v-32l43 9z"/>`;

export const OLD_FLAG_ART: Record<OldFlagId, string> = {
  su: plain('#cc0000') + sickle(120, 138, 1),
  sfry: bands('#003893', '#fff', '#de0000') + star('#fcd115', 320, 246, 150) + star('#de0000', 320, 246, 126),
  fry: bands('#003893', '#fff', '#de0000'),
  ddr:
    bands('#000', '#dd0000', '#ffce00') +
    disc('#dd0000', 320, 240, 96) +
    `<circle cx="320" cy="240" r="98" fill="none" stroke="#e8b923" stroke-width="20" stroke-dasharray="12 3"/><path fill="#dd0000" d="M296 318h48v36h-48z"/>` +
    line('#000', 8, 'M296 324h48') + line('#ffce00', 8, 'M296 334h48') +
    `<path fill="#e8b923" d="M280 178h80v30h-32v104h-16V208h-32z"/>` +
    line('#e8b923', 8, 'M320 196L270 300M320 196l50 104') + disc('#e8b923', 320, 192, 10),
  kaiser: bands('#000', '#fff', '#dd0000'),
  habsburg: bands('#000', '#ffd400'),
  italy:
    poles('#009246', '#fff', '#ce2b37') +
    `<path fill="#0b3d91" d="M238 130h164v130c0 56-38 84-82 104-44-20-82-48-82-104z"/><path fill="#d8001f" d="M252 144h136v116c0 46-30 70-68 88-38-18-68-42-68-88z"/><path fill="#fff" d="M304 144h32v76h52v32h-52v88l-16 8-16-8v-88h-52v-32h52z"/>`,
  russia: bands('#000', '#ffcc00', '#fff'),
  zaire:
    plain('#00a651') + disc('#fcd116', 320, 240, 150) +
    `<path fill="#8b4a1c" d="M236 322l66-84-8-22 14-18 34 4 8 26-22 18-54 92z"/><path fill="#5b3413" d="M300 300l34-106 16 5-34 106z"/><path fill="#ce1021" d="M338 200c-20-28 2-46 4-72 20 14 18 28 34 30 2-8 0-14-2-20 30 32 12 68-20 70z"/>`,
  svietnam: plain('#ffde00') + [176, 224, 272].map((y) => box('#da251d', 0, y, W, 32)).join(''),
  syemen: bands('#ce1126', '#fff', '#000') + '<path fill="#6ab2e7" d="M0 0l280 240L0 480z"/>' + star('#ce1126', 96, 244, 56),
  nyemen: bands('#ce1126', '#fff', '#000') + star('#007a3d', 320, 246, 76),
  uar: bands('#ce1126', '#fff', '#000') + star('#007a3d', 210, 246, 62) + star('#007a3d', 430, 246, 62),
  libya: plain('#239e46'),
  texas: box('#fff', 200, 0, 440, 240) + box('#bf0a30', 200, 240, 440, 240) + box('#002868', 0, 0, 214, H) + star('#fff', 107, 246, 80),
  britain: plain('#0b2a6f') + line('#fff', 96, 'M0 0l640 480M640 0L0 480') + cross('#fff', 320, 240, 150) + cross('#c8102e', 320, 240, 92),
  usa:
    Array.from({ length: 13 }, (_, i) => box(i % 2 ? '#fff' : '#b22234', 0, (H / 13) * i, W, H / 13 + 0.5)).join('') +
    box('#3c3b6e', 0, 0, 300, (H / 13) * 7) +
    Array.from({ length: 13 }, (_, i) => star('#fff', 150 + 92 * Math.sin((Math.PI * 2 * i) / 13), 130 - 92 * Math.cos((Math.PI * 2 * i) / 13), 18)).join(''),
  spain: bands('#d3101b', '#f7c600', '#5b2a6e'),
  belarus: bands('#fff', '#da0c20', '#fff'),
  georgia: plain('#7c1a30') + box('#000', 0, 0, 260, 100) + box('#fff', 0, 100, 260, 100),
  manchukuo: plain('#fcd116') + ['#da251d', '#00308f', '#fff', '#000'].map((c, i) => box(c, 0, 60 * i, 290, 60)).join(''),
  china: bands('#df1b12', '#ffb600', '#01639d', '#fff', '#000'),
  rwanda: poles('#ce1126', '#fcd116', '#00a651') + '<path fill-rule="evenodd" d="M262 140h64c44 0 66 22 66 58 0 28-14 46-38 54l46 88h-48l-40-82h-8v82h-42zm42 36v48h18c18 0 28-8 28-24s-10-24-28-24z"/>',
  congo: plain('#4189dd') + star('#ffd100', 320, 252, 150),
  biafra: bands('#e4002b', '#000', '#00843d') + '<path fill="#fcdd09" d="M264 304a56 56 0 0 1 112 0z"/>' + rays + box('#fcdd09', 200, 304, 240, 14),
  egypt: plain('#006233') + disc('#fff', 290, 240, 140) + disc('#006233', 332, 240, 116) + star('#fff', 318, 184, 30) + star('#fff', 318, 300, 30) + star('#fff', 394, 242, 30),
  ghana: bands('#ce1126', '#fcd116', '#006b3f') + star('#000', 230, 246, 70) + star('#000', 410, 246, 70),
  westindies: plain('#0033a0') + [70, 155, 285, 370].map((y) => wave('#fff', y, 32, 26)).join('') + disc('#ff9e1b', 320, 240, 100),
  tanganyika: box('#1eb53a', 0, 0, W, 190) + box('#fcd116', 0, 180, W, 24) + box('#000', 0, 204, W, 72) + box('#fcd116', 0, 276, W, 24) + box('#1eb53a', 0, 300, W, 180),
  transvaal: bands('#d0103a', '#fff', '#003da5') + box('#009543', 0, 0, 160, H),
  danzig: plain('#d2001f') + '<path fill="#f7c600" d="M132 128l-10-62 30 24 24-44 24 44 30-24-10 62z"/>' + patty(176, 208) + patty(176, 332),
  saar: box('#0a3f9b', 0, 0, 250, H) + box('#d8001f', 250, 0, 390, H) + cross('#fff', 250, 240, 76),
  bosnia:
    plain('#fff') +
    `<defs><clipPath id="c"><path d="M210 96h220v150c0 78-50 116-110 146-60-30-110-68-110-146z"/></clipPath></defs><g clip-path="url(#c)">${plain('#0b3b9c')}${line('#fff', 44, 'M180 84l290 310')}${lily(310, 140, 0.68)}${lily(382, 146, 0.68)}${lily(392, 226, 0.68)}${lily(250, 226, 0.68)}${lily(262, 304, 0.68)}${lily(324, 330, 0.68)}</g>` +
    line('#f0c400', 6, 'M210 96h220v150c0 78-50 116-110 146-60-30-110-68-110-146z'),
  ukraine: plain('#cc0000') + box('#0087dc', 0, 320, W, 160) + sickle(120, 150, 0.95),
  helvetia: bands('#009a3d', '#e2001a', '#ffd400'),
  dutch: bands('#ff7f00', '#fff', '#21468b'),
  greece: plain('#0d5eaf') + cross('#fff', 320, 240, 96),
  crete: plain('#0d5eaf') + box('#ce1126', 0, 0, 272, 192) + cross('#fff', 320, 240, 96) + star('#fff', 136, 102, 66),
  iraq: bands('#000', '#fff', '#007a3d') + '<path fill="#ce1126" d="M0 0l230 160v160L0 480z"/>' + star('#fff', 100, 180, 42, 7, 0.5) + star('#fff', 100, 300, 42, 7, 0.5),
  seychelles: plain('#d62828') + box('#007a3d', 0, 300, W, 180) + `<path fill="#007a3d" d="M0 270C107 220 213 220 320 270S533 320 640 270V480H0z"/>` + wave('#fff', 232, 52, 50),
  romania: hole(poles('#002b7f', '#fcd116', '#ce1126'), 92),
  hungary: hole(bands('#cd2a3e', '#fff', '#436f4d'), 84),
};
export const oldFlag = (id: OldFlagId): string => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}">${OLD_FLAG_ART[id]}</svg>`;
