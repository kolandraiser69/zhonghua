import { around, FLEET, misplaced, SEA, shipCells, type Ship } from '../fleet.ts';
import type { ShipsMove, ShipsView } from '../views.ts';
import { bothHere, copy, isRecord, leaveCheck, parsePair, type Ctx, type GameModule } from './module.ts';

interface Options {
  first: string;
  second: string;
}
export interface ShipsState extends Options {
  game: number;
  step: number;
  phase: 'place' | 'shoot' | 'done';
  fleets: [Ship[], Ship[]];
  ready: [boolean, boolean];
  /** Schüsse auf das Feld dieser Person. */
  shots: [number[], number[]];
  turn: 0 | 1;
  last: ShipsView['last'];
  result: ShipsView['result'];
}

const cellsOf = (ship: Ship): number[] => shipCells(ship) ?? [];
const sunkOf = (fleet: Ship[], shots: number[]): Ship[] => fleet.filter((s) => cellsOf(s).every((c) => shots.includes(c)));

export function randomFleet(random: Ctx['random']): Ship[] {
  // Große Schiffe zuerst. Passt eins nicht mehr hin, beginnt die Suche neu.
  for (;;) {
    const ships: Ship[] = [];
    for (const size of FLEET) {
      const spots: Ship[] = [];
      for (let at = 0; at < SEA * SEA; at++) {
        for (const down of [false, true]) {
          const ship = { at, size, down };
          if (shipCells(ship) && misplaced([...ships, ship]).length === 0) spots.push(ship);
        }
      }
      if (spots.length === 0) break;
      ships.push(spots[random(spots.length)]!);
    }
    if (ships.length === FLEET.length) return ships;
  }
}

const begin = ({ first, second }: Options, game: number, ctx: Ctx): ShipsState => ({
  first,
  second,
  game,
  step: 0,
  phase: 'place',
  fleets: [randomFleet(ctx.random), randomFleet(ctx.random)],
  ready: [false, false],
  shots: [[], []],
  turn: 0,
  last: null,
  result: null,
});

function parseShip(input: unknown): Ship | null {
  if (!isRecord(input)) return null;
  const { at, size, down } = input;
  return Number.isInteger(at) && Number.isInteger(size) && typeof down === 'boolean'
    ? { at: at as number, size: size as number, down }
    : null;
}

export const ships: GameModule<ShipsState, ShipsMove, Options, ShipsView> = {
  parseOptions(input) {
    const pair = parsePair(input, 'first', 'second');
    return pair && { first: pair[0], second: pair[1] };
  },
  start: (options, ctx) => (bothHere(options.first, options.second, ctx) ? { state: begin(options, 1, ctx) } : null),

  parseMove(input) {
    if (!isRecord(input)) return null;
    if (input.type === 'shoot') return Number.isInteger(input.at) ? { type: 'shoot', at: input.at as number } : null;
    if (input.type === 'ready') {
      if (!Array.isArray(input.ships) || input.ships.length !== FLEET.length) return null;
      const fleet = input.ships.map(parseShip);
      return fleet.every((s, i): s is Ship => s?.size === FLEET[i]) ? { type: 'ready', ships: fleet } : null;
    }
    const type = (['shuffle', 'resign', 'rematch'] as const).find((t) => t === input.type);
    return type ? { type } : null;
  },

  move(old, id, move, ctx) {
    const me = id === old.first ? 0 : id === old.second ? 1 : null;
    if (me === null) return null;
    if (move.type === 'rematch') {
      if (!old.result || !bothHere(old.first, old.second, ctx)) return null;
      return { state: begin({ first: old.second, second: old.first }, old.game + 1, ctx) };
    }
    if (old.result) return null;
    const state = copy(old);
    const foe = me === 0 ? 1 : 0;
    const foeId = me === 0 ? state.second : state.first;
    if (move.type === 'resign') {
      state.step++;
      state.phase = 'done';
      state.result = { winner: foeId, reason: 'resign' };
      return { state };
    }
    // Beide stellen gleichzeitig auf. Das ändert `step` nicht, sonst käme man sich in die Quere.
    if (move.type === 'shuffle' || move.type === 'ready') {
      if (state.phase !== 'place' || state.ready[me]) return null;
      if (move.type === 'shuffle') state.fleets[me] = randomFleet(ctx.random);
      else if (move.type === 'ready') {
        if (misplaced(move.ships).length > 0) return null;
        state.fleets[me] = move.ships;
        state.ready[me] = true;
        if (state.ready[foe]) {
          state.phase = 'shoot';
          state.step++;
        }
      }
      return { state };
    }
    const shots = state.shots[foe];
    if (move.type !== 'shoot' || state.phase !== 'shoot' || state.turn !== me) return null;
    if (move.at < 0 || move.at >= SEA * SEA || shots.includes(move.at)) return null;
    state.step++;
    shots.push(move.at);
    const ship = state.fleets[foe].find((s) => cellsOf(s).includes(move.at));
    const sunk = ship !== undefined && cellsOf(ship).every((c) => shots.includes(c));
    state.last = { by: id, at: move.at, hit: ship !== undefined, sunk: sunk ? ship.size : null };
    if (!ship) state.turn = foe;
    // Schiffe berühren sich nie. Um ein versenktes herum ist also Wasser.
    if (sunk) for (const c of cellsOf(ship).flatMap(around)) if (!shots.includes(c)) shots.push(c);
    if (sunkOf(state.fleets[foe], shots).length === FLEET.length) {
      state.phase = 'done';
      state.result = { winner: id, reason: 'sunk' };
    }
    return { state };
  },

  sync(state, ctx) {
    const next = leaveCheck(state, [state.first, state.second], ctx);
    return { state: next === state ? state : { ...next, phase: 'done' } };
  },
  key: (state) => `${state.game}:${state.step}:${state.phase}`,
  wakeAt: () => null,
  wake: (state) => ({ state }),

  view(state, viewer) {
    const sea = (i: 0 | 1): ShipsView['seas'][number] => {
      const id = i === 0 ? state.first : state.second;
      const fleet = state.fleets[i];
      const shots = state.shots[i];
      return {
        id,
        ready: state.ready[i],
        shots,
        hits: shots.filter((c) => fleet.some((s) => cellsOf(s).includes(c))),
        sunk: sunkOf(fleet, shots),
        // Heile Schiffe sieht vor dem Ende nur, wem sie gehören.
        ships: viewer === id || state.phase === 'done' ? fleet : null,
      };
    };
    return {
      phase: state.phase,
      seas: [sea(0), sea(1)],
      turn: state.phase === 'shoot' ? (state.turn === 0 ? state.first : state.second) : null,
      last: state.last,
      result: state.result,
    };
  },
};
