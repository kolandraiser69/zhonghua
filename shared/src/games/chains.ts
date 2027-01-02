import {
  DOODLE_LIMIT, DOODLE_SECONDS, DOODLE_TEXT, DOODLE_TEXT_SECONDS, SKETCH_CHUNK, TALE_PARTS, TALE_SECONDS, TALE_TEXT,
} from '../party.ts';
import { cleanText } from '../protocol.ts';
import type { ChainMove, ChainPart, ChainView, Stroke } from '../views.ts';
import { isWordLanguage, type WordLanguage } from '../words.ts';
import { shuffle } from './cards.ts';
import { cell } from './duel.ts';
import { copy, isRecord, type Ctx, type GameModule } from './module.ts';
import { readStroke } from './sketch.ts';
import { WORD_COUNT, word } from './words.ts';

/**
 * Kritzelpost und Fortsetzung folgt. Jede Person beginnt eine Kette, dann wandern alle Ketten gleichzeitig weiter.
 * Man sieht immer nur das letzte Glied, ohne Namen.
 */
interface Options {
  language: WordLanguage;
  seconds: number;
  /** Glieder pro Kette. 0: so viele wie Personen. */
  parts: number;
}
interface Work {
  text: string;
  ink: Stroke[];
  size: number;
  ready: boolean;
}
export interface ChainState extends Options {
  kind: 'doodles' | 'tales';
  game: number;
  phase: ChainView['phase'];
  step: number;
  steps: number;
  until: number | null;
  leader: string | null;
  /** Reihenfolge, in der die Ketten wandern. Bleibt fest, auch wenn jemand geht. */
  order: string[];
  /** Wer noch da ist, mit dem Stand dieser Runde. */
  work: Record<string, Work>;
  chains: { owner: string; idea: string; parts: ChainPart[] }[];
  /** Welche Kette gerade gezeigt wird und wie viele Glieder davon. */
  at: number;
  shown: number;
  /** Am Ende blättert jede Person für sich. */
  looks: Record<string, number>;
}

/** Letzte Eingaben dürfen kurz nach Ablauf noch ankommen. */
export const CHAIN_GRACE_MS = 1_500;
const LEAST = { doodles: 3, tales: 2 } as const;

const players = (ctx: Ctx) => ctx.seats.filter((s) => s.role === 'player');
const leaderOf = (ctx: Ctx) => ctx.seats.find((s) => s.host)?.id ?? null;
const draws = (state: ChainState) => state.kind === 'doodles' && state.step % 2 === 1;
const here = (state: ChainState) => state.order.filter((id) => state.work[id]);

/** Die Kette, an der diese Person in dieser Runde arbeitet. */
export function chainOf(state: ChainState, id: string): ChainState['chains'][number] | null {
  const seat = state.order.indexOf(id);
  const n = state.order.length;
  return seat < 0 ? null : state.chains[(((seat - state.step) % n) + n) % n]!;
}

function nextStep(state: ChainState, ctx: Ctx): void {
  for (const id of here(state)) state.work[id] = { text: '', ink: [], size: 0, ready: false };
  const seconds = state.kind === 'doodles' && !draws(state) ? DOODLE_TEXT_SECONDS : state.seconds;
  state.until = ctx.now + seconds * 1000;
}

function begin(kind: ChainState['kind'], options: Options, ctx: Ctx, game: number): ChainState | null {
  const ids = players(ctx).map((p) => p.id);
  if (ids.length < LEAST[kind]) return null;
  const order = shuffle(ids, ctx.random);
  const ideas: number[] = [];
  while (ideas.length < ids.length) {
    const next = ctx.random(WORD_COUNT);
    if (!ideas.includes(next)) ideas.push(next);
  }
  const state: ChainState = {
    kind, language: options.language, seconds: options.seconds, parts: options.parts, game, phase: 'make', step: 0, steps: options.parts || ids.length, until: null, leader: leaderOf(ctx), order,
    work: Object.fromEntries(order.map((id) => [id, { text: '', ink: [], size: 0, ready: false }])),
    chains: order.map((owner, i) => ({ owner, idea: word(ideas[i]!, options.language).replace(/\u00AD/g, ''), parts: [] })),
    at: 0, shown: 0, looks: {},
  };
  nextStep(state, ctx);
  return state;
}

/** Zeigt bei Zeichnungen ein Glied nach dem anderen, bei Geschichten gleich die ganze. */
const firstShown = (state: ChainState) => (state.kind === 'doodles' ? 1 : (state.chains[state.at]?.parts.length ?? 0));

function commit(state: ChainState, ctx: Ctx): void {
  for (const by of state.order) {
    const chain = chainOf(state, by)!;
    const work = state.work[by];
    if (draws(state)) {
      if (work?.ink.length) chain.parts.push({ by, text: null, ink: work.ink });
    } else if (work?.text) chain.parts.push({ by, text: work.text, ink: null });
    // Ohne ersten Satz gilt der Vorschlag, sonst hätte niemand etwas zu zeichnen.
    else if (state.kind === 'doodles' && state.step === 0) chain.parts.push({ by, text: chain.idea, ink: null });
  }
  state.step++;
  if (state.step < state.steps && here(state).length >= 2) nextStep(state, ctx);
  else show(state);
}

function show(state: ChainState): void {
  state.chains = state.chains.filter((c) => c.parts.length > 0);
  state.until = null;
  state.at = 0;
  state.phase = state.chains.length > 0 ? 'show' : 'done';
  state.shown = firstShown(state);
}

/** Wer nur kurz keine Verbindung hat, darf weitermachen. Die Uhr begrenzt das Warten. */
function advance(state: ChainState, ctx: Ctx): void {
  if (state.phase !== 'make') return;
  const ids = here(state);
  if (ids.length < 2 || ids.every((id) => state.work[id]!.ready)) commit(state, ctx);
}

function parseChain(input: unknown, max: number): ChainMove | null {
  if (!isRecord(input)) return null;
  if (input.type === 'next' || input.type === 'undo' || input.type === 'clear') return { type: input.type };
  if (input.type === 'look') {
    const chain = cell(input.chain, 20);
    return chain === null ? null : { type: 'look', chain };
  }
  if (input.type === 'ink') {
    const stroke = readStroke(input.stroke);
    return stroke && typeof input.fresh === 'boolean' ? { type: 'ink', fresh: input.fresh, stroke } : null;
  }
  if ((input.type !== 'draft' && input.type !== 'ready') || typeof input.text !== 'string' || input.text.length > max * 4) return null;
  return { type: input.type, text: cleanText(input.text.replace(/\s+/g, ' '), max) };
}

function chainGame(kind: ChainState['kind'], parseOptions: (input: Record<string, unknown>) => Options | null): GameModule<ChainState, ChainMove, Options, ChainView> {
  return {
    parseOptions: (input) => (isRecord(input) ? parseOptions(input) : null),
    start(options, ctx) {
      const state = begin(kind, options, ctx, 1);
      return state && { state };
    },
    parseMove: (input) => parseChain(input, kind === 'doodles' ? DOODLE_TEXT : TALE_TEXT),
    // Die anderen erfahren von Zwischenständen nichts. Der leere Nachtrag erspart ihnen nur den ganzen Stand.
    relay: (move) => (move.type === 'ink' || move.type === 'undo' || move.type === 'clear' || move.type === 'draft' ? {} : null),
    repeatable: (move) => move.type === 'look',
    move(old, id, move, ctx) {
      if (move.type === 'next') {
        if (id !== old.leader || old.phase === 'make') return null;
        // Der Host darf auch nur zuschauen, Fremde und andere Zuschauer nie.
        if (old.phase === 'done') {
          const again = begin(kind, old, ctx, old.game + 1);
          return again && { state: again };
        }
        const state = { ...old };
        if (state.shown < state.chains[state.at]!.parts.length) state.shown++;
        else if (state.at + 1 < state.chains.length) {
          state.at++;
          state.shown = firstShown(state);
        } else state.phase = 'done';
        return { state };
      }
      const work = old.work[id];
      if (!work) return null;
      if (move.type === 'look') {
        return old.phase === 'done' && move.chain < old.chains.length ? { state: { ...old, looks: { ...old.looks, [id]: move.chain } } } : null;
      }
      if (old.phase !== 'make') return null;
      // Zeichnungen kommen in vielen Stücken. Darum wird nur kopiert, was sich ändert.
      const put = (next: Partial<Work>) => ({ state: { ...old, work: { ...old.work, [id]: { ...work, ...next } } } });
      if (move.type === 'draft') return draws(old) ? null : work.ready ? { state: old } : put({ text: move.text });
      if (work.ready) return null;
      if (move.type === 'ready') {
        if (draws(old) ? work.ink.length === 0 : !move.text) return null;
        const { state } = put({ text: draws(old) ? '' : move.text, ready: true });
        const next = copy(state);
        advance(next, ctx);
        return { state: next };
      }
      if (!draws(old)) return null;
      if (move.type === 'clear') return put({ ink: [], size: 0 });
      const last = work.ink.at(-1);
      if (move.type === 'undo') return last ? put({ ink: work.ink.slice(0, -1), size: work.size - last.p.length }) : null;
      const size = work.size + move.stroke.p.length;
      if (size > DOODLE_LIMIT + SKETCH_CHUNK) return null;
      if (move.fresh || !last) return put({ size, ink: [...work.ink, move.stroke] });
      return put({ size, ink: [...work.ink.slice(0, -1), { ...last, p: [...last.p, ...move.stroke.p] }] });
    },
    sync(old, ctx) {
      const stay = new Set(players(ctx).map((p) => p.id));
      const leader = leaderOf(ctx);
      if (leader === old.leader && here(old).every((id) => stay.has(id))) return { state: old };
      const state = copy(old);
      state.leader = leader;
      for (const id of Object.keys(state.work)) if (!stay.has(id)) delete state.work[id];
      advance(state, ctx);
      return { state };
    },
    key: (state) => `${state.game}:${state.step}:${state.phase}:${state.at}:${state.shown}`,
    wakeAt: (state) => (state.until === null ? null : state.until + CHAIN_GRACE_MS),
    wake(old, ctx) {
      if (old.until === null || ctx.now < old.until + CHAIN_GRACE_MS) return { state: old };
      const state = copy(old);
      commit(state, ctx);
      return { state };
    },
    view(state, viewer) {
      const work = state.work[viewer];
      const making = state.phase === 'make';
      const chain = making && work ? chainOf(state, viewer) : null;
      const last = chain?.parts.at(-1);
      const index = state.phase === 'done' ? (state.looks[viewer] ?? 0) : state.at;
      const shown = making ? undefined : state.chains[index];
      const parts = shown ? (state.phase === 'done' ? shown.parts : shown.parts.slice(0, state.shown)) : [];
      return {
        phase: state.phase,
        step: Math.min(state.step + 1, state.steps),
        steps: state.steps,
        until: state.until,
        leader: state.leader,
        language: state.language,
        task: chain ? (draws(state) ? 'draw' : 'text') : null,
        prompt: last ? { text: last.text, ink: last.ink } : null,
        idea: chain && kind === 'doodles' && state.step === 0 ? chain.idea : null,
        text: making ? (work?.text ?? '') : '',
        ink: making ? (work?.ink ?? []) : [],
        seats: here(state).map((id) => ({ id, ready: making && state.work[id]!.ready })),
        album: shown ? { owner: shown.owner, index, of: state.chains.length, parts, more: state.phase === 'show' && parts.length < shown.parts.length } : null,
        owners: state.phase === 'done' ? state.chains.map((c) => c.owner) : [],
      };
    },
  };
}

export const doodles = chainGame('doodles', (input) => {
  const seconds = DOODLE_SECONDS.find((n) => n === input.seconds);
  return seconds && isWordLanguage(input.language) ? { language: input.language, seconds, parts: 0 } : null;
});
export const tales = chainGame('tales', (input) => {
  const seconds = TALE_SECONDS.find((n) => n === input.seconds);
  const parts = TALE_PARTS.find((n) => n === input.parts);
  return seconds && parts && isWordLanguage(input.language) ? { language: input.language, seconds, parts } : null;
});
