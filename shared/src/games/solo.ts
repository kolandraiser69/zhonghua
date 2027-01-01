import type { SoloView } from '../views.ts';
import { BET_STEP } from './bets.ts';
import { copy, isRecord, type Ctx, type GameModule } from './module.ts';

/** Alle spielen gleichzeitig, jede Person an ihrem eigenen Automaten. */
export interface SoloState<T> {
  seats: SoloSeat<T>[];
}
interface SoloSeat<T> {
  id: string;
  /** Zählt die Züge dieser Person. Ein doppelt gesendeter Zug passt dann nicht mehr. */
  n: number;
  stake: number;
  table: T;
  /** Gewinn, der erst nach der Anzeige ausgezahlt wird. */
  owed: number;
  until: number | null;
  /** Letzte Auszahlung und wie viele es schon gab. */
  paid: number;
  count: number;
}

export interface SoloTurn {
  /** Kostet den Einsatz. */
  bet?: boolean;
  /** So viele Einsätze auf einmal. Fehlt es, ist es einer. */
  times?: number;
  /** Auszahlung samt Einsatz. Ohne sie bleibt die letzte stehen. */
  pay?: number;
  /** So lange läuft die Anzeige, danach kommt das Geld. */
  wait?: number;
}

interface SoloRules<T, M, V> {
  fresh(): T;
  parse(input: Record<string, unknown>): M | null;
  /** Verändert `table`. `null` heißt: nicht erlaubt. */
  play(table: T, move: M, stake: number, ctx: Ctx): SoloTurn | null;
  /** Was die Person gerade mitnehmen könnte. Solange das nicht 0 ist, bleibt der Einsatz fest. */
  worth(table: T, stake: number): number;
  /** Läuft etwas, bei dem der Einsatz schon bezahlt ist? */
  running(table: T): boolean;
  view(table: T): V;
}

export type SoloInput<M> = { n: number; stake: number; move: M | 'skip' };

export function soloGame<T, M, V>(
  rules: SoloRules<T, M, V>,
): GameModule<SoloState<T>, SoloInput<M>, Record<string, never>, SoloView<V>> {
  const seatFor = (id: string): SoloSeat<T> => ({
    id,
    n: 0,
    stake: BET_STEP,
    table: rules.fresh(),
    owed: 0,
    until: null,
    paid: 0,
    count: 0,
  });

  /** Zahlt aus, was fällig ist. */
  function settle(seat: SoloSeat<T>, payouts: Record<string, number>): void {
    seat.until = null;
    seat.paid = seat.owed;
    seat.count++;
    if (seat.owed > 0) payouts[seat.id] = (payouts[seat.id] ?? 0) + seat.owed;
    seat.owed = 0;
  }

  return {
    parseOptions: () => ({}),

    start(_options, ctx) {
      const players = ctx.seats.filter((s) => s.role === 'player');
      return players.length === 0 ? null : { state: { seats: players.map((s) => seatFor(s.id)) } };
    },

    parseMove(input) {
      if (!isRecord(input) || !Number.isSafeInteger(input.n)) return null;
      const { stake } = input;
      if (!Number.isSafeInteger(stake) || (stake as number) < BET_STEP || (stake as number) % BET_STEP !== 0) return null;
      const move = input.type === 'skip' ? 'skip' : rules.parse(input);
      return move && { n: input.n as number, stake: stake as number, move };
    },

    move(old, id, { n, stake, move }, ctx) {
      const state = copy(old);
      const seat = state.seats.find((s) => s.id === id);
      const info = ctx.seats.find((s) => s.id === id);
      if (!seat || !info || seat.n !== n) return null;
      const payouts: Record<string, number> = {};
      if (move === 'skip') {
        if (seat.until === null) return null;
        settle(seat, payouts);
        seat.n++;
        return { state, payouts };
      }
      if (seat.until !== null) return null;
      if (rules.running(seat.table) || rules.worth(seat.table, seat.stake) > 0) stake = seat.stake;
      const turn = rules.play(seat.table, move, stake, ctx);
      if (!turn || (turn.bet && (info.role !== 'player' || info.chips < stake * (turn.times ?? 1)))) return null;
      seat.stake = stake;
      seat.n++;
      if (turn.bet) payouts[id] = -stake * (turn.times ?? 1);
      if (turn.pay !== undefined) {
        seat.owed = turn.pay;
        if (turn.wait) seat.until = ctx.now + turn.wait;
        else settle(seat, payouts);
      }
      return { state, payouts };
    },

    sync(old, ctx) {
      const state = copy(old);
      state.seats = state.seats.filter((seat) => {
        const info = ctx.seats.find((s) => s.id === seat.id);
        return info && (info.role === 'player' || seat.owed > 0 || rules.worth(seat.table, seat.stake) > 0);
      });
      for (const { id, role } of ctx.seats) {
        if (role === 'player' && !state.seats.some((s) => s.id === id)) state.seats.push(seatFor(id));
      }
      return { state };
    },

    // Niemand wartet auf andere. Die Zugnummer `n` schützt vor doppelten Zügen.
    key: () => 'solo',

    wakeAt(state) {
      const times = state.seats.flatMap((s) => (s.until === null ? [] : [s.until]));
      return times.length > 0 ? Math.min(...times) : null;
    },

    wake(old, ctx) {
      const state = copy(old);
      const payouts: Record<string, number> = {};
      for (const seat of state.seats) if (seat.until !== null && seat.until <= ctx.now) settle(seat, payouts);
      return { state, payouts };
    },

    /** Beendet der Host das Spiel, bekommt jede Person, was sie gerade mitnehmen könnte. */
    close(state) {
      return Object.fromEntries(
        state.seats.map((s) => [s.id, s.owed + (s.until === null ? rules.worth(s.table, s.stake) : 0)]),
      );
    },

    view(state, viewer) {
      const mine = state.seats.find((s) => s.id === viewer);
      return {
        seats: state.seats.map((s) => ({
          id: s.id,
          stake: s.stake,
          busy: s.until !== null,
          worth: s.until === null ? rules.worth(s.table, s.stake) : 0,
          paid: s.paid,
          count: s.count,
        })),
        mine: mine
          ? {
              n: mine.n,
              stake: mine.stake,
              busy: mine.until !== null,
              fixed: rules.running(mine.table) || rules.worth(mine.table, mine.stake) > 0,
              ...rules.view(mine.table),
            }
          : null,
        step: BET_STEP,
      };
    },
  };
}
