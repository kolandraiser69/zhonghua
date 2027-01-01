import type { BlackjackView, HiddenCard, PokerView } from 'shared';

/** Was auf dem 3D-Tisch liegt. Entsteht allein aus der Sicht des Servers, hier gibt es keine Regeln. */
export interface Scene {
  /** Neu bei jeder Hand, dann wird frisch ausgeteilt. */
  round: string;
  /** Der erste Platz liegt vorn, die anderen folgen links herum. */
  seats: SceneSeat[];
  /** Ob vorn jemand sitzt. Zuschauer haben dort niemanden. */
  front: boolean;
  /** Karten in der Mitte: das Brett oder die Karten des Dealers. */
  board: HiddenCard[];
  /** So viele Karten hat die Mitte am Ende. 0: Sie rücken zusammen. */
  slots: number;
  /** Wohin verlorene Einsätze gehen und woher Gewinne kommen. */
  bank: 'pot' | 'dealer';
  /** Chips in der Mitte, ohne die Einsätze vor den Plätzen. */
  pot: number;
}
export interface SceneSeat {
  id: string;
  /** Meist eine Hand, nach dem Teilen mehrere. */
  hands: HiddenCard[][];
  stack: number;
  bet: number;
  faded: boolean;
  won: number;
  /** Der eigene Einsatz kommt zurück. */
  keeps: boolean;
  allIn: boolean;
}

/** Dreht die Runde so, dass die eigene Person vorn sitzt. */
export function fromYou<T extends { id: string }>(seats: readonly T[], you: string): T[] {
  const index = Math.max(0, seats.findIndex((s) => s.id === you));
  return [...seats.slice(index), ...seats.slice(0, index)];
}

export function pokerScene(view: PokerView, you: string): Scene {
  const play = view.phase === 'play';
  return {
    round: String(view.hand),
    front: view.seats.some((s) => s.id === you),
    board: view.board,
    slots: 5,
    bank: 'pot',
    // Am Ende liegt der Pot schon bei den Gewinnern.
    pot: play ? view.pot - view.seats.reduce((n, s) => n + s.bet, 0) : 0,
    seats: fromYou(view.seats, you).map((s) => ({
      id: s.id,
      hands: s.folded ? [] : [s.cards],
      stack: s.stack,
      bet: play ? s.bet : 0,
      faded: s.folded,
      won: s.won,
      keeps: false,
      allIn: play && !s.folded && s.stack === 0,
    })),
  };
}

export function blackjackScene(view: BlackjackView, you: string, chipsOf: (id: string) => number): Scene {
  return {
    round: String(view.round),
    front: view.seats.some((s) => s.id === you),
    board: view.dealer,
    slots: 0,
    bank: 'dealer',
    pot: 0,
    seats: fromYou(view.seats, you).map((s) => ({
      id: s.id,
      hands: s.hands.map((h) => h.cards),
      stack: chipsOf(s.id),
      bet: view.phase === 'done' ? 0 : s.hands.length ? s.hands.reduce((n, h) => n + h.bet, 0) : (s.bet ?? 0),
      faded: s.bet === 0,
      won: s.hands.reduce((n, h) => n + Math.max(0, h.change), 0),
      keeps: s.hands.reduce((n, h) => n + h.change, 0) >= 0,
      allIn: false,
    })),
  };
}

/** Wohin die Kamera gerade fahren soll: zu einer Person, zur Mitte oder nirgends. */
export function allInSpot(old: Scene | null, next: Scene): { seat: number } | 'board' | null {
  if (!old || old.round !== next.round) return null;
  const seat = next.seats.findIndex((s) => s.allIn && old.seats.find((o) => o.id === s.id)?.allIn === false);
  if (seat >= 0) return { seat };
  // Der letzte Schritt deckt alles auf einmal auf, wenn niemand mehr setzen kann.
  return old.seats.some((s) => s.allIn) && next.board.length > old.board.length ? 'board' : null;
}

export const CHIP_VALUES = [1000, 500, 100, 50, 10, 5, 1] as const;
/** Zerlegt einen Betrag in höchstens `max` Chips, große zuerst. Die genaue Zahl steht immer daneben. */
export function chipsFor(amount: number, max: number): number[] {
  const chips: number[] = [];
  let rest = Math.max(0, Math.floor(amount));
  for (const value of CHIP_VALUES) {
    // Ein einzelner großer Chip sähe nach wenig aus, darum lieber zwei kleinere.
    if (value > 1 && amount < value * 2) continue;
    while (rest >= value && chips.length < max) {
      chips.push(value);
      rest -= value;
    }
  }
  return chips;
}

export const SEATS_R = 5;
/** Winkel der Plätze, von vorn links herum. Zuschauer sehen alle Plätze im Bogen gegenüber. */
export function seatAngle(index: number, count: number, front: boolean): number {
  return front ? -(2 * Math.PI * index) / count : -(2 * Math.PI * (index + 0.5)) / count;
}
