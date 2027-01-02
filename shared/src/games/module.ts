import type { BoardResult } from '../views.ts';
import type { Role } from '../protocol.ts';

export interface SeatInfo {
  id: string;
  role: Role;
  connected: boolean;
  chips: number;
  /** Leitet die Lobby. Fehlt in Spielen, die das nicht brauchen. */
  host?: boolean;
}

/** Alles, was ein Spiel von außen braucht. Zufall und Uhrzeit kommen vom Server. */
export interface Ctx {
  now: number;
  /** Ganze Zahl von 0 bis max - 1. */
  random: (max: number) => number;
  seats: readonly SeatInfo[];
  /** Hochgeladene Bilder, ohne Inhalt. */
  photos?: readonly { id: string; by: string }[];
  /** Kennungen der bekannten Meme-Vorlagen, leer, wenn sie gerade nicht zu haben sind. */
  memes?: readonly string[];
  /** Immer dieselbe Zahl von 0 bis max - 1 zum selben Text. Ohne das Geheimnis des Servers lässt sie sich nicht vorhersagen. */
  fixed?: (label: string, max: number) => number;
  /** Zufällige Kennung für ein Bild, das der Server unter `/api/flag` zeigt. */
  seal?: (image: string) => string;
  /** Was diese Person unter diesem Schlüssel schon eingegeben hat, auch in einer anderen Lobby. */
  diary?: (id: string, key: string) => string[] | null;
}

export interface Step<S> {
  state: S;
  /** Veränderung der Chips pro Person, genau einmal pro Abrechnung. */
  payouts?: Record<string, number>;
}

/** Ein Spiel als reine Funktionen. `null` heißt: nicht erlaubt. */
export interface GameModule<S, M, O, V> {
  parseOptions(input: unknown): O | null;
  start(options: O, ctx: Ctx): Step<S> | null;
  parseMove(input: unknown): M | null;
  move(state: S, playerId: string, move: M, ctx: Ctx): Step<S> | null;
  /** Nach jeder Änderung an der Runde: beigetreten, getrennt, gegangen. */
  sync(state: S, ctx: Ctx): Step<S>;
  /** Ändert sich, sobald ein älterer Zugwunsch nicht mehr passt. */
  key(state: S): string;
  /** Zeitpunkt, zu dem der Server `wake` aufrufen soll. */
  wakeAt(state: S): number | null;
  wake(state: S, ctx: Ctx): Step<S>;
  /** Züge, die alle anderen nur als kleinen Nachtrag bekommen statt als ganzen Stand. */
  relay?(move: M): unknown;
  /** Züge, die man gefahrlos wiederholen kann, weil sie nur einen Stand ersetzen. Alle anderen gelten pro Sicht genau einmal. */
  repeatable?(move: M): boolean;
  /** Eingaben, die der Server pro Person über die Lobby hinaus merkt, etwa zum Tageswort. */
  diary?(state: S): { key: string; tries: Record<string, string[]> } | null;
  /** Mitten in der Hand darf der Host nicht beenden, sonst könnte er vor einem Verlust abbrechen. */
  locked?(state: S): boolean;
  /** Darf gerade jemand Bilder hochladen oder löschen? */
  takesPhotos?(state: S): boolean;
  /** Der Host beendet das Spiel. Liefert Chips, die noch ausstehen. */
  close?(state: S, ctx: Ctx): Record<string, number>;
  /** Zuschauer greifen ein. Trifft alle gleich, `null`: geht gerade nicht. */
  twist?(state: S, ctx: Ctx): Step<S> | null;
  /** Sicht einer Person. Darf nichts enthalten, was sie nicht wissen darf. */
  view(state: S, viewerId: string): V;
}

export const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

/** Spielzustände sind reine JSON-Daten, damit sie sich einfach kopieren lassen. */
export const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

/** Zwei verschiedene Personen, die in der Lobby sind. */
export const bothHere = (a: string, b: string, ctx: Ctx): boolean =>
  a !== b && [a, b].every((id) => ctx.seats.some((s) => s.id === id));

export function parsePair(input: unknown, first: string, second: string): [string, string] | null {
  if (!isRecord(input)) return null;
  const a = input[first];
  const b = input[second];
  return typeof a === 'string' && typeof b === 'string' ? [a, b] : null;
}

/** Verlässt eine der beiden Personen die Lobby, gewinnt die andere. */
export function leaveCheck<S extends { result: BoardResult | null }>(state: S, pair: [string, string], ctx: Ctx): S {
  if (state.result) return state;
  const here = pair.filter((id) => ctx.seats.some((s) => s.id === id));
  if (here.length === 2) return state;
  return { ...state, result: { winner: here[0] ?? null, reason: 'left' } };
}
