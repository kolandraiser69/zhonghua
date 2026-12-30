import type { WolvesMove, WolvesView } from '../views.ts';
import { WOLF_EXTRAS, WOLVES_MIN, wolvesFor, type WolfExtra, type WolfRole } from '../words.ts';
import { shuffle } from './cards.ts';
import { copy, isRecord, type Ctx, type GameModule } from './module.ts';

interface Options {
  extras: WolfExtra[];
}
interface WolfSeat {
  id: string;
  role: WolfRole;
  alive: boolean;
}
export interface WolvesState extends Options {
  phase: WolvesView['phase'];
  round: number;
  day: number;
  step: number;
  seats: WolfSeat[];
  lovers: string[];
  /** Wer in dieser Nacht fertig ist. Geheim, sonst wüsste man, wer eine Rolle hat. */
  acted: string[];
  picks: Record<string, string>;
  guarded: string | null;
  lastGuarded: string | null;
  seen: { id: string; role: WolfRole }[];
  peek: string[] | null;
  /** Das kleine Mädchen wurde beim Blinzeln entdeckt. */
  caught: string | null;
  victim: string | null;
  heal: boolean;
  poison: boolean;
  /** Wer seit der letzten Meldung gestorben ist. */
  news: string[];
  /** Wartet auf den letzten Schuss. */
  hunters: string[];
  after: 'day' | 'dusk';
  votes: Record<string, string | null>;
  result: WolvesView['result'];
  leader: string | null;
}

const PEEK_RISK = 4;
const playersOf = (ctx: Ctx) => ctx.seats.filter((s) => s.role === 'player');
const living = (state: WolvesState) => state.seats.filter((s) => s.alive);
const seatOf = (state: WolvesState, id: string) => state.seats.find((s) => s.id === id);

function begin(extras: WolfExtra[], round: number, ctx: Ctx): WolvesState | null {
  const ids = playersOf(ctx).map((s) => s.id);
  const wolves = wolvesFor(ids.length);
  if (ids.length < WOLVES_MIN || wolves + extras.length > ids.length) return null;
  const roles: WolfRole[] = [...Array<WolfRole>(wolves).fill('wolf'), ...extras];
  while (roles.length < ids.length) roles.push('villager');
  const dealt = shuffle(roles, ctx.random);
  return {
    extras,
    phase: 'night',
    round,
    day: 1,
    step: 0,
    seats: ids.map((id, i) => ({ id, role: dealt[i]!, alive: true })),
    lovers: [],
    acted: [],
    picks: {},
    guarded: null,
    lastGuarded: null,
    seen: [],
    peek: null,
    caught: null,
    victim: null,
    heal: true,
    poison: true,
    news: [],
    hunters: [],
    after: 'day',
    votes: {},
    result: null,
    leader: ctx.seats.find((s) => s.host)?.id ?? null,
  };
}

function winner(state: WolvesState): WolvesState['result'] {
  const alive = living(state);
  if (alive.length === 0) return 'nobody';
  const wolves = alive.filter((s) => s.role === 'wolf').length;
  // Ein gemischtes Liebespaar gewinnt nur zu zweit.
  if (alive.length === 2 && wolves === 1 && alive.every((s) => state.lovers.includes(s.id))) return 'lovers';
  if (wolves === 0) return 'village';
  return wolves >= alive.length - wolves ? 'wolves' : null;
}

/** Tötet und zieht die Folgen nach: Liebeskummer und den Schuss des Jägers. */
function kill(state: WolvesState, id: string): void {
  const seat = seatOf(state, id);
  if (!seat?.alive) return;
  seat.alive = false;
  state.news.push(id);
  if (seat.role === 'hunter') state.hunters.push(id);
  if (state.lovers.includes(id)) state.lovers.filter((l) => l !== id).forEach((l) => kill(state, l));
}

/** Nach Todesfällen: erst schießt der Jäger, dann wird geprüft, ob jemand gewonnen hat. */
function afterDeaths(state: WolvesState): void {
  state.step++;
  if (state.hunters.length > 0 && living(state).length > 0) {
    state.phase = 'hunter';
    return;
  }
  state.hunters = [];
  state.result = winner(state);
  state.phase = state.result ? 'done' : state.after;
}

function endNight(state: WolvesState): void {
  const { victim } = state;
  state.after = 'day';
  state.votes = {};
  if (victim && victim !== state.guarded) kill(state, victim);
  afterDeaths(state);
}

/** Alle Lebenden haben gehandelt oder schlafen. Die Werwölfe müssen sich einig sein. */
function nightIfReady(state: WolvesState): void {
  if (state.phase !== 'night') return;
  const alive = living(state);
  const wolves = alive.filter((s) => s.role === 'wolf');
  const targets = new Set(wolves.map((w) => state.picks[w.id]));
  if (wolves.length > 0 && (targets.size !== 1 || targets.has(undefined))) return;
  if (alive.some((s) => s.role !== 'wolf' && !state.acted.includes(s.id))) return;
  state.victim = state.caught ?? [...targets][0] ?? null;
  state.news = [];
  if (alive.some((s) => s.role === 'witch')) {
    state.phase = 'witch';
    state.step++;
  } else endNight(state);
}

function votesIfReady(state: WolvesState): void {
  if (state.phase !== 'day' || living(state).some((s) => !(s.id in state.votes))) return;
  const counts = new Map<string, number>();
  for (const { id } of living(state)) {
    const vote = state.votes[id];
    if (vote) counts.set(vote, (counts.get(vote) ?? 0) + 1);
  }
  const most = Math.max(0, ...counts.values());
  const top = [...counts].filter(([, n]) => n === most);
  state.news = [];
  state.after = 'dusk';
  // Bei Gleichstand stirbt niemand.
  if (top.length === 1) kill(state, top[0]![0]);
  afterDeaths(state);
}

function nextNight(state: WolvesState): void {
  Object.assign(state, {
    phase: 'night',
    day: state.day + 1,
    step: state.step + 1,
    acted: [],
    picks: {},
    lastGuarded: state.guarded,
    guarded: null,
    peek: null,
    caught: null,
    victim: null,
    news: [],
    votes: {},
  });
}

export const wolves: GameModule<WolvesState, WolvesMove, Options, WolvesView> = {
  parseOptions(input) {
    if (!isRecord(input) || !Array.isArray(input.extras)) return null;
    const { extras } = input;
    if (extras.length > WOLF_EXTRAS.length || !extras.every((e) => WOLF_EXTRAS.includes(e as WolfExtra))) return null;
    return new Set(extras).size === extras.length ? { extras: extras as WolfExtra[] } : null;
  },

  start({ extras }, ctx) {
    const state = begin(extras, 1, ctx);
    return state && { state };
  },

  parseMove(input) {
    if (!isRecord(input)) return null;
    const { type, id } = input;
    if (type === 'sleep' || type === 'peek' || type === 'next') return { type };
    if (type === 'pick' || type === 'shoot') return typeof id === 'string' ? { type, id } : null;
    if (type === 'vote') return typeof id === 'string' || id === null ? { type, id } : null;
    if (type === 'love') {
      const { ids } = input;
      return Array.isArray(ids) && ids.length === 2 && ids.every((i) => typeof i === 'string') && ids[0] !== ids[1]
        ? { type, ids: ids as [string, string] }
        : null;
    }
    if (type !== 'brew' || typeof input.heal !== 'boolean') return null;
    return typeof input.poison === 'string' || input.poison === null ? { type, heal: input.heal, poison: input.poison } : null;
  },

  move(old, id, move, ctx) {
    const state = copy(old);
    if (move.type === 'next') {
      if (id !== state.leader) return null;
      if (state.phase === 'done') {
        const next = begin(state.extras, state.round + 1, ctx);
        return next && { state: next };
      }
      if (state.phase !== 'dusk') return null;
      nextNight(state);
      return { state };
    }
    const seat = seatOf(state, id);
    if (!seat) return null;
    const target = 'id' in move && move.id !== null ? seatOf(state, move.id) : undefined;

    if (move.type === 'shoot') {
      if (state.phase !== 'hunter' || state.hunters[0] !== id || !target?.alive) return null;
      state.hunters.shift();
      kill(state, target.id);
      afterDeaths(state);
      return { state };
    }
    if (!seat.alive) return null;

    if (move.type === 'vote') {
      if (state.phase !== 'day' || id in state.votes || (move.id !== null && !target?.alive)) return null;
      state.votes[id] = move.id;
      votesIfReady(state);
      return { state };
    }
    if (move.type === 'brew') {
      if (state.phase !== 'witch' || seat.role !== 'witch') return null;
      const { heal, poison } = move;
      if (heal && (!state.heal || !state.victim)) return null;
      if (poison !== null && (!state.poison || !seatOf(state, poison)?.alive)) return null;
      if (heal) {
        state.heal = false;
        state.victim = null;
      }
      if (poison !== null) {
        state.poison = false;
        // Vor `endNight`, damit alle Toten der Nacht zusammen gemeldet werden.
        kill(state, poison);
      }
      endNight(state);
      return { state };
    }

    if (state.phase !== 'night') return null;
    if (seat.role === 'wolf') {
      if (move.type !== 'pick' || !target?.alive || target.role === 'wolf') return null;
      state.picks[id] = target.id;
      nightIfReady(state);
      return { state };
    }
    if (state.acted.includes(id)) return null;
    if (move.type === 'love') {
      if (seat.role !== 'amor' || state.day !== 1 || !move.ids.every((i) => seatOf(state, i)?.alive)) return null;
      state.lovers = move.ids;
    } else if (move.type === 'peek') {
      if (seat.role !== 'girl') return null;
      const wolves = living(state).filter((s) => s.role === 'wolf');
      const rest = living(state).filter((s) => s.role !== 'wolf' && s.id !== id);
      if (wolves.length === 0 || rest.length === 0) return null;
      state.peek = shuffle([wolves[ctx.random(wolves.length)]!.id, rest[ctx.random(rest.length)]!.id], ctx.random);
      if (ctx.random(PEEK_RISK) === 0) state.caught = id;
    } else if (move.type === 'pick') {
      if (!target?.alive) return null;
      if (seat.role === 'seer') {
        if (target.id === id) return null;
        state.seen.push({ id: target.id, role: target.role });
      } else if (seat.role === 'guard') {
        if (target.id === state.lastGuarded) return null;
        state.guarded = target.id;
      } else return null;
    } else {
      // Wer eine Aufgabe hat, muss sie erledigen. Alle anderen tippen auf „Schlafen“.
      const busy = seat.role === 'seer' || seat.role === 'guard' || (seat.role === 'amor' && state.day === 1);
      if (busy) return null;
    }
    state.acted.push(id);
    nightIfReady(state);
    return { state };
  },

  sync(old, ctx) {
    const state = copy(old);
    state.leader = ctx.seats.find((s) => s.host)?.id ?? null;
    if (state.phase === 'done') return { state };
    const gone = living(state).filter((s) => !playersOf(ctx).some((p) => p.id === s.id));
    const lostHunter = state.hunters.some((id) => !ctx.seats.some((s) => s.id === id));
    if (gone.length === 0 && !lostHunter) return { state };
    // Wer geht, stirbt still: kein Schuss, kein Liebeskummer.
    for (const seat of gone) {
      seat.alive = false;
      state.lovers = state.lovers.includes(seat.id) ? [] : state.lovers;
      for (const [wolf, target] of Object.entries(state.picks)) if (target === seat.id) delete state.picks[wolf];
      if (state.guarded === seat.id) state.guarded = null;
      if (state.victim === seat.id) state.victim = null;
      if (state.caught === seat.id) state.caught = null;
      // Stimmen für diese Person dürfen neu vergeben werden.
      if (state.phase === 'day') for (const [voter, vote] of Object.entries(state.votes)) if (vote === seat.id) delete state.votes[voter];
    }
    state.hunters = state.hunters.filter((id) => ctx.seats.some((s) => s.id === id));
    state.step++;
    if (state.phase === 'hunter') {
      afterDeaths(state);
      return { state };
    }
    state.result = winner(state);
    if (state.result) state.phase = 'done';
    else if (state.phase === 'witch' && !living(state).some((s) => s.role === 'witch')) endNight(state);
    nightIfReady(state);
    votesIfReady(state);
    return { state };
  },

  // Handlungen der Nacht und Stimmen ändern den Schlüssel nicht.
  key: (state) => `${state.round}:${state.step}:${state.phase}`,
  wakeAt: () => null,
  wake: (state) => ({ state }),

  view(state, viewer) {
    const me = seatOf(state, viewer);
    const done = state.phase === 'done';
    // Tote sehen alles, aber erst nach ihrem letzten Schuss.
    const all = done || (me !== undefined && !me.alive && !state.hunters.includes(viewer));
    const wolf = me?.role === 'wolf';
    const counted = state.phase === 'dusk' || done || (state.phase === 'hunter' && state.after === 'dusk');
    return {
      phase: state.phase,
      round: state.round,
      day: state.day,
      leader: state.leader,
      extras: state.extras,
      wolves: wolvesFor(state.seats.length),
      seats: state.seats.map((s) => ({
        id: s.id,
        alive: s.alive,
        role: all || !s.alive || s.id === viewer || (wolf && s.role === 'wolf') ? s.role : null,
        voted: state.phase === 'day' && s.id in state.votes,
        vote: counted ? (state.votes[s.id] ?? null) : null,
      })),
      me: me
        ? {
            role: me.role,
            alive: me.alive,
            lover: state.lovers.includes(viewer) ? (state.lovers.find((l) => l !== viewer) ?? null) : null,
            acted: state.acted.includes(viewer),
            picks: wolf && state.phase === 'night' ? state.picks : {},
            seen: me.role === 'seer' ? state.seen : [],
            peek: me.role === 'girl' ? state.peek : null,
            lastGuarded: me.role === 'guard' ? state.lastGuarded : null,
            heal: me.role === 'witch' && state.heal,
            poison: me.role === 'witch' && state.poison,
            victim: me.role === 'witch' && state.phase === 'witch' ? state.victim : null,
            vote: state.phase === 'day' ? (state.votes[viewer] ?? null) : null,
            voted: state.phase === 'day' && viewer in state.votes,
          }
        : null,
      news: state.phase === 'night' || state.phase === 'witch' ? [] : state.news,
      turn: state.phase === 'hunter' ? (state.hunters[0] ?? null) : null,
      result: state.result,
    };
  },
};
