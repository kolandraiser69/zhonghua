import {
  CHECKS, isMistFoe, isMistPlace, isMistRole, isMistTale, lifeOf, MIST_FOES, MIST_FOES_MAX, MIST_MAX, MIST_NAME, MIST_ROLES, MIST_SIZE, MIST_WAITING, MIST_ZONES, mistDistance, mistTile, mistZone,
  SKILL_USES, STATS, statsFit, type MistFoeId, type MistPlaceId, type MistRoleId, type MistSave, type MistSavedHero, type MistTaleId, type Stat, type StatValues,
} from '../mist.ts';
import { cleanText } from '../protocol.ts';
import type { MistCheck, MistMove, MistStrike, MistView } from '../views.ts';
import { MIST_TALES } from './misttales.ts';
import { copy, isRecord, type Ctx, type GameModule } from './module.ts';

const CELLS = MIST_SIZE * MIST_SIZE;
const BURN = 2;
const HEAL = 5;
const HELP = 3;
const HEAL_RANGE = 4;

interface Unit {
  id: string;
  kind: 'hero' | 'foe';
  at: number;
  life: number;
  max: number;
  /** Runden, in denen es noch brennt. */
  burn: number;
  /** Wer diese Figur gerade deckt. */
  ward: string | null;
}
export interface Hero extends Unit {
  kind: 'hero';
  role: MistRoleId;
  name: string;
  stats: StatValues;
  uses: number;
}
export interface Foe extends Unit {
  kind: 'foe';
  foe: MistFoeId;
}
export interface MistState {
  lead: string;
  phase: MistView['phase'];
  place: MistPlaceId;
  open: number[];
  /** Alle, die mitspielen, ohne die Leitung. Ohne Held in `units` wird er noch gebaut. */
  seats: string[];
  units: (Hero | Foe)[];
  order: string[];
  turn: string | null;
  steps: number;
  acted: boolean;
  round: number;
  /** Zählt jede Aktion im Kampf und jede Probe. */
  step: number;
  check: MistCheck | null;
  last: MistView['last'];
  over: MistView['over'];
  tale: { id: MistTaleId; at: number } | null;
  waiting: (MistSavedHero & { id: string })[];
}

const playersOf = (ctx: Ctx) => ctx.seats.filter((s) => s.role === 'player').map((s) => s.id);
const die = (ctx: Ctx) => ctx.random(6) + 1;
const roll = (ctx: Ctx): [number, number] => [die(ctx), die(ctx)];
/** Zwei Einsen scheitern immer, zwei Sechsen gelingen immer. */
const passes = ([a, b]: [number, number], plus: number, need: number) => a + b === 12 || (a + b > 2 && a + b + plus >= need);

const unitOf = (state: MistState, id: string | null) => state.units.find((u) => u.id === id);
const heroOf = (state: MistState, id: string) => state.units.find((u): u is Hero => u.kind === 'hero' && u.id === id);
const seen = (state: MistState, at: number) => state.open.includes(mistZone(state.place, at));
const floor = (state: MistState, at: number) => mistTile(state.place, at) === '.';
const up = (unit: Unit) => unit.life > 0;
const guardOf = (u: Hero | Foe) => (u.kind === 'hero' ? MIST_ROLES[u.role].guard : MIST_FOES[u.foe].guard) + (u.ward ? 2 : 0);
const valuesOf = (u: Hero | Foe) =>
  u.kind === 'hero' ? { ...MIST_ROLES[u.role], attack: u.stats[MIST_ROLES[u.role].stat] } : MIST_FOES[u.foe];

/** Freie Sicht: Mauern, Bäume und Felsen auf der geraden Linie versperren sie. */
function sight(state: MistState, from: number, to: number): boolean {
  const [x, y, u, w] = [from % MIST_SIZE, Math.floor(from / MIST_SIZE), to % MIST_SIZE, Math.floor(to / MIST_SIZE)];
  const n = mistDistance(from, to);
  for (let i = 1; i < n; i++) {
    const at = Math.round(y + ((w - y) * i) / n) * MIST_SIZE + Math.round(x + ((u - x) * i) / n);
    if (!seen(state, at) || '#TR'.includes(mistTile(state.place, at))) return false;
  }
  return true;
}

/** Felder, die eine Figur erreicht, mit den Schritten dorthin. Durch eigene Leute darf man durch. */
function reach(state: MistState, unit: Hero | Foe, steps: number): Map<number, number> {
  const taken = new Map(state.units.filter((u) => u.id !== unit.id).map((u) => [u.at, u]));
  const found = new Map([[unit.at, 0]]);
  const queue = [unit.at];
  for (const at of queue) {
    const cost = found.get(at)! + 1;
    if (cost > steps) break;
    const [x, y] = [at % MIST_SIZE, Math.floor(at / MIST_SIZE)];
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const [nx, ny] = [x + dx, y + dy];
        if (nx < 0 || ny < 0 || nx >= MIST_SIZE || ny >= MIST_SIZE) continue;
        const next = ny * MIST_SIZE + nx;
        const other = taken.get(next);
        if (found.has(next) || !floor(state, next) || !seen(state, next) || (other && other.kind !== unit.kind && up(other))) continue;
        // Nicht schräg um Mauerecken.
        if (dx && dy && (mistTile(state.place, y * MIST_SIZE + nx) === '#' || mistTile(state.place, ny * MIST_SIZE + x) === '#')) continue;
        found.set(next, cost);
        queue.push(next);
      }
  }
  for (const at of taken.keys()) found.delete(at);
  found.delete(unit.at);
  return found;
}

const inRange = (state: MistState, a: Unit, b: Unit, range: number) => mistDistance(a.at, b.at) <= range && sight(state, a.at, b.at);
/** Wen diese Figur angreifen kann. */
const targetsOf = (state: MistState, unit: Hero | Foe) =>
  state.units.filter((u) => u.kind !== unit.kind && up(u) && seen(state, u.at) && inRange(state, unit, u, valuesOf(unit).range)).map((u) => u.id);
/** Auf wen die Fähigkeit geht. Der Schildwall zielt auf die Person selbst. */
function skillTargets(state: MistState, hero: Hero): string[] {
  if (hero.uses === 0) return [];
  if (hero.role === 'shield') return [hero.id];
  if (hero.role === 'light') return state.units.filter((u) => u.kind === 'hero' && u.life < u.max && inRange(state, hero, u, HEAL_RANGE)).map((u) => u.id);
  return targetsOf(state, hero);
}
const helpTargets = (state: MistState, unit: Hero | Foe) =>
  unit.kind === 'foe' ? [] : state.units.filter((u) => u.kind === 'hero' && !up(u) && mistDistance(u.at, unit.at) === 1).map((u) => u.id);

/** Nächstes freies Feld im offenen Teil, möglichst weit unten. */
function freeSpot(state: MistState): number | null {
  for (let at = CELLS - 1; at >= 0; at--)
    if (mistZone(state.place, at) === 1 && floor(state, at) && !state.units.some((u) => u.at === at)) return at;
  for (let at = CELLS - 1; at >= 0; at--) if (seen(state, at) && floor(state, at) && !state.units.some((u) => u.at === at)) return at;
  return null;
}

/** Neuer Ort: Die Helden ziehen um, alles andere bleibt zurück. */
function travel(state: MistState, place: MistPlaceId): void {
  const heroes = state.units.filter((u) => u.kind === 'hero');
  Object.assign(state, { place, open: [1], units: [], over: null, last: null });
  for (const hero of heroes) state.units.push({ ...hero, at: freeSpot(state)! });
  state.step++;
}

const newFoe = (foe: MistFoeId, at: number, ctx: Ctx): Foe => ({
  // Zufällige Kennung, damit niemand an ihr verdeckte Gegner zählen kann.
  id: `f${ctx.random(1_000_000_000)}`, kind: 'foe', foe, at, life: MIST_FOES[foe].life, max: MIST_FOES[foe].life, burn: 0, ward: null,
});

/** Baut eine Szene auf. Wie viele Gegner warten, hängt von der Zahl der Helden ab. */
function stage(state: MistState, id: MistTaleId, at: number, ctx: Ctx): void {
  const scene = MIST_TALES[id][at]!;
  state.tale = { id, at };
  travel(state, scene.place);
  for (const [foe, x, y, from] of scene.foes) if (from <= state.seats.length) state.units.push(newFoe(foe, y * MIST_SIZE + x, ctx));
  // Gegen einen einzelnen Helden ist der Riese schon müde.
  if (state.seats.length === 1) for (const u of state.units) if (u.kind === 'foe' && u.foe === 'giant') u.life = Math.ceil(u.max / 4);
}

function finish(state: MistState, over: NonNullable<MistState['over']>): void {
  Object.assign(state, { phase: 'free', over, order: [], turn: null, steps: 0, acted: false });
  state.step++;
  for (const u of state.units) {
    Object.assign(u, { burn: 0, ward: null, life: Math.max(1, u.life) });
    if (u.kind === 'hero') u.uses = SKILL_USES;
  }
}

/** Ist der Kampf entschieden? */
function settled(state: MistState): boolean {
  if (state.phase !== 'fight') return true;
  if (!state.units.some((u) => u.kind === 'foe' && state.order.includes(u.id))) finish(state, 'won');
  else if (!state.units.some((u) => u.kind === 'hero' && up(u))) finish(state, 'lost');
  else return false;
  return true;
}

function hurt(state: MistState, unit: Hero | Foe, damage: number): void {
  unit.life = Math.max(0, unit.life - damage);
  if (unit.life > 0) return;
  unit.burn = 0;
  unit.ward = null;
  for (const u of state.units) if (u.ward === unit.id) u.ward = null;
  if (unit.kind === 'foe') {
    state.units = state.units.filter((u) => u !== unit);
  }
}

/** Gibt den Zug weiter. Gefallene Helden setzen aus, Glut brennt zu Beginn des Zugs. */
function advance(state: MistState): void {
  let at = state.order.indexOf(state.turn ?? '');
  for (let i = 0; i < 2 * state.order.length + 1; i++) {
    if (settled(state)) return;
    at++;
    if (at >= state.order.length) {
      at = 0;
      state.round++;
    }
    const unit = unitOf(state, state.order[at]!);
    if (!unit || !up(unit)) continue;
    for (const u of state.units) if (u.ward === unit.id) u.ward = null;
    if (unit.burn > 0) {
      unit.burn--;
      hurt(state, unit, BURN);
      if (!up(unit)) continue;
    }
    Object.assign(state, { turn: unit.id, steps: valuesOf(unit).speed, acted: false });
    return;
  }
}

function strike(state: MistState, from: Hero | Foe, to: Hero | Foe, damage: number, ctx: Ctx): MistStrike {
  const dice = roll(ctx);
  const plus = valuesOf(from).attack;
  const need = guardOf(to);
  const hit = passes(dice, plus, need);
  const dealt = hit ? damage * (dice[0] + dice[1] === 12 ? 2 : 1) : 0;
  const result: MistStrike = { id: to.id, name: to.kind === 'hero' ? to.name : null, foe: to.kind === 'foe' ? to.foe : null, at: to.at, dice, plus, need, damage: dealt, fell: false };
  hurt(state, to, dealt);
  result.fell = !up(to);
  return result;
}

/** Neue Gegner im offenen Teil reihen sich hinten ein. */
function enlist(state: MistState): void {
  if (state.phase !== 'fight') return;
  for (const u of state.units) if (!state.order.includes(u.id) && seen(state, u.at)) state.order.push(u.id);
}

const actorOf = (u: Hero | Foe) => ({ by: u.id, name: u.kind === 'hero' ? u.name : null, foe: u.kind === 'foe' ? u.foe : null });

function act(state: MistState, unit: Hero | Foe, move: Extract<MistMove, { type: 'attack' | 'skill' | 'help' }>, ctx: Ctx): boolean {
  if (state.acted) return false;
  const target = unitOf(state, move.id);
  if (!target) return false;
  const n = (state.last?.n ?? 0) + 1;
  if (move.type === 'help') {
    if (!helpTargets(state, unit).includes(move.id)) return false;
    target.life = HELP;
    state.last = { n, ...actorOf(unit), kind: 'help', strikes: [], healed: { id: target.id, amount: HELP } };
  } else if (move.type === 'attack') {
    if (!targetsOf(state, unit).includes(move.id)) return false;
    state.last = { n, ...actorOf(unit), kind: 'attack', strikes: [strike(state, unit, target, valuesOf(unit).damage, ctx)], healed: null };
  } else {
    if (unit.kind !== 'hero' || !skillTargets(state, unit).includes(move.id)) return false;
    const { damage } = MIST_ROLES[unit.role];
    unit.uses--;
    const strikes: MistStrike[] = [];
    let healed: { id: string; amount: number } | null = null;
    if (unit.role === 'shield') {
      for (const u of state.units) if (u.kind === 'hero' && up(u) && mistDistance(u.at, unit.at) <= 1) u.ward = unit.id;
    } else if (unit.role === 'light') {
      const amount = Math.min(HEAL, target.max - target.life);
      target.life += amount;
      healed = { id: target.id, amount };
    } else if (unit.role === 'tracker') {
      for (let i = 0; i < 2 && up(target); i++) strikes.push(strike(state, unit, target, damage, ctx));
    } else if (unit.role === 'sneak') strikes.push(strike(state, unit, target, damage * 2, ctx));
    else if (unit.role === 'weaver') {
      const near = state.units.filter((u) => u.kind === 'foe' && seen(state, u.at) && mistDistance(u.at, target.at) <= 1);
      for (const u of near) strikes.push(strike(state, unit, u, damage, ctx));
    } else {
      const hit = strike(state, unit, target, damage, ctx);
      if (hit.damage > 0 && up(target)) target.burn = 2;
      strikes.push(hit);
    }
    state.last = { n, ...actorOf(unit), kind: 'skill', strikes, healed };
  }
  state.acted = true;
  return true;
}

function sceneOf({ tale }: MistState): MistView['scene'] {
  if (!tale) return null;
  const { title, read, notes, checks } = MIST_TALES[tale.id][tale.at]!;
  return { tale: tale.id, at: tale.at, of: MIST_TALES[tale.id].length, title, read, notes, checks };
}

const isAt = (x: unknown): x is number => Number.isInteger(x) && (x as number) >= 0 && (x as number) < CELLS;

function parseStats(input: unknown): StatValues | null {
  if (!isRecord(input)) return null;
  const stats = Object.fromEntries(STATS.map((s) => [s, input[s]])) as StatValues;
  return statsFit(stats) ? stats : null;
}

const between = (x: unknown, low: number, high: number): x is number => Number.isInteger(x) && (x as number) >= low && (x as number) <= high;

/** Ein Spielstand kommt vom Gerät der Leitung, darum zählt nur, was nach den Regeln möglich ist. */
function parseSave(input: unknown): MistSave | null {
  if (!isRecord(input) || input.v !== 1 || !isMistPlace(input.place)) return null;
  const { place, open, tale, heroes, foes } = input;
  if (!Array.isArray(open) || open.length > MIST_ZONES || !open.includes(1) || !open.every((z) => between(z, 1, MIST_ZONES)) || new Set(open).size < open.length) return null;
  if (tale !== null && !(isRecord(tale) && isMistTale(tale.id) && between(tale.at, 0, MIST_TALES[tale.id].length - 1))) return null;
  if (!Array.isArray(heroes) || heroes.length < 1 || heroes.length > MIST_WAITING || !Array.isArray(foes) || foes.length > MIST_FOES_MAX) return null;
  const save: MistSave = { v: 1, place, open: [...open], tale: tale === null ? null : { id: tale.id as MistTaleId, at: tale.at as number }, heroes: [], foes: [] };
  for (const hero of heroes) {
    if (!isRecord(hero) || !isMistRole(hero.role) || !isAt(hero.at)) return null;
    const stats = parseStats(hero.stats);
    const name = typeof hero.name === 'string' && hero.name.length < 200 ? cleanText(hero.name, MIST_NAME) : '';
    if (!stats || !name || !between(hero.life, 1, lifeOf(hero.role, stats))) return null;
    save.heroes.push({ name, role: hero.role, stats, life: hero.life, at: hero.at });
  }
  for (const foe of foes) {
    if (!isRecord(foe) || !isMistFoe(foe.foe) || !isAt(foe.at) || mistTile(place, foe.at) !== '.' || !between(foe.life, 1, MIST_FOES[foe.foe].life)) return null;
    if (save.foes.some((f) => f.at === foe.at)) return null;
    save.foes.push({ foe: foe.foe, at: foe.at, life: foe.life });
  }
  return save;
}

export const mist: GameModule<MistState, MistMove, { lead: string; tale: MistTaleId | null }, MistView> = {
  parseOptions(input) {
    if (!isRecord(input) || typeof input.lead !== 'string') return null;
    const tale = input.tale ?? null;
    return tale === null || isMistTale(tale) ? { lead: input.lead, tale } : null;
  },

  start({ lead, tale }, ctx) {
    const players = playersOf(ctx);
    if (players.length < 2 || players.length > MIST_MAX || !players.includes(lead)) return null;
    const state: MistState = {
        lead, phase: 'free', place: 'wood', open: [1], seats: players.filter((id) => id !== lead), units: [], order: [], turn: null, steps: 0, acted: false, round: 0, step: 0,
        check: null, last: null, over: null, tale: null, waiting: [],
    };
    if (tale) stage(state, tale, 0, ctx);
    return { state };
  },

  parseMove(input) {
    if (!isRecord(input)) return null;
    const { type, id, at } = input;
    const named = typeof id === 'string' && id.length < 60 ? id : null;
    switch (type) {
      case 'hero': {
        const stats = parseStats(input.stats);
        const name = typeof input.name === 'string' && input.name.length < 200 ? cleanText(input.name, MIST_NAME) : '';
        return stats && name && isMistRole(input.role) ? { type, name, role: input.role, stats } : null;
      }
      case 'walk':
        return isAt(at) ? { type, at } : null;
      case 'put':
        return isAt(at) && named ? { type, id: named, at } : null;
      case 'load': {
        const save = parseSave(input.save);
        return save && { type, save };
      }
      case 'take':
      case 'attack':
      case 'skill':
      case 'help':
      case 'remove':
        return named ? { type, id: named } : null;
      case 'life':
        return named && (input.by === 1 || input.by === -1) ? { type, id: named, by: input.by } : null;
      case 'foe':
        return isMistFoe(input.foe) && isAt(at) ? { type, foe: input.foe, at } : null;
      case 'open':
        return Number.isInteger(input.zone) && (input.zone as number) > 1 && (input.zone as number) <= MIST_ZONES ? { type, zone: input.zone as number } : null;
      case 'place':
        return isMistPlace(input.place) ? { type, place: input.place } : null;
      case 'tale':
        return input.tale === null || isMistTale(input.tale) ? { type, tale: input.tale } : null;
      case 'scene':
        return Number.isInteger(input.scene) && (input.scene as number) >= 0 && (input.scene as number) < 20 ? { type, scene: input.scene as number } : null;
      case 'check': {
        const { stat, need, who } = input;
        if (!STATS.includes(stat as Stat) || !CHECKS.includes(need as 6) || !(who === null || typeof who === 'string')) return null;
        return { type, stat: stat as Stat, need: need as number, who };
      }
      case 'roll':
      case 'close':
      case 'fight':
      case 'stop':
      case 'rest':
      case 'end':
        return { type };
      default:
        return null;
    }
  },

  move(old, id, move, ctx) {
    const state = copy(old);
    const leads = id === state.lead;
    const fight = state.phase === 'fight';
    const free = (at: number) => floor(state, at) && !state.units.some((u) => u.at === at);
    const ok = () => ({ state });
    const mine = heroOf(state, id);

    switch (move.type) {
      case 'hero': {
        if (!state.seats.includes(id) || mine) return null;
        const at = freeSpot(state);
        if (at === null) return null;
        const max = lifeOf(move.role, move.stats);
        state.units.push({ id, kind: 'hero', at, life: max, max, burn: 0, ward: null, role: move.role, name: move.name, stats: move.stats, uses: SKILL_USES });
        enlist(state);
        return ok();
      }
      case 'take': {
        const saved = state.waiting.find((h) => h.id === move.id);
        if (!saved || !state.seats.includes(id) || mine) return null;
        const at = free(saved.at) && seen(state, saved.at) ? saved.at : freeSpot(state);
        if (at === null) return null;
        const { name, role, stats, life } = saved;
        state.waiting = state.waiting.filter((h) => h !== saved);
        state.units.push({ id, kind: 'hero', at, life, max: lifeOf(role, stats), burn: 0, ward: null, role, name, stats, uses: SKILL_USES });
        enlist(state);
        return ok();
      }
      case 'roll': {
        const entry = state.check?.rolls.find((r) => r.id === id);
        if (!entry || entry.dice || !mine) return null;
        entry.dice = roll(ctx);
        entry.plus = mine.stats[state.check!.stat];
        entry.good = passes(entry.dice, entry.plus, state.check!.need);
        return ok();
      }
      case 'walk': {
        if (state.check) return null;
        if (!fight) {
          if (!mine || !reach(state, mine, CELLS).has(move.at)) return null;
          mine.at = move.at;
          return ok();
        }
        const unit = unitOf(state, state.turn);
        if (!unit || (unit.kind === 'hero' ? unit.id !== id : !leads)) return null;
        const cost = reach(state, unit, state.steps).get(move.at);
        if (cost === undefined) return null;
        unit.at = move.at;
        state.steps -= cost;
        state.step++;
        return ok();
      }
      case 'attack':
      case 'skill':
      case 'help': {
        const unit = unitOf(state, state.turn);
        if (!fight || state.check || !unit || (unit.kind === 'hero' ? unit.id !== id : !leads) || !act(state, unit, move, ctx)) return null;
        state.step++;
        settled(state);
        return ok();
      }
      case 'end': {
        const unit = unitOf(state, state.turn);
        // Die Leitung darf auch für jemanden weitergeben, der gerade weg ist.
        if (!fight || !unit || (unit.id !== id && !leads)) return null;
        state.step++;
        advance(state);
        return ok();
      }
    }

    if (!leads) return null;
    switch (move.type) {
      case 'check': {
        const ids = state.units.filter((u) => u.kind === 'hero' && (move.who === null || u.id === move.who)).map((u) => u.id);
        if (state.check || ids.length === 0) return null;
        state.step++;
        state.check = { stat: move.stat, need: move.need, rolls: ids.map((i) => ({ id: i, dice: null, plus: 0, good: false })) };
        return ok();
      }
      case 'close':
        if (!state.check) return null;
        state.check = null;
        state.step++;
        return ok();
      case 'open':
        if (state.open.includes(move.zone)) return null;
        state.open.push(move.zone);
        enlist(state);
        return ok();
      case 'place':
        if (fight || state.check) return null;
        travel(state, move.place);
        return ok();
      case 'tale':
        if (fight || state.check) return null;
        if (move.tale) stage(state, move.tale, 0, ctx);
        else state.tale = null;
        return ok();
      case 'scene':
        if (fight || state.check || !state.tale || !MIST_TALES[state.tale.id][move.scene]) return null;
        stage(state, state.tale.id, move.scene, ctx);
        return ok();
      case 'load': {
        if (fight || state.check) return null;
        const { place, open, tale, heroes, foes } = move.save;
        Object.assign(state, { place, open, tale, over: null, last: null, units: foes.map((f) => ({ ...newFoe(f.foe, f.at, ctx), life: f.life })) });
        state.waiting = heroes.map((h, i) => ({ ...h, id: `h${state.step}-${i}` }));
        state.step++;
        return ok();
      }
      case 'foe':
        if (!free(move.at) || state.units.filter((u) => u.kind === 'foe').length >= MIST_FOES_MAX) return null;
        state.units.push(newFoe(move.foe, move.at, ctx));
        enlist(state);
        return ok();
      case 'put': {
        const unit = unitOf(state, move.id);
        if (!unit || fight || !free(move.at) || (unit.kind === 'hero' && !seen(state, move.at))) return null;
        unit.at = move.at;
        return ok();
      }
      case 'remove': {
        const unit = unitOf(state, move.id);
        if (unit?.kind !== 'foe') return null;
        const turn = state.turn === unit.id;
        state.units = state.units.filter((u) => u !== unit);
        if (fight && !settled(state) && turn) {
          state.step++;
          advance(state);
        }
        return ok();
      }
      case 'life': {
        const unit = unitOf(state, move.id);
        // Auf null bringt nur ein Angriff.
        if (!unit || unit.life + move.by < 1 || unit.life + move.by > unit.max) return null;
        unit.life += move.by;
        return ok();
      }
      case 'rest':
        if (fight) return null;
        for (const u of state.units) if (u.kind === 'hero') u.life = u.max;
        return ok();
      case 'fight': {
        const ready = state.units.filter((u) => seen(state, u.at));
        if (fight || state.check || !ready.some((u) => u.kind === 'hero') || !ready.some((u) => u.kind === 'foe')) return null;
        const speed = new Map(ready.map((u) => [u.id, die(ctx) + die(ctx) + (u.kind === 'hero' ? u.stats.nimble + 0.5 : MIST_FOES[u.foe].attack)]));
        state.order = ready.map((u) => u.id).sort((a, b) => speed.get(b)! - speed.get(a)!);
        Object.assign(state, { phase: 'fight', round: 0, turn: null, over: null, last: null });
        state.step++;
        advance(state);
        if (state.round === 0) state.round = 1;
        return ok();
      }
      case 'stop':
        if (!fight) return null;
        finish(state, 'stopped');
        return ok();
    }
    return null;
  },

  sync(old, ctx) {
    const state = copy(old);
    const players = playersOf(ctx);
    if (!players.includes(state.lead) && players.length > 0) {
      // Geht die Leitung, übernimmt der Host. Sein Held verlässt die Gruppe.
      state.lead = ctx.seats.find((s) => s.host && s.role === 'player')?.id ?? players[0]!;
    }
    const seats = [...state.seats.filter((id) => players.includes(id)), ...players.filter((id) => !state.seats.includes(id))].filter((id) => id !== state.lead).slice(0, MIST_MAX - 1);
    if (seats.length === state.seats.length && seats.every((id, i) => id === state.seats[i]) && state.lead === old.lead) return { state };
    state.seats = seats;
    const lostTurn = !!heroOf(state, state.turn ?? '') && !seats.includes(state.turn!);
    for (const u of state.units) if (u.ward && !seats.includes(u.ward)) u.ward = null;
    // Wer geht, lässt seinen Helden da. Sonst fehlte er im Spielstand des Abends.
    for (const u of state.units)
      if (u.kind === 'hero' && !seats.includes(u.id))
        state.waiting.push({ id: `h${state.step}-${u.id}`, name: u.name, role: u.role, stats: u.stats, life: Math.max(1, u.life), at: u.at });
    state.waiting = state.waiting.slice(-MIST_WAITING);
    state.units = state.units.filter((u) => u.kind === 'foe' || seats.includes(u.id));
    if (state.check) state.check.rolls = state.check.rolls.filter((r) => seats.includes(r.id));
    if (state.phase === 'fight' && !settled(state) && lostTurn) {
      state.step++;
      advance(state);
    }
    return { state };
  },

  // Beim Erkunden handeln alle gleichzeitig, darum zählt dort nur, was wirklich etwas ablöst.
  key: (state) => `${state.phase}:${state.step}:${state.place}`,
  wakeAt: () => null,
  wake: (state) => ({ state }),

  view(state, viewer) {
    const leads = viewer === state.lead;
    const shown = (at: number) => leads || seen(state, at);
    const unit = unitOf(state, state.turn);
    const who = unit ? (unit.kind === 'hero' ? unit.id : state.lead) : null;
    const acts = who === viewer && !state.check;
    const mine = heroOf(state, viewer);
    const walks = acts ? unit! : state.phase === 'free' && !state.check ? mine : undefined;
    return {
      phase: state.phase,
      lead: state.lead,
      place: state.place,
      open: state.open,
      tiles: Array.from({ length: CELLS }, (_, at) => (shown(at) ? mistTile(state.place, at) : null)),
      seats: state.seats.map((id) => ({ id, ready: !!heroOf(state, id) })),
      units: state.units
        .filter((u) => u.kind === 'hero' || shown(u.at))
        .map((u) => ({
          id: u.id,
          at: u.at,
          life: u.life,
          max: u.max,
          guard: guardOf(u),
          burns: u.burn > 0,
          warded: u.ward !== null,
          ...(u.kind === 'hero' ? { foe: null, hero: { name: u.name, role: u.role, stats: u.stats, uses: u.uses } } : { foe: u.foe, hero: null }),
        })),
      turn: state.turn,
      who,
      round: state.round,
      steps: state.steps,
      acted: state.acted,
      reach: walks ? [...reach(state, walks, state.phase === 'fight' ? state.steps : CELLS).keys()] : [],
      targets: acts && !state.acted ? targetsOf(state, unit!) : [],
      skill: acts && !state.acted && unit!.kind === 'hero' ? skillTargets(state, unit!) : [],
      help: acts && !state.acted ? helpTargets(state, unit!) : [],
      check: state.check,
      last: state.last,
      over: state.over,
      scene: leads ? sceneOf(state) : null,
      waiting: state.waiting.map((h) => ({ ...h, max: lifeOf(h.role, h.stats) })),
    };
  },
};
