import { cleanText } from '../protocol.ts';
import type { CluesMove, CluesOwner, CluesView } from '../views.ts';
import { HINT_MAX, isWordLanguage, plainWord, type WordLanguage } from '../words.ts';
import { shuffle } from './cards.ts';
import { copy, isRecord, type Ctx, type GameModule } from './module.ts';
import { word, WORD_COUNT } from './words.ts';

const BOARD = 25;
type Team = 0 | 1;

interface Options {
  language: WordLanguage;
}
export interface CluesState extends Options {
  phase: CluesView['phase'];
  round: number;
  step: number;
  teams: { id: string; team: Team; spy: boolean }[];
  rows: number[];
  owners: CluesOwner[];
  open: boolean[];
  turn: Team;
  clue: { word: string; count: number } | null;
  /** So oft darf das Team noch tippen. */
  left: number;
  log: { team: Team; word: string; count: number }[];
  last: number | null;
  marks: Record<string, number>;
  winner: Team | null;
  reason: CluesView['reason'];
  leader: string | null;
}

const other = (team: Team): Team => (team === 0 ? 1 : 0);
const teamOf = (state: CluesState, team: Team) => state.teams.filter((s) => s.team === team);
const mayBegin = (state: CluesState): boolean =>
  ([0, 1] as const).every((team) => teamOf(state, team).length >= 2 && teamOf(state, team).filter((s) => s.spy).length === 1);

function deal(state: CluesState, ctx: Ctx): void {
  const mixed = shuffle(state.teams, ctx.random);
  state.teams = mixed.map((s, i) => ({ id: s.id, team: (i % 2) as Team, spy: i < 2 }));
}

function finish(state: CluesState, winner: Team, reason: CluesState['reason']): void {
  Object.assign(state, { phase: 'done', winner, reason, clue: null, marks: {} });
}

function pass(state: CluesState): void {
  Object.assign(state, { phase: 'clue', clue: null, left: 0, turn: other(state.turn), marks: {} });
}

/** Ein Hinweis ist ein einzelnes Wort, das kein offenes Wort enthält und in keinem steckt. */
function allowed(state: CluesState, text: string): boolean {
  const plain = plainWord(text);
  if (!plain || /\s/.test(text)) return false;
  return state.rows.every((row, i) => {
    const known = plainWord(word(row, state.language));
    return state.open[i] || !(plain.includes(known) || known.includes(plain));
  });
}

export const clues: GameModule<CluesState, CluesMove, Options, CluesView> = {
  parseOptions: (input) => (isRecord(input) && isWordLanguage(input.language) ? { language: input.language } : null),

  start({ language }, ctx) {
    const players = ctx.seats.filter((s) => s.role === 'player');
    if (players.length < 4) return null;
    const state: CluesState = {
      language,
      phase: 'teams',
      round: 1,
      step: 0,
      teams: players.map(({ id }) => ({ id, team: 0, spy: false })),
      rows: [],
      owners: [],
      open: [],
      turn: 0,
      clue: null,
      left: 0,
      log: [],
      last: null,
      marks: {},
      winner: null,
      reason: null,
      leader: ctx.seats.find((s) => s.host)?.id ?? null,
    };
    deal(state, ctx);
    return { state };
  },

  parseMove(input) {
    if (!isRecord(input)) return null;
    const { type } = input;
    if (type === 'shuffle' || type === 'begin' || type === 'pass' || type === 'next') return { type };
    if (type === 'join') {
      const { team, spy } = input;
      return (team === 0 || team === 1) && typeof spy === 'boolean' ? { type, team, spy } : null;
    }
    if (type === 'mark' && input.at === null) return { type, at: null };
    if (type === 'guess' || type === 'mark') {
      const { at } = input;
      return Number.isInteger(at) && (at as number) >= 0 && (at as number) < BOARD ? { type, at: at as number } : null;
    }
    if (type === 'clue') {
      const { word: text, count } = input;
      if (typeof text !== 'string' || text.length > 200 || !Number.isInteger(count) || (count as number) < 1 || (count as number) > 9) return null;
      return { type, word: cleanText(text, HINT_MAX), count: count as number };
    }
    return null;
  },

  move(old, id, move, ctx) {
    const state = copy(old);
    const me = state.teams.find((s) => s.id === id);
    if (move.type === 'next') {
      if (state.phase !== 'done' || !ctx.seats.some((s) => s.id === id && s.role === 'player')) return null;
      Object.assign(state, { phase: 'teams', round: state.round + 1, winner: null, reason: null, log: [], last: null });
      // Im nächsten Spiel gibt jemand anderes die Hinweise.
      for (const team of [0, 1] as const) {
        const seats = teamOf(state, team);
        const spy = seats.findIndex((s) => s.spy);
        seats.forEach((s, i) => (s.spy = i === (spy + 1) % seats.length));
      }
      return clues.sync(state, ctx);
    }
    if (state.phase === 'teams') {
      if (move.type === 'join') {
        if (!me) return null;
        if (move.spy) for (const s of teamOf(state, move.team)) s.spy = false;
        Object.assign(me, { team: move.team, spy: move.spy });
        return { state };
      }
      if (id !== state.leader) return null;
      if (move.type === 'shuffle') {
        deal(state, ctx);
        return { state };
      }
      if (move.type !== 'begin' || !mayBegin(state)) return null;
      const used = new Set(state.rows);
      // Wörter vom letzten Spiel kommen nicht gleich wieder.
      const fresh = Array.from({ length: WORD_COUNT }, (_, i) => i).filter((i) => !used.has(i));
      state.rows = shuffle(fresh, ctx.random).slice(0, BOARD);
      state.turn = ctx.random(2) as Team;
      const cards = [
        ...Array<CluesOwner>(9).fill(state.turn),
        ...Array<CluesOwner>(8).fill(other(state.turn)),
        ...Array<CluesOwner>(7).fill('neutral'),
        'bomb' as const,
      ];
      state.owners = shuffle(cards, ctx.random);
      state.open = Array<boolean>(BOARD).fill(false);
      state.phase = 'clue';
      state.step++;
      return { state };
    }

    if (!me || me.team !== state.turn) return null;
    if (move.type === 'clue') {
      if (state.phase !== 'clue' || !me.spy || !allowed(state, move.word)) return null;
      state.clue = { word: move.word, count: move.count };
      state.log.push({ team: me.team, ...state.clue });
      state.left = move.count + 1;
      state.phase = 'guess';
      state.step++;
      return { state };
    }
    if (state.phase !== 'guess' || me.spy) return null;
    if (move.type === 'mark') {
      if (move.at === null) delete state.marks[id];
      else if (state.open[move.at]) return null;
      else state.marks[id] = move.at;
      return { state };
    }
    if (move.type === 'pass') {
      // Mindestens ein Wort muss das Team versuchen.
      if (state.left > state.clue!.count) return null;
      state.step++;
      pass(state);
      return { state };
    }
    if (move.type !== 'guess' || state.open[move.at]) return null;
    state.step++;
    state.open[move.at] = true;
    state.last = move.at;
    state.marks = Object.fromEntries(Object.entries(state.marks).filter(([, at]) => at !== move.at));
    state.left--;
    const owner = state.owners[move.at]!;
    if (owner === 'bomb') finish(state, other(state.turn), 'bomb');
    else if (owner !== 'neutral' && state.owners.every((o, i) => o !== owner || state.open[i])) finish(state, owner, 'words');
    else if (owner !== state.turn || state.left === 0) pass(state);
    return { state };
  },

  sync(old, ctx) {
    const state = copy(old);
    state.leader = ctx.seats.find((s) => s.host)?.id ?? null;
    const players = ctx.seats.filter((s) => s.role === 'player');
    const before = state.teams;
    state.teams = before.filter((s) => players.some((p) => p.id === s.id));
    for (const id of Object.keys(state.marks)) if (!state.teams.some((s) => s.id === id)) delete state.marks[id];
    if (state.phase === 'teams') {
      for (const { id } of players) {
        if (state.teams.some((s) => s.id === id)) continue;
        state.teams.push({ id, team: teamOf(state, 0).length <= teamOf(state, 1).length ? 0 : 1, spy: false });
      }
    } else if (state.phase !== 'done') {
      for (const team of [0, 1] as const) {
        const seats = teamOf(state, team);
        if (seats.length < 2) {
          state.step++;
          finish(state, other(team), 'left');
          return { state };
        }
        // Geht die Person mit dem Plan, übernimmt jemand aus dem Team.
        if (!seats.some((s) => s.spy)) seats[0]!.spy = true;
      }
    }
    return { state };
  },

  // Eine Vorauswahl ändert die Stellung nicht und darf sich beliebig oft ändern.
  repeatable: (move) => move.type === 'mark',
  key: (state) => `${state.round}:${state.step}:${state.phase}`,
  wakeAt: () => null,
  wake: (state) => ({ state }),

  view(state, viewer) {
    const me = state.teams.find((s) => s.id === viewer);
    const done = state.phase === 'done';
    const plan = done || (me?.spy && state.phase !== 'teams');
    const count = (team: Team) => state.owners.filter((o, i) => o === team && !state.open[i]).length;
    return {
      phase: state.phase,
      round: state.round,
      language: state.language,
      leader: state.leader,
      teams: state.teams,
      cards:
        state.phase === 'teams'
          ? []
          : state.rows.map((row, i) => ({
              word: word(row, state.language),
              open: state.open[i]!,
              owner: plan || state.open[i] ? state.owners[i]! : null,
            })),
      marks: state.marks,
      turn: state.phase === 'clue' || state.phase === 'guess' ? state.turn : null,
      clue: state.clue,
      left: state.left,
      mayPass: state.phase === 'guess' && state.left <= (state.clue?.count ?? 0),
      remaining: [count(0), count(1)],
      log: state.log,
      last: state.last,
      winner: state.winner,
      reason: state.reason,
      mayBegin: state.phase === 'teams' && mayBegin(state),
    };
  },
};
