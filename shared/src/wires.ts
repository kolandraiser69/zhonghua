/** Kurzschluss: Drähte, Stufen und Werkzeuge für Server und Client. */
export const WIRE_TOP = 12;
/** Zu zweit ergäben die eigenen Drähte genau, was die andere Person hat. */
export const WIRES_MIN = 3;
export const WIRES_MAX = 6;
/** So nennt man einen Draht: bei blauen die Zahl, sonst die Farbe. Rote darf niemand nennen. */
export type WireName = number | 'yellow' | 'red';
export const WIRE_LEVELS = ['easy', 'medium', 'hard'] as const;
export type WireLevel = (typeof WIRE_LEVELS)[number];
/** Wie viele gelbe und rote Drähte stecken und wie viele Stellen dafür in Frage kommen. */
export const WIRE_MIX: Record<WireLevel, { yellow: readonly [number, number]; red: readonly [number, number] }> = {
  easy: { yellow: [0, 0], red: [1, 1] },
  medium: { yellow: [2, 3], red: [1, 2] },
  hard: { yellow: [4, 5], red: [2, 3] },
};
export const WIRE_TOOLS = ['lamp', 'fuse', 'meter'] as const;
export type WireTool = (typeof WIRE_TOOLS)[number];

export type WiresMove =
  | { type: 'hint'; at: number }
  | { type: 'cut'; id: string; at: number[]; mine: number }
  | { type: 'solo'; mine: number }
  | { type: 'lamp'; at: number }
  | { type: 'fuse' }
  | { type: 'meter'; id: string; at: number }
  | { type: 'next' };

export interface WireView {
  /** `null`: verdeckt. */
  name: WireName | null;
  /** Gelb und Rot liegen hinter dieser Zahl. */
  after: number | null;
  /** Durchgeschnitten, bei Rot gesichert. */
  cut: boolean;
  /** Ein Zettel verrät den Draht allen. */
  hint: boolean;
}
export interface WiresView {
  phase: 'hint' | 'play' | 'done';
  round: number;
  step: number;
  level: WireLevel;
  seats: {
    id: string;
    wires: WireView[];
    /** Was die Person beim Danebenzeigen verraten hat: Sie hat so einen Draht. */
    has: WireName[];
    /** Der Doppelgriff geht einmal pro Partie. */
    probe: boolean;
  }[];
  turn: string | null;
  mistakes: number;
  /** Bei so vielen Fehlern ist es vorbei. */
  limit: number;
  /** Mögliche Stellen und wie viele davon wirklich stecken. */
  yellow: { spots: number[]; count: number };
  red: { spots: number[]; count: number };
  tools: { tool: WireTool; number: number; ready: boolean; used: boolean }[];
  /** Gemessene Nachbarn: dieser Draht und der rechts davon. */
  pairs: { id: string; at: number; same: boolean }[];
  last:
    | { kind: 'cut' | 'miss'; by: string; id: string; at: number[]; name: WireName }
    | { kind: 'solo'; by: string; name: WireName; count: number }
    | { kind: 'tool'; by: string; tool: WireTool }
    | null;
  result: 'won' | 'red' | 'mistakes' | 'left' | null;
}

/** Wie viele Drähte dieser Art noch stecken. Das wissen alle, weil durchgeschnittene offen liegen. */
export function wiresLeft(view: Pick<WiresView, 'seats' | 'yellow' | 'red'>, name: WireName): number {
  const all = name === 'yellow' ? view.yellow.count : name === 'red' ? view.red.count : 4;
  return all - view.seats.reduce((n, s) => n + s.wires.filter((w) => w.cut && w.name === name).length, 0);
}
