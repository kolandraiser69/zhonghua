import { cleanText } from '../protocol.ts';
import type { Song, SongsMove, SongsView } from '../views.ts';
import { SONGS_EACH } from '../party.ts';
import { VIDEO_ID } from '../youtube.ts';
import { shuffle } from './cards.ts';
import { copy, isRecord, type Ctx, type GameModule, type Step } from './module.ts';

const THEME_MAX = 60;
const TITLE_MAX = 100;

interface Entry extends Song {
  by: string[];
  wins: number;
}
interface Options {
  theme: string;
  perPerson: number;
}
export interface SongsState extends Options {
  phase: SongsView['phase'];
  round: number;
  step: number;
  /** Eingereicht, pro Person. */
  submitted: Record<string, Song[]>;
  entries: Entry[];
  /** Songs dieser Runde als Nummern in `entries`. Immer zwei hintereinander treten an. */
  queue: number[];
  winners: number[];
  duel: { songs: [number, number]; playing: 0 | 1; number: number; of: number; votes: Record<string, 0 | 1>; winner: 0 | 1 | null; lot: boolean } | null;
  /** Stand der Lobby, für die Sicht. */
  people: { id: string; player: boolean; connected: boolean }[];
  leader: string | null;
}

const parseTheme = (input: unknown): string | null =>
  (typeof input === 'string' && input.length <= 500 && cleanText(input, THEME_MAX)) || null;

/** Ein eingereichter Song. Ohne Titel steht dort der kurze Link. */
export function parseSong({ video, title }: Record<string, unknown>): Song | null {
  if (typeof video !== 'string' || !VIDEO_ID.test(video) || typeof title !== 'string' || title.length > 1000) return null;
  return { video, title: cleanText(title, TITLE_MAX) || `youtu.be/${video}` };
}

const begin = ({ theme, perPerson }: Options, round: number): SongsState => ({
  theme,
  perPerson,
  phase: 'submit',
  round,
  step: 0,
  submitted: {},
  entries: [],
  queue: [],
  winners: [],
  duel: null,
  people: [],
  leader: null,
});

function meet(state: SongsState, ctx: Ctx): SongsState {
  state.people = ctx.seats.map(({ id, role, connected }) => ({ id, player: role === 'player', connected }));
  state.leader = ctx.seats.find((s) => s.host)?.id ?? null;
  return state;
}

/** Dasselbe Video von zwei Personen tritt nur einmal an. */
function collect(submitted: Record<string, Song[]>): Entry[] {
  const entries = new Map<string, Entry>();
  for (const [id, songs] of Object.entries(submitted)) {
    for (const song of songs) {
      const known = entries.get(song.video);
      if (known) known.by.push(id);
      else entries.set(song.video, { ...song, by: [id], wins: 0 });
    }
  }
  return [...entries.values()];
}

function nextDuel(state: SongsState): void {
  if (state.queue.length < 2) {
    // Bleibt einer übrig, kommt er kampflos weiter und tritt dann zuerst an.
    state.queue = [...state.queue, ...state.winners];
    state.winners = [];
  }
  if (state.queue.length < 2) {
    state.phase = 'done';
    state.duel = null;
    return;
  }
  const [a, b] = state.queue.splice(0, 2) as [number, number];
  state.duel = {
    songs: [a, b],
    playing: 0,
    number: state.entries.reduce((n, e) => n + e.wins, 1),
    // Jedes Duell wirft genau einen Song raus.
    of: state.entries.length - 1,
    votes: {},
    winner: null,
    lot: false,
  };
  state.phase = 'play';
}

function tally(votes: Record<string, 0 | 1>): [number, number] {
  const second = Object.values(votes).filter((v) => v === 1).length;
  return [Object.keys(votes).length - second, second];
}

function decide(state: SongsState, ctx: Ctx): void {
  const duel = state.duel!;
  const [a, b] = tally(duel.votes);
  duel.lot = a === b;
  duel.winner = duel.lot ? (ctx.random(2) as 0 | 1) : a > b ? 0 : 1;
  const winner = duel.songs[duel.winner];
  state.entries[winner]!.wins++;
  state.winners.push(winner);
  state.phase = 'result';
  state.step++;
}

/** Wer einen der beiden Songs eingereicht hat, stimmt bei diesem Duell nicht ab. */
const barred = (state: SongsState, id: string): boolean => state.duel?.songs.some((i) => state.entries[i]!.by.includes(id)) ?? false;
const voters = (state: SongsState) => state.people.filter((p) => p.connected && !barred(state, p.id));

/** Alle, die gerade verbunden sind und abstimmen dürfen, haben es getan. */
function decideIfReady(state: SongsState, ctx: Ctx): Step<SongsState> {
  const votes = state.duel?.votes ?? {};
  const all = voters(state).every((p) => p.id in votes);
  if (state.phase === 'vote' && Object.keys(votes).length > 0 && all) decide(state, ctx);
  return { state };
}

function mayNext(state: SongsState): boolean {
  if (state.phase === 'submit') return collect(state.submitted).length >= 2;
  // Ist niemand mehr da, der abstimmen darf, entscheidet das Los.
  if (state.phase === 'vote') return Object.keys(state.duel!.votes).length > 0 || voters(state).length === 0;
  return state.phase !== 'done';
}

export const songs: GameModule<SongsState, SongsMove, Options, SongsView> = {
  parseOptions(input) {
    if (!isRecord(input)) return null;
    const theme = parseTheme(input.theme);
    const { perPerson } = input;
    return theme && Number.isInteger(perPerson) && (perPerson as number) >= 1 && (perPerson as number) <= SONGS_EACH.at(-1)! ? { theme, perPerson: perPerson as number } : null;
  },

  start(options, ctx) {
    // Zwei reichen ein, und jemand Drittes muss abstimmen können. Das geht auch beim Zuschauen.
    if (ctx.seats.filter((s) => s.role === 'player').length < 2 || ctx.seats.length < 3) return null;
    return { state: meet(begin(options, 1), ctx) };
  },

  parseMove(input) {
    if (!isRecord(input)) return null;
    if (input.type === 'add') {
      const song = parseSong(input);
      return song && { type: 'add', ...song };
    }
    if (input.type === 'remove') return typeof input.video === 'string' ? { type: 'remove', video: input.video } : null;
    if (input.type === 'vote') {
      return input.choice === 0 || input.choice === 1 ? { type: 'vote', choice: input.choice } : null;
    }
    if (input.type === 'again') {
      const theme = parseTheme(input.theme);
      return theme ? { type: 'again', theme } : null;
    }
    return input.type === 'next' ? { type: 'next' } : null;
  },

  move(old, id, move, ctx) {
    const state = meet(copy(old), ctx);
    const person = state.people.find((p) => p.id === id);
    if (!person) return null;

    if (move.type === 'add' || move.type === 'remove') {
      if (state.phase !== 'submit' || !person.player) return null;
      const mine = state.submitted[id] ?? [];
      const known = mine.some((s) => s.video === move.video);
      if (move.type === 'remove') {
        if (!known) return null;
        state.submitted[id] = mine.filter((s) => s.video !== move.video);
      } else {
        if (known || mine.length >= state.perPerson) return null;
        state.submitted[id] = [...mine, { video: move.video, title: move.title }];
      }
      return { state };
    }
    if (move.type === 'vote') {
      if (state.phase !== 'vote' || id in state.duel!.votes || barred(state, id)) return null;
      state.duel!.votes[id] = move.choice;
      return decideIfReady(state, ctx);
    }

    // Ab hier schaltet nur der Host.
    if (id !== state.leader) return null;
    if (move.type === 'again') {
      if (state.phase !== 'done') return null;
      return { state: meet(begin({ theme: move.theme, perPerson: state.perPerson }, state.round + 1), ctx) };
    }
    if (!mayNext(state)) return null;
    state.step++;
    if (state.phase === 'submit') {
      state.entries = collect(state.submitted);
      state.queue = shuffle(
        state.entries.map((_, i) => i),
        ctx.random,
      );
      nextDuel(state);
    } else if (state.phase === 'play') {
      if (state.duel!.playing === 0) state.duel!.playing = 1;
      else state.phase = 'vote';
    } else if (state.phase === 'vote') decide(state, ctx);
    else nextDuel(state);
    return { state };
  },

  sync(old, ctx) {
    const state = meet(copy(old), ctx);
    // Wer vor dem Start geht oder nur noch zuschaut, nimmt seine Songs mit.
    if (state.phase === 'submit') {
      for (const id of Object.keys(state.submitted)) {
        if (!state.people.some((p) => p.id === id && p.player)) delete state.submitted[id];
      }
    }
    return decideIfReady(state, ctx);
  },

  // Einreichen und Abstimmen ändern den Schlüssel nicht, damit alle gleichzeitig können.
  key: (state) => `${state.round}:${state.step}:${state.phase}`,
  wakeAt: () => null,
  wake: (state) => ({ state }),

  view(state, viewer) {
    const { duel } = state;
    const song = (i: number): Song => ({ video: state.entries[i]!.video, title: state.entries[i]!.title });
    return {
      phase: state.phase,
      round: state.round,
      theme: state.theme,
      perPerson: state.perPerson,
      leader: state.leader,
      mine: state.submitted[viewer] ?? [],
      counts: state.people
        .filter((p) => p.player)
        .map(({ id }) => ({ id, count: state.submitted[id]?.length ?? 0 })),
      mayNext: viewer === state.leader && mayNext(state),
      duel: duel && {
        songs: [song(duel.songs[0]), song(duel.songs[1])],
        playing: duel.playing,
        number: duel.number,
        of: duel.of,
        voted: Object.keys(duel.votes).length,
        voters: state.people.filter((p) => (p.connected && !barred(state, p.id)) || p.id in duel.votes).length,
        barred: barred(state, viewer),
        mine: duel.votes[viewer] ?? null,
        votes: state.phase === 'result' ? tally(duel.votes) : null,
        winner: duel.winner,
        lot: duel.lot,
      },
      ranking:
        state.phase === 'done'
          ? state.entries
              .map(({ by, wins, video, title }) => ({ song: { video, title }, by, wins }))
              // Der Sieger steht vorn, auch wenn ein Freilos ihm einen Sieg gespart hat.
              .sort((a, b) => Number(b.song.video === champion(state)) - Number(a.song.video === champion(state)) || b.wins - a.wins)
          : null,
    };
  },
};

const champion = (state: SongsState): string | undefined => state.entries[state.queue[0] ?? -1]?.video;
