/** Jadedieb: eigenes Krimispiel. Wer war es, womit, und wo liegt der Jadedrache? */
export const JADE_WHO = ['cook', 'captain', 'singer', 'collector', 'juggler', 'doctor', 'painter'] as const;
export const JADE_TOOLS = ['ladder', 'rod', 'key', 'smoke', 'kite', 'magnet'] as const;
export const JADE_PLACES = ['tea', 'temple', 'harbor', 'theater', 'bridge', 'stall', 'garden', 'roof'] as const;
export type JadeWho = (typeof JADE_WHO)[number];
export type JadeTool = (typeof JADE_TOOLS)[number];
export type JadePlace = (typeof JADE_PLACES)[number];
export type JadeCard = JadeWho | JadeTool | JadePlace;
/** In dieser Reihenfolge stehen die Karten auch auf dem Notizblock. */
export const JADE_CARDS: readonly JadeCard[] = [...JADE_WHO, ...JADE_TOOLS, ...JADE_PLACES];
export const JADE_MIN = 3;
export const JADE_MAX = 6;
/** So viele Gassen weit kommt man in einem Zug. */
export const JADE_REACH = 2;

/** Der Nachtmarkt: Lage der Orte (0 bis 100 breit, 0 bis 84 hoch) und die Gassen dazwischen. */
export const JADE_SPOTS: Record<JadePlace, readonly [x: number, y: number]> = {
  tea: [16, 13],
  temple: [50, 10],
  harbor: [84, 14],
  theater: [13, 43],
  bridge: [50, 39],
  stall: [87, 44],
  garden: [30, 72],
  roof: [72, 72],
};
export const JADE_LANES: readonly (readonly [JadePlace, JadePlace])[] = [
  ['tea', 'temple'], ['temple', 'harbor'], ['tea', 'theater'], ['harbor', 'stall'], ['theater', 'bridge'], ['bridge', 'stall'], ['theater', 'garden'],
  ['garden', 'roof'], ['roof', 'stall'],
];

/** Wohin man in einem Zug kommt. Am selben Ort bleiben geht nicht. */
export function jadeReach(from: JadePlace): JadePlace[] {
  const seen = new Set<JadePlace>([from]);
  let edge: JadePlace[] = [from];
  for (let i = 0; i < JADE_REACH; i++) {
    edge = edge.flatMap((at) => JADE_LANES.flatMap(([a, b]) => (a === at ? [b] : b === at ? [a] : []))).filter((at) => !seen.has(at));
    edge.forEach((at) => seen.add(at));
  }
  seen.delete(from);
  return [...seen];
}

export interface JadeTip {
  who: JadeWho;
  tool: JadeTool;
  place: JadePlace;
}
/** Eigene Zeichen auf dem Notizblock, pro Person eines je Karte: leer, x (hat sie nicht), o (hat sie), ? (vielleicht). */
export type JadeMarks = Record<string, string>;

export type JadeMove =
  | ({ type: 'ask' } & JadeTip)
  | ({ type: 'accuse' } & JadeTip)
  | { type: 'show'; card: JadeCard }
  | { type: 'end' }
  | { type: 'notes'; marks: JadeMarks }
  | { type: 'next' };

export interface JadeLog extends JadeTip {
  n: number;
  by: string;
  /** Verdacht oder Anklage. Steht eine Anklage hier, war sie falsch. */
  kind: 'ask' | 'accuse';
  /** Wer keine der drei Karten hat. */
  passed: string[];
  /** Wer eine Karte gezeigt hat. Welche, wissen nur die beiden. */
  shower: string | null;
}

export interface JadeView {
  phase: 'play' | 'done';
  round: number;
  turn: string | null;
  /** `ask`: am Zug, `show`: jemand muss eine Karte zeigen, `after`: noch anklagen oder weitergeben. */
  step: 'ask' | 'show' | 'after';
  /** Wer gerade eine Karte zeigen muss. */
  shower: string | null;
  /** Liegen offen, weil sie sich nicht gleichmäßig verteilen ließen oder jemand gegangen ist. */
  open: JadeCard[];
  log: JadeLog[];
  mine: {
    hand: JadeCard[];
    /** Was mir andere gezeigt haben. `n` ist die Nummer des Verdachts. */
    seen: { from: string; card: JadeCard; n: number }[];
    marks: JadeMarks;
    /** Nur, wenn ich gerade zeigen muss: welche Karten passen. */
    choices: JadeCard[];
  } | null;
  /** Erst am Ende. */
  solution: JadeTip | null;
  winner: string | null;
  seats: { id: string; at: JadePlace; count: number; out: boolean; wins: number }[];
}
