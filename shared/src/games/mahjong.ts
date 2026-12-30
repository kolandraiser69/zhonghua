import type { MahjongMove, MahjongResult, MahjongView, Meld, Tile } from '../views.ts';
import { shuffle } from './cards.ts';
import { BONUS, KINDS, MIN_FAAN, baseChips, indexOf, isBonus, scoreHand, sortTiles } from './faan.ts';
import { copy, isRecord, type Ctx, type GameModule, type Step } from './module.ts';

interface Seat {
  id: string;
  hand: Tile[];
  melds: Meld[];
  bonus: Tile[];
}
type Claim = { type: 'win' | 'pong' | 'kong' | 'pass' } | { type: 'chow'; tiles: [Tile, Tile] };

export interface MahjongState {
  phase: 'turn' | 'claim' | 'done';
  hand: number;
  /** Zählt Schritte, aber nicht einzelne Antworten auf eine Ansage. */
  step: number;
  roundWind: number;
  dealer: number;
  wall: Tile[];
  seats: Seat[];
  turn: number;
  drawn: Tile | null;
  /** Der gezogene Ziegel ist der Ersatz nach einem Kong. */
  replacement: boolean;
  discards: number;
  pool: Tile[];
  offer: { tile: Tile; from: number; robbing: boolean } | null;
  /** Antworten auf die laufende Ansage, nach Platz. Nur wer etwas darf, wird gefragt. */
  answers: Record<number, Claim | null>;
  result: MahjongResult | null;
}
interface Options {
  players: string[];
}

const SEATS = 4;
const nextOf = (seat: number, by = 1): number => (seat + by) % SEATS;
const windOf = (state: MahjongState, seat: number): number => (seat - state.dealer + SEATS) % SEATS;
const countOf = (hand: Tile[], tile: Tile): number => hand.filter((t) => t === tile).length;

function removeTiles(hand: Tile[], tiles: Tile[]): void {
  for (const tile of tiles) hand.splice(hand.indexOf(tile), 1);
}

/** Zieht einen Ziegel. Blumen werden abgelegt und ersetzt. `false`: Mauer leer. */
function draw(state: MahjongState, seat: number): boolean {
  const { hand, bonus } = state.seats[seat]!;
  for (let tile = state.wall.pop(); tile; tile = state.wall.pop()) {
    if (isBonus(tile)) {
      bonus.push(tile);
      continue;
    }
    hand.push(tile);
    state.drawn = tile;
    return true;
  }
  return false;
}

function deal(state: MahjongState, ctx: Ctx): void {
  state.hand++;
  state.step = 0;
  state.wall = shuffle([...KINDS.flatMap((k) => [k, k, k, k]), ...BONUS], ctx.random);
  state.seats = state.seats.map(({ id }) => ({ id, hand: [], melds: [], bonus: [] }));
  for (let i = 0; i < SEATS; i++) {
    const seat = nextOf(state.dealer, i);
    for (let n = 0; n < 13; n++) draw(state, seat);
  }
  Object.assign(state, { pool: [], offer: null, answers: {}, result: null, discards: 0, replacement: false });
  state.phase = 'turn';
  state.turn = state.dealer;
  draw(state, state.dealer);
}

function beginTurn(state: MahjongState, seat: number, replacement = false): Step<MahjongState> {
  state.phase = 'turn';
  state.turn = seat;
  state.offer = null;
  state.answers = {};
  state.drawn = null;
  state.replacement = replacement;
  if (!draw(state, seat)) return finish(state, { reason: 'draw' });
  return { state };
}

function finish(state: MahjongState, result: Partial<MahjongResult> & Pick<MahjongResult, 'reason'>): Step<MahjongState> {
  state.phase = 'done';
  state.answers = {};
  if (result.reason !== 'win' && state.offer && !state.offer.robbing) state.pool.push(state.offer.tile);
  state.offer = null;
  state.result = { winner: null, from: null, tile: null, items: [], faan: 0, changes: {}, ...result };
  return { state };
}

/** Wertung, falls dieser Platz jetzt mit dem angebotenen oder gezogenen Ziegel fertig wäre. */
function winFor(state: MahjongState, seat: number) {
  const { hand, melds, bonus } = state.seats[seat]!;
  const winning = state.offer?.tile ?? state.drawn;
  if (!winning) return null;
  const selfDrawn = !state.offer;
  return scoreHand({
    tiles: selfDrawn ? hand : [...hand, winning],
    melds,
    bonus,
    winning,
    selfDrawn,
    seatWind: windOf(state, seat),
    roundWind: state.roundWind,
    robbedKong: state.offer?.robbing ?? false,
    lastTile: state.wall.length === 0,
    kongReplacement: selfDrawn && state.replacement,
    heavenly: selfDrawn && state.discards === 0 && melds.length === 0,
    earthly: !selfDrawn && !state.offer?.robbing && state.discards === 1 && state.offer?.from === state.dealer
      && state.seats.every((s) => s.melds.length === 0),
  });
}

const mayWin = (state: MahjongState, seat: number): boolean => (winFor(state, seat)?.faan ?? 0) >= MIN_FAAN;

/** Kongs aus der eigenen Hand: vier gleiche oder der vierte zu einem Pong. */
function ownKongs(state: MahjongState): Tile[] {
  if (!state.drawn || state.wall.length === 0) return [];
  const { hand, melds } = state.seats[state.turn]!;
  return KINDS.filter(
    (tile) =>
      countOf(hand, tile) === 4 ||
      (hand.includes(tile) && melds.some((m) => m.type === 'pong' && m.tiles[0] === tile)),
  );
}

interface Claims {
  win: boolean;
  kong: boolean;
  pong: boolean;
  chows: [Tile, Tile][];
}

/** Was dieser Platz mit dem angebotenen Ziegel tun darf. */
function claimsOf(state: MahjongState, seat: number): Claims {
  const none: Claims = { win: false, kong: false, pong: false, chows: [] };
  const { offer } = state;
  if (!offer || offer.from === seat) return none;
  const win = mayWin(state, seat);
  // Der letzte Abwurf darf nur noch zum Gewinnen genommen werden.
  if (offer.robbing || state.wall.length === 0) return { ...none, win };
  const { hand } = state.seats[seat]!;
  const same = countOf(hand, offer.tile);
  const chows: [Tile, Tile][] = [];
  if (seat === nextOf(offer.from) && 'mps'.includes(offer.tile[0]!)) {
    const [suit, n] = [offer.tile[0]!, Number(offer.tile[1])];
    for (const [a, b] of [[n - 2, n - 1], [n - 1, n + 1], [n + 1, n + 2]] as const) {
      const pair: [Tile, Tile] = [`${suit}${a}`, `${suit}${b}`];
      if (a >= 1 && b <= 9 && pair.every((t) => hand.includes(t))) chows.push(pair);
    }
  }
  return { win, kong: same === 3, pong: same >= 2, chows };
}

const hasAny = (c: Claims): boolean => c.win || c.pong || c.chows.length > 0;

/** Bietet einen Ziegel an. Will oder darf niemand, geht es sofort weiter. */
function offerTile(state: MahjongState, tile: Tile, robbing: boolean): Step<MahjongState> {
  state.offer = { tile, from: state.turn, robbing };
  state.drawn = null;
  state.phase = 'claim';
  state.answers = {};
  for (let seat = 0; seat < SEATS; seat++) if (hasAny(claimsOf(state, seat))) state.answers[seat] = null;
  return resolve(state);
}

const RANK = { win: 3, kong: 2, pong: 2, chow: 1, pass: 0 };

/** Gewinnen vor Kong und Pong vor Chow. Bei Gleichstand zählt, wer zuerst an der Reihe wäre. */
function resolve(state: MahjongState): Step<MahjongState> {
  const offer = state.offer!;
  const asked = Object.keys(state.answers)
    .map((key) => {
      const seat = Number(key);
      const claims = claimsOf(state, seat);
      const answer = state.answers[seat]!;
      const best = claims.win ? 3 : claims.pong ? 2 : 1;
      return { seat, answer, distance: (seat - offer.from + SEATS) % SEATS, rank: answer ? RANK[answer.type] : best };
    })
    .sort((a, b) => b.rank - a.rank || a.distance - b.distance);
  const top = asked[0];
  // Solange jemand noch Stärkeres ansagen könnte, wird gewartet.
  if (top && top.rank > 0 && !top.answer) return { state };

  state.step++;
  if (!top || top.rank === 0) return unclaimed(state);
  const { seat } = top;
  const claim = top.answer!;
  if (claim.type === 'win') return win(state, seat);

  const player = state.seats[seat]!;
  const used = claim.type === 'chow' ? claim.tiles : Array<Tile>(claim.type === 'kong' ? 3 : 2).fill(offer.tile);
  removeTiles(player.hand, used);
  player.melds.push({ type: claim.type as 'chow' | 'pong' | 'kong', tiles: sortTiles([...used, offer.tile]) });
  if (claim.type === 'kong') return beginTurn(state, seat, true);
  Object.assign(state, { phase: 'turn', turn: seat, offer: null, answers: {}, drawn: null, replacement: false });
  return { state };
}

function unclaimed(state: MahjongState): Step<MahjongState> {
  const { tile, from, robbing } = state.offer!;
  if (!robbing) {
    state.pool.push(tile);
    return beginTurn(state, nextOf(from));
  }
  const meld = state.seats[from]!.melds.find((m) => m.type === 'pong' && m.tiles[0] === tile)!;
  meld.type = 'kong';
  meld.tiles.push(tile);
  return beginTurn(state, from, true);
}

function win(state: MahjongState, seat: number): Step<MahjongState> {
  const { items, faan } = winFor(state, seat)!;
  const winner = state.seats[seat]!;
  const from = state.offer ? state.seats[state.offer.from]!.id : null;
  const tile = state.offer?.tile ?? state.drawn!;
  if (state.offer) winner.hand.push(tile);
  // Der Gewinnziegel bleibt markiert.
  state.drawn = tile;
  const base = baseChips(faan);
  const changes: Record<string, number> = { [winner.id]: 0 };
  for (const { id } of state.seats) {
    if (id === winner.id) continue;
    changes[id] = -(from === null || from === id ? 2 * base : base);
  }
  return finish(state, { reason: 'win', winner: winner.id, from, tile, items, faan, changes });
}

/** Niemand zahlt mehr, als er hat. Der Gewinner bekommt, was tatsächlich gezahlt wird. */
function pay(step: Step<MahjongState>, ctx: Ctx): Step<MahjongState> {
  const result = step.state.result;
  if (result?.reason !== 'win' || !result.winner) return step;
  let pot = 0;
  for (const [id, change] of Object.entries(result.changes)) {
    if (id === result.winner) continue;
    const chips = ctx.seats.find((s) => s.id === id)?.chips ?? 0;
    const paid = Math.min(-change, Math.max(0, chips));
    result.changes[id] = 0 - paid;
    pot += paid;
  }
  result.changes[result.winner] = pot;
  return { state: step.state, payouts: { ...result.changes } };
}

function play(state: MahjongState, seat: number, move: MahjongMove): Step<MahjongState> | null {
  const player = state.seats[seat]!;
  if (state.phase === 'claim') {
    if (state.answers[seat] !== null) return null;
    const claims = claimsOf(state, seat);
    let answer: Claim;
    if (move.type === 'pass') answer = { type: 'pass' };
    else if (move.type === 'win' && claims.win) answer = { type: 'win' };
    else if (move.type === 'pong' && claims.pong) answer = { type: 'pong' };
    else if (move.type === 'kong' && claims.kong && move.tile === state.offer!.tile) answer = { type: 'kong' };
    else if (move.type === 'chow') {
      const pair = claims.chows.find(([a, b]) => a === move.tiles[0] && b === move.tiles[1]);
      if (!pair) return null;
      answer = { type: 'chow', tiles: pair };
    } else return null;
    state.answers[seat] = answer;
    return resolve(state);
  }
  if (state.phase !== 'turn' || seat !== state.turn) return null;

  if (move.type === 'win') {
    if (!mayWin(state, seat)) return null;
    state.step++;
    return win(state, seat);
  }
  if (move.type === 'discard') {
    if (!player.hand.includes(move.tile)) return null;
    state.step++;
    state.discards++;
    removeTiles(player.hand, [move.tile]);
    return offerTile(state, move.tile, false);
  }
  if (move.type === 'kong') {
    if (!ownKongs(state).includes(move.tile)) return null;
    state.step++;
    if (countOf(player.hand, move.tile) === 4) {
      const tiles = Array<Tile>(4).fill(move.tile);
      removeTiles(player.hand, tiles);
      player.melds.push({ type: 'concealedKong', tiles });
      return beginTurn(state, seat, true);
    }
    removeTiles(player.hand, [move.tile]);
    return offerTile(state, move.tile, true);
  }
  return null;
}

/** Nächste Hand. Freie Plätze gehen an verbundene Personen, die noch nicht sitzen. */
function nextHand(state: MahjongState, ctx: Ctx): Step<MahjongState> | null {
  const here = new Set(ctx.seats.map((s) => s.id));
  const seated = new Set(state.seats.map((s) => s.id));
  const waiting = ctx.seats.filter((s) => s.role === 'player' && s.connected && !seated.has(s.id));
  for (const seat of state.seats) {
    if (here.has(seat.id)) continue;
    const substitute = waiting.shift();
    if (!substitute) return null;
    seat.id = substitute.id;
  }
  const { reason, winner } = state.result!;
  // Der Dealer bleibt, wenn er gewinnt oder niemand gewinnt.
  if (reason === 'win' && winner !== state.seats[state.dealer]!.id) {
    state.dealer = nextOf(state.dealer);
    if (state.dealer === 0) state.roundWind = nextOf(state.roundWind);
  }
  deal(state, ctx);
  return { state };
}

export const mahjong: GameModule<MahjongState, MahjongMove, Options, MahjongView> = {
  parseOptions(input) {
    if (!isRecord(input) || !Array.isArray(input.players)) return null;
    const players: unknown[] = input.players;
    const valid = players.length === SEATS && players.every((p) => typeof p === 'string');
    return valid && new Set(players).size === SEATS ? { players: players as string[] } : null;
  },

  start({ players }, ctx) {
    if (!players.every((id) => ctx.seats.some((s) => s.id === id))) return null;
    const state: MahjongState = {
      phase: 'turn',
      hand: 0,
      step: 0,
      roundWind: 0,
      dealer: 0,
      wall: [],
      seats: players.map((id) => ({ id, hand: [], melds: [], bonus: [] })),
      turn: 0,
      drawn: null,
      replacement: false,
      discards: 0,
      pool: [],
      offer: null,
      answers: {},
      result: null,
    };
    deal(state, ctx);
    return { state };
  },

  parseMove(input) {
    if (!isRecord(input)) return null;
    const isTile = (v: unknown): v is Tile => typeof v === 'string' && indexOf(v) >= 0;
    const { type } = input;
    if (type === 'discard' || type === 'kong') return isTile(input.tile) ? { type, tile: input.tile } : null;
    if (type === 'chow') {
      if (!Array.isArray(input.tiles) || input.tiles.length !== 2) return null;
      const [a, b] = input.tiles as unknown[];
      return isTile(a) && isTile(b) ? { type, tiles: [a, b] } : null;
    }
    const simple = (['win', 'pong', 'pass', 'next'] as const).find((s) => s === type);
    return simple ? { type: simple } : null;
  },

  move(old, id, move, ctx) {
    const state = copy(old);
    if (move.type === 'next') {
      const allowed = ctx.seats.some((s) => s.id === id && s.role === 'player');
      return state.phase === 'done' && allowed ? nextHand(state, ctx) : null;
    }
    const seat = state.seats.findIndex((s) => s.id === id);
    const step = seat < 0 ? null : play(state, seat, move);
    return step && pay(step, ctx);
  },

  sync(state, ctx) {
    if (state.phase === 'done' || state.seats.every((s) => ctx.seats.some((c) => c.id === s.id))) return { state };
    return finish(copy(state), { reason: 'left' });
  },

  // Antworten auf eine Ansage ändern den Schlüssel nicht, damit mehrere gleichzeitig antworten können.
  key: (state) => `${state.hand}:${state.step}:${state.phase}`,
  wakeAt: () => null,
  wake: (state) => ({ state }),

  view(state, viewer) {
    const me = state.seats.findIndex((s) => s.id === viewer);
    const myTurn = state.phase === 'turn' && me === state.turn;
    const asked = state.phase === 'claim' && state.answers[me] === null;
    const claims = asked ? claimsOf(state, me) : null;
    const { result, offer } = state;
    const score = myTurn && state.drawn ? winFor(state, me) : null;
    return {
      phase: state.phase,
      hand: state.hand,
      roundWind: state.roundWind,
      wall: state.wall.length,
      turn: state.phase === 'turn' ? state.seats[state.turn]!.id : null,
      pool: state.pool,
      offer: offer && { tile: offer.tile, from: state.seats[offer.from]!.id, robbing: offer.robbing },
      seats: state.seats.map((seat, i) => ({
        id: seat.id,
        wind: windOf(state, i),
        count: seat.hand.length,
        tiles: i === me || seat.id === result?.winner ? sortTiles(seat.hand) : null,
        melds: seat.melds,
        bonus: seat.bonus,
      })),
      drawn: myTurn ? state.drawn : null,
      mayDiscard: myTurn,
      mayWin: claims?.win ?? (score?.faan ?? 0) >= MIN_FAAN,
      mayPong: claims?.pong ?? false,
      mayPass: asked,
      kongs: claims ? (claims.kong ? [offer!.tile] : []) : myTurn ? ownKongs(state) : [],
      chows: claims?.chows ?? [],
      short: score && score.faan < MIN_FAAN ? score.faan : null,
      minFaan: MIN_FAAN,
      result,
    };
  },
};
