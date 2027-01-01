import type { BetMove, BetView } from '../views.ts';
import { copy, isRecord, type Ctx, type GameModule, type Step } from './module.ts';

/** Einsätze in Zehnerschritten, damit alle Quoten aufgehen. */
export const BET_STEP = 10;

export interface BetState<T> {
  phase: 'bet' | 'run' | 'done';
  round: number;
  seats: { id: string; bets: number[] | null; change: number }[];
  lastBets: Record<string, number[]>;
  /** Stand der Lobby, für die Sicht. */
  chips: Record<string, number>;
  /** Serverzeit, zu der abgerechnet wird. */
  until: number | null;
  table: T;
}

interface BetRules<T, V> {
  /** Anzahl der Felder, auf die man setzen kann. */
  spots: number;
  /** Neue Runde vor den Einsätzen. */
  prepare(table: T | null, ctx: Ctx): T;
  /** Alle haben gesetzt. Erst jetzt entscheidet der Zufall. Liefert die Dauer in ms. */
  run(table: T, ctx: Ctx): number;
  /** Gewinn oder Verlust einer Person. */
  change(table: T, bets: number[]): number;
  view(table: T, phase: BetState<T>['phase']): V;
}

const total = (bets: number[]): number => bets.reduce((a, b) => a + b, 0);
const playersOf = (ctx: Ctx) => ctx.seats.filter((s) => s.role === 'player');

/** Baut aus den Regeln eines Setzspiels ein vollständiges Spielmodul. */
export function betGame<T, V extends object>(
  rules: BetRules<T, V>,
): GameModule<BetState<T>, BetMove, Record<string, never>, BetView & V> {
  const fresh = (state: BetState<T>, ctx: Ctx): BetState<T> => ({
    ...copy(state),
    chips: Object.fromEntries(ctx.seats.map((s) => [s.id, s.chips])),
  });

  function runIfReady(state: BetState<T>, ctx: Ctx): Step<BetState<T>> {
    const waiting = state.seats.some((seat) => {
      const info = ctx.seats.find((s) => s.id === seat.id);
      return seat.bets === null && info?.connected && info.chips >= BET_STEP;
    });
    if (waiting) return { state };
    if (!state.seats.some((s) => s.bets && total(s.bets) > 0)) {
      // Alle setzen aus: Einsätze wieder öffnen statt eine leere Runde zu spielen.
      for (const seat of state.seats) seat.bets = null;
      return { state };
    }
    for (const seat of state.seats) {
      seat.bets ??= Array<number>(rules.spots).fill(0);
      if (total(seat.bets) > 0) state.lastBets[seat.id] = seat.bets;
    }
    state.phase = 'run';
    state.until = ctx.now + rules.run(state.table, ctx);
    return { state };
  }

  return {
    parseOptions: () => ({}),

    start(_options, ctx) {
      const players = playersOf(ctx);
      if (players.length === 0) return null;
      const state: BetState<T> = {
        phase: 'bet',
        round: 1,
        seats: players.map(({ id }) => ({ id, bets: null, change: 0 })),
        lastBets: {},
        chips: {},
        until: null,
        table: rules.prepare(null, ctx),
      };
      return { state: fresh(state, ctx) };
    },

    parseMove(input) {
      if (!isRecord(input)) return null;
      if (input.type === 'next') return { type: 'next' };
      if (input.type !== 'bet' || !Array.isArray(input.bets) || input.bets.length !== rules.spots) return null;
      const bets: unknown[] = input.bets;
      const valid = bets.every((b) => Number.isSafeInteger(b) && (b as number) >= 0 && (b as number) % BET_STEP === 0);
      return valid ? { type: 'bet', bets: bets as number[] } : null;
    },

    move(old, id, move, ctx) {
      const state = fresh(old, ctx);
      if (move.type === 'next') {
        const players = playersOf(ctx);
        if (state.phase !== 'done' || !players.some((p) => p.id === id)) return null;
        state.round++;
        state.phase = 'bet';
        state.seats = players.map((p) => ({ id: p.id, bets: null, change: 0 }));
        state.table = rules.prepare(state.table, ctx);
        return { state };
      }
      const seat = state.seats.find((s) => s.id === id);
      if (state.phase !== 'bet' || !seat || seat.bets !== null) return null;
      if (total(move.bets) > (state.chips[id] ?? 0)) return null;
      seat.bets = move.bets;
      return runIfReady(state, ctx);
    },

    sync(old, ctx) {
      const state = fresh(old, ctx);
      if (state.phase !== 'bet') return { state };
      const known = new Map(state.seats.map((s) => [s.id, s]));
      state.seats = playersOf(ctx).map(({ id }) => known.get(id) ?? { id, bets: null, change: 0 });
      return runIfReady(state, ctx);
    },

    // Einsätze ändern den Schlüssel nicht, damit alle gleichzeitig setzen können.
    key: (state) => `${state.round}:${state.phase}`,
    wakeAt: (state) => state.until,

    /** Das Ergebnis steht schon fest und ist sichtbar, also wird auch beim Beenden abgerechnet. */
    close(state) {
      if (state.phase !== 'run') return {};
      return Object.fromEntries(state.seats.map((s) => [s.id, rules.change(state.table, s.bets ?? [])]));
    },

    wake(old, ctx) {
      if (old.phase !== 'run' || old.until === null || ctx.now < old.until) return { state: old };
      const state = copy(old);
      state.phase = 'done';
      state.until = null;
      const payouts: Record<string, number> = {};
      for (const seat of state.seats) {
        seat.change = rules.change(state.table, seat.bets ?? []);
        payouts[seat.id] = seat.change;
      }
      return { state, payouts };
    },

    view(state, viewer) {
      const chips = state.chips[viewer] ?? 0;
      const last = state.lastBets[viewer];
      return {
        phase: state.phase,
        round: state.round,
        seats: state.seats.map(({ id, bets, change }) => ({
          id,
          total: bets && total(bets),
          bets: state.phase !== 'bet' || id === viewer ? bets : null,
          change,
        })),
        mayBet: state.phase === 'bet' && chips >= BET_STEP && state.seats.some((s) => s.id === viewer && s.bets === null),
        lastBets: last && total(last) <= chips ? last : Array<number>(rules.spots).fill(0),
        step: BET_STEP,
        ...rules.view(state.table, state.phase),
      };
    },
  };
}
