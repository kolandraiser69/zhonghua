import type { Song, SongspyMove, SongspyView } from '../views.ts';
import { isWordLanguage, plainWord, type WordLanguage } from '../words.ts';
import { shuffle } from './cards.ts';
import { cell } from './duel.ts';
import { CHOICES, countVotes, deal, finish, type Suspicion } from './impostor.ts';
import { copy, isRecord, type Ctx, type GameModule } from './module.ts';
import { parseSong } from './songs.ts';
import { categoryOf, word } from './words.ts';

interface Options {
  language: WordLanguage;
  perPerson: number;
}
export interface SongspyState extends Options, Suspicion {
  phase: SongspyView['phase'];
  round: number;
  lap: number;
  /** `songs` ist gelaufen, `next` eingereicht und noch geheim. */
  seats: { id: string; songs: Song[]; next: Song | null; vote: string | null; points: number }[];
  /** Wessen Song in diesem Durchgang noch kommt, der laufende zuerst. */
  queue: string[];
  leader: string | null;
}

const players = (ctx: Ctx) => ctx.seats.filter((s) => s.role === 'player');
const leaderOf = (ctx: Ctx) => ctx.seats.find((s) => s.host)?.id ?? null;

/** Lange Wörter verraten sich auch mitten im Titel, kurze nur als eigenes Wort. */
export function givesAway(title: string, secret: string): boolean {
  const plain = plainWord(secret.replace(/\u00AD/g, ''));
  if (plain.length > 4) return plainWord(title).includes(plain);
  return title.split(/[^\p{L}\p{N}]+/u).some((part) => plainWord(part) === plain) || (/[^\u0000-\u024F]/.test(plain) && plainWord(title).includes(plain));
}

function begin(state: SongspyState, ctx: Ctx): SongspyState {
  const old = new Map(state.seats.map((s) => [s.id, s.points]));
  const ids = players(ctx).map((s) => s.id);
  state.seats = ids.map((id) => ({ id, songs: [], next: null, vote: null, points: old.get(id) ?? 0 }));
  deal(state, ids, ctx);
  return Object.assign(state, { phase: 'submit', lap: 1, queue: [], leader: leaderOf(ctx) });
}

/** Deckt den vordersten Song auf. Ist keiner mehr da, geht es weiter. */
function playNext(state: SongspyState): void {
  const seat = state.seats.find((s) => s.id === state.queue[0]);
  state.step++;
  if (seat) {
    seat.songs.push(seat.next!);
    seat.next = null;
    state.phase = 'play';
  } else if (state.lap < state.perPerson) {
    state.lap++;
    state.phase = 'submit';
  } else state.phase = 'vote';
}

function playIfReady(state: SongspyState, ctx: Ctx): void {
  if (state.phase !== 'submit' || state.seats.some((s) => s.next === null)) return;
  state.queue = shuffle(state.seats.map((s) => s.id), ctx.random);
  playNext(state);
}

export const songspy: GameModule<SongspyState, SongspyMove, Options, SongspyView> = {
  parseOptions(input) {
    if (!isRecord(input) || !isWordLanguage(input.language)) return null;
    const { language, perPerson } = input;
    return perPerson === 1 || perPerson === 2 ? { language, perPerson } : null;
  },

  start({ language, perPerson }, ctx) {
    if (players(ctx).length < 3) return null;
    const empty: SongspyState = {
      language, perPerson, phase: 'submit', round: 1, step: 0, lap: 1, seats: [], queue: [], leader: null, row: 0, used: [], impostor: '', choices: [], guess: null, accused: null, result: null,
    };
    return { state: begin(empty, ctx) };
  },

  parseMove(input) {
    if (!isRecord(input)) return null;
    if (input.type === 'next' || input.type === 'remove') return { type: input.type };
    if (input.type === 'vote') return typeof input.id === 'string' ? { type: 'vote', id: input.id } : null;
    if (input.type === 'guess') {
      const choice = cell(input.choice, CHOICES);
      return choice === null ? null : { type: 'guess', choice };
    }
    const song = input.type === 'add' ? parseSong(input) : null;
    return song && { type: 'add', ...song };
  },

  move(old, id, move, ctx) {
    const state = copy(old);
    if (move.type === 'next') {
      if (state.phase === 'done') {
        if (players(ctx).length < 3 || !players(ctx).some((p) => p.id === id)) return null;
        state.round++;
        state.step++;
        return { state: begin(state, ctx) };
      }
      if (state.phase !== 'play' || id !== state.leader) return null;
      state.queue.shift();
      playNext(state);
      return { state };
    }
    const seat = state.seats.find((s) => s.id === id);
    if (!seat) return null;
    if (move.type === 'add') {
      if (state.phase !== 'submit' || seat.next || state.seats.some((s) => s.songs.some((x) => x.video === move.video))) return null;
      // Beim Impostor nicht prüfen: Eine Ablehnung würde ihm das Wort verraten.
      if (id !== state.impostor && givesAway(move.title, word(state.row, state.language))) return null;
      seat.next = { video: move.video, title: move.title };
      playIfReady(state, ctx);
      return { state };
    }
    if (move.type === 'remove') {
      if (state.phase !== 'submit' || !seat.next) return null;
      seat.next = null;
      return { state };
    }
    if (move.type === 'vote') {
      if (state.phase !== 'vote' || seat.vote !== null || move.id === id || !state.seats.some((s) => s.id === move.id)) return null;
      seat.vote = move.id;
      countVotes(state);
      return { state };
    }
    if (state.phase !== 'guess' || id !== state.impostor) return null;
    state.step++;
    state.guess = move.choice;
    finish(state, state.choices[move.choice] === state.row ? 'guessed' : 'found');
    return { state };
  },

  sync(old, ctx) {
    const state = copy(old);
    state.leader = leaderOf(ctx);
    const here = new Set(players(ctx).map((p) => p.id));
    const lost = state.seats.filter((s) => !here.has(s.id)).map((s) => s.id);
    if (lost.length === 0) return { state };
    state.seats = state.seats.filter((s) => here.has(s.id));
    if (state.phase === 'done') return { state };
    state.step++;
    if (lost.includes(state.impostor) || state.seats.length < 3) {
      finish(state, 'left');
      return { state };
    }
    for (const s of state.seats) if (s.vote && lost.includes(s.vote)) s.vote = null;
    const current = state.queue[0];
    state.queue = state.queue.filter((id) => here.has(id));
    if (state.phase === 'play' && state.queue[0] !== current) playNext(state);
    playIfReady(state, ctx);
    countVotes(state);
    return { state };
  },

  // Einreichen und Abstimmen ändern den Schlüssel nicht, damit alle gleichzeitig können.
  key: (state) => `${state.round}:${state.step}:${state.phase}`,
  wakeAt: () => null,
  wake: (state) => ({ state }),

  view(state, viewer) {
    const done = state.phase === 'done';
    const mine = state.seats.find((s) => s.id === viewer);
    const isImpostor = mine !== undefined && viewer === state.impostor;
    const counted = done || state.phase === 'guess';
    const current = state.phase === 'play' ? state.seats.find((s) => s.id === state.queue[0]) : undefined;
    return {
      phase: state.phase,
      round: state.round,
      lap: state.lap,
      perPerson: state.perPerson,
      language: state.language,
      category: categoryOf(state.row),
      word: done || (mine && !isImpostor) ? word(state.row, state.language) : null,
      youAre: isImpostor ? 'impostor' : mine ? 'group' : null,
      leader: state.leader,
      mine: mine?.next ?? null,
      seats: state.seats.map((s) => ({
        id: s.id,
        songs: s.songs,
        ready: state.phase === 'submit' && s.next !== null,
        voted: s.vote !== null,
        vote: counted || s.id === viewer ? s.vote : null,
        points: s.points,
      })),
      playing: current ? { by: current.id, song: current.songs.at(-1)!, number: state.seats.length - state.queue.length + 1, of: state.seats.length } : null,
      choices: (isImpostor && state.phase === 'guess') || (done && state.guess !== null) ? state.choices.map((r) => word(r, state.language)) : null,
      guess: done ? state.guess : null,
      impostor: counted ? (done || state.accused === state.impostor ? state.impostor : null) : null,
      result: state.result,
    };
  },
};
