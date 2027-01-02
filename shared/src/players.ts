import { CHASE_MAX, CHASE_MIN } from './chase.ts';
import { HALMA_MAX, LUDO_MAX } from './boards.ts';
import { DRAKES_MAX, DRAKES_MIN } from './drakes.ts';
import { JADE_MAX, JADE_MIN } from './jade.ts';
import { LIFE_MAX } from './life.ts';
import { MIST_MAX } from './mist.ts';
import { PABLO_MAX, PABLO_MIN } from './pablo.ts';
import { MAX_PLAYERS, type GameId } from './protocol.ts';
import { STREETS_MAX } from './streets.ts';
import { THREAD_MAX, THREAD_MIN } from './thread.ts';
import { WIRES_MAX, WIRES_MIN } from './wires.ts';
import { WOLVES_MIN } from './words.ts';

const ALL = MAX_PLAYERS;
/** Mit wie vielen Personen ein Spiel in der Lobby geht. Bei Songbattle zählt auch, wer zuschaut: Jemand muss abstimmen können. */
export const PLAYERS_OF: Record<GameId, readonly [from: number, to: number]> = {
  blackjack: [1, ALL], poker: [2, ALL], baccarat: [1, ALL], race: [1, ALL], roulette: [1, ALL], gems: [1, ALL], rings: [1, ALL], chicken: [1, ALL], pegs: [1, ALL], mahjong: [2, 4],
  lastcard: [2, ALL], watten: [2, 4], skat: [3, 4], canasta: [2, 4], drakes: [DRAKES_MIN, DRAKES_MAX], pablo: [PABLO_MIN, PABLO_MAX], fever: [1, ALL], thread: [THREAD_MIN, THREAD_MAX],
  fives: [1, ALL], ludo: [2, LUDO_MAX], halma: [2, HALMA_MAX], pairs: [2, ALL], code: [1, ALL], lock: [1, ALL], sudoku: [1, ALL], songs: [3, ALL],
  jade: [JADE_MIN, JADE_MAX], wires: [WIRES_MIN, WIRES_MAX], chase: [CHASE_MIN, CHASE_MAX], clues: [4, ALL], impostor: [3, ALL], songspy: [3, ALL], wolves: [WOLVES_MIN, ALL],
  blanks: [3, ALL], sketch: [2, ALL], doodles: [3, ALL], tales: [2, ALL], city: [2, ALL], whoami: [2, ALL], bluff: [3, ALL], flags: [1, ALL], runes: [1, ALL], memes: [3, ALL],
  fortune: [1, ALL], beans: [2, ALL], streets: [2, STREETS_MAX], isles: [2, 6], life: [2, LIFE_MAX], mist: [2, MIST_MAX], world: [3, 6],
  chess: [2, 2], xiangqi: [2, 2], lantern: [2, 2], mill: [2, 2], checkers: [2, 2], connect: [2, 2], tictactoe: [2, 2], ships: [2, 2], backgammon: [2, 2], go: [2, 2], shogi: [2, 2],
};

/** Können genau so viele Personen zusammen mitspielen? Mahjong geht zu zweit oder zu viert, aber nicht zu dritt. */
export const suits = (game: GameId, people: number): boolean => people >= PLAYERS_OF[game][0] && people <= PLAYERS_OF[game][1] && !(game === 'mahjong' && people === 3);
