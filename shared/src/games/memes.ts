import { MEME_ROUNDS, MEME_SECONDS, MEME_SOURCES, MEME_TEXT, type MemeSource } from '../party.ts';
import { cleanText } from '../protocol.ts';
import type { Meme, MemesMove, MemesView } from '../views.ts';
import { copy, isRecord, type Ctx, type GameModule } from './module.ts';

interface Options {
  rounds: number;
  seconds: number;
  /** `known`: bekannte Vorlagen aus dem Netz, `own`: selbst hochgeladene Bilder. */
  source: MemeSource;
}
interface MemeSeat {
  id: string;
  points: number;
  gained: number;
  photo: string | null;
  text: string | null;
  /** Bewertung des gerade gezeigten Bilds. */
  vote: number | null;
  seen: string[];
}
export interface MemesState extends Options {
  phase: MemesView['phase'];
  game: number;
  round: number;
  until: number | null;
  leader: string | null;
  seats: MemeSeat[];
  /** Nur Kennungen. Die Bilder selbst liegen außerhalb des Spielzustands. */
  photos: { id: string; by: string }[];
  uses: Record<string, number>;
  /** In gemischter Reihenfolge, wird nacheinander gezeigt. */
  shown: Omit<Meme, 'score'>[];
  at: number;
  score: number;
  /** Alles schon Bewertete dieser Partie. */
  made: (Meme & { round: number })[];
}

export const VOTE_MS = 25_000;
export const SHOW_MS = 4_500;
export const MEME_GRACE_MS = 1_500;

const players = (ctx: Ctx) => ctx.seats.filter((s) => s.role === 'player');
const leaderOf = (ctx: Ctx) => ctx.seats.find((s) => s.host)?.id ?? null;
export const photosNeeded = (seats: number) => Math.max(3, seats);

function addSeats(state: MemesState, ctx: Ctx): void {
  for (const p of players(ctx)) if (!state.seats.some((s) => s.id === p.id)) state.seats.push({ id: p.id, points: 0, gained: 0, photo: null, text: null, vote: null, seen: [] });
}

/** Alle bekommen ein anderes Bild, möglichst ein neues, selten gezeigtes und nicht das eigene. */
function nextRound(state: MemesState, ctx: Ctx): void {
  addSeats(state, ctx);
  state.round++;
  state.phase = 'write';
  state.until = ctx.now + state.seconds * 1000;
  state.shown = [];
  state.at = 0;
  const free = [...state.photos];
  const order = [...state.seats];
  while (order.length > 0) {
    const seat = order.splice(ctx.random(order.length), 1)[0]!;
    const pool = free.length > 0 ? free : state.photos;
    const cost = (p: { id: string; by: string }) => (seat.seen.includes(p.id) ? 100 : 0) + (p.by === seat.id ? 10 : 0) + (state.uses[p.id] ?? 0);
    const least = Math.min(...pool.map(cost));
    const fits = pool.filter((p) => cost(p) === least);
    const photo = fits[ctx.random(fits.length)]!;
    if (free.includes(photo)) free.splice(free.indexOf(photo), 1);
    state.uses[photo.id] = (state.uses[photo.id] ?? 0) + 1;
    seat.seen.push(photo.id);
    Object.assign(seat, { gained: 0, photo: photo.id, text: null, vote: null });
  }
}

/** Sind keine Vorlagen da, nehmen alle eigene Bilder. */
function open(options: Options, ctx: Ctx, game: number, uses: Record<string, number> = {}): MemesState {
  const known = options.source === 'known' ? (ctx.memes ?? []) : [];
  const state: MemesState = {
    rounds: options.rounds, seconds: options.seconds, source: options.source, phase: 'collect', game, round: 0, until: null, leader: leaderOf(ctx),
    seats: [], photos: known.length > 0 ? known.map((id) => ({ id, by: '' })) : [...(ctx.photos ?? [])], uses, shown: [], at: 0, score: 0, made: [],
  };
  addSeats(state, ctx);
  if (known.length > 0) nextRound(state, ctx);
  return state;
}

function toVote(state: MemesState, ctx: Ctx): void {
  const memes = state.seats.flatMap((s) => (s.photo && s.text ? [{ by: s.id, photo: s.photo, text: s.text }] : []));
  state.shown = [];
  while (memes.length > 0) state.shown.push(memes.splice(ctx.random(memes.length), 1)[0]!);
  state.at = 0;
  showOrScore(state, ctx);
}

function showOrScore(state: MemesState, ctx: Ctx): void {
  for (const seat of state.seats) seat.vote = null;
  if (state.at < state.shown.length) {
    state.phase = 'vote';
    state.until = ctx.now + VOTE_MS;
  } else {
    state.phase = 'scores';
    state.until = null;
  }
}

/** 0 bis 100: der Durchschnitt aller, die bewertet haben. */
function count(state: MemesState, ctx: Ctx): void {
  const meme = state.shown[state.at]!;
  const votes = state.seats.flatMap((s) => (s.vote === null ? [] : [s.vote]));
  state.score = votes.length ? Math.round((votes.reduce((a, b) => a + b, 0) * 50) / votes.length) : 0;
  const author = state.seats.find((s) => s.id === meme.by);
  if (author) {
    author.gained = state.score;
    author.points += state.score;
  }
  state.made.push({ ...meme, score: state.score, round: state.round });
  state.phase = 'show';
  state.until = ctx.now + SHOW_MS;
}

function advance(state: MemesState, ctx: Ctx): void {
  const here = state.seats.filter((s) => ctx.seats.find((p) => p.id === s.id)?.connected);
  if (here.length === 0) return;
  if (state.phase === 'write' && here.every((s) => s.text !== null)) toVote(state, ctx);
  else if (state.phase === 'vote') {
    const by = state.shown[state.at]!.by;
    const voters = here.filter((s) => s.id !== by);
    if (voters.length > 0 && voters.every((s) => s.vote !== null)) count(state, ctx);
  }
}

export const memes: GameModule<MemesState, MemesMove, Options, MemesView> = {
  parseOptions(input) {
    if (!isRecord(input)) return null;
    const rounds = MEME_ROUNDS.find((n) => n === input.rounds);
    const seconds = MEME_SECONDS.find((n) => n === input.seconds);
    const source = MEME_SOURCES.find((s) => s === input.source);
    return rounds && seconds && source ? { rounds, seconds, source } : null;
  },
  start(options, ctx) {
    return players(ctx).length < 3 ? null : { state: open(options, ctx, 1) };
  },
  parseMove(input) {
    if (!isRecord(input)) return null;
    if (input.type === 'next') return { type: 'next' };
    if (input.type === 'caption') {
      const text = typeof input.text === 'string' ? cleanText(input.text, MEME_TEXT) : '';
      return text ? { type: 'caption', text } : null;
    }
    return input.type === 'vote' && (input.value === 0 || input.value === 1 || input.value === 2) ? { type: 'vote', value: input.value } : null;
  },
  move(old, id, move, ctx) {
    const state = copy(old);
    if (move.type === 'next') {
      if (id !== state.leader) return null;
      if (state.phase === 'collect') {
        if (state.seats.length < 3 || state.photos.length < photosNeeded(state.seats.length)) return null;
        nextRound(state, ctx);
      } else if (state.phase === 'scores') {
        if (state.round >= state.rounds) state.phase = 'done';
        else nextRound(state, ctx);
      } else if (state.phase === 'done') return players(ctx).length < 3 ? null : { state: open(state, ctx, state.game + 1, state.uses) };
      else return null;
      return { state };
    }
    const seat = state.seats.find((s) => s.id === id);
    if (!seat) return null;
    if (move.type === 'caption') {
      if (state.phase !== 'write' || seat.text !== null) return null;
      seat.text = move.text;
    } else {
      if (state.phase !== 'vote' || seat.vote !== null || state.shown[state.at]!.by === id) return null;
      seat.vote = move.value;
    }
    advance(state, ctx);
    return { state };
  },
  sync(old, ctx) {
    const here = new Set(players(ctx).map((p) => p.id));
    const state = copy(old);
    state.leader = leaderOf(ctx);
    state.seats = state.seats.filter((s) => here.has(s.id));
    if (state.phase === 'collect') {
      state.photos = [...(ctx.photos ?? [])];
      addSeats(state, ctx);
    }
    advance(state, ctx);
    return { state };
  },
  key: (state) => `${state.game}:${state.round}:${state.phase}:${state.at}`,
  takesPhotos: (state) => state.phase === 'collect',
  wakeAt: (state) => (state.until === null ? null : state.until + (state.phase === 'show' ? 0 : MEME_GRACE_MS)),
  wake(old, ctx) {
    const at = memes.wakeAt(old);
    if (at === null || ctx.now < at) return { state: old };
    const state = copy(old);
    if (state.phase === 'write') toVote(state, ctx);
    else if (state.phase === 'vote') count(state, ctx);
    else {
      state.at++;
      showOrScore(state, ctx);
    }
    return { state };
  },
  view(state, viewer) {
    const mine = state.seats.find((s) => s.id === viewer);
    const meme = state.phase === 'vote' || state.phase === 'show' ? state.shown[state.at]! : null;
    const best = Math.max(0, ...state.seats.map((s) => s.points));
    const writing = state.phase === 'write';
    const over = state.phase === 'done';
    const bare = ({ by, photo, text, score }: Meme): Meme => ({ by, photo, text, score });
    return {
      phase: state.phase,
      round: state.round,
      rounds: state.rounds,
      until: state.until,
      leader: state.leader,
      photos: state.phase === 'collect' ? state.photos.filter((p) => p.by === viewer).map((p) => p.id) : [],
      total: state.photos.length,
      needed: photosNeeded(state.seats.length),
      missing: state.phase === 'collect' && state.source === 'known',
      task: writing && mine?.photo ? { photo: mine.photo, text: mine.text } : null,
      meme: meme && { photo: meme.photo, text: meme.text, own: meme.by === viewer, by: state.phase === 'show' ? meme.by : null, score: state.phase === 'show' ? state.score : null },
      at: state.at + 1,
      of: state.shown.length,
      vote: mine?.vote ?? null,
      made: over || state.phase === 'scores' ? state.made.filter((m) => over || m.round === state.round).map(bare).sort((a, b) => b.score - a.score) : [],
      seats: state.seats.map((s) => ({
        id: s.id,
        points: s.points,
        gained: s.gained,
        photos: state.photos.filter((p) => p.by === s.id).length,
        // Wer das gezeigte Bild gemacht hat, bewertet nicht. Das soll niemand an der Reihe oben ablesen.
        ready: writing && s.text !== null,
      })),
      winners: over ? state.seats.filter((s) => s.points === best).map((s) => s.id) : [],
    };
  },
};
