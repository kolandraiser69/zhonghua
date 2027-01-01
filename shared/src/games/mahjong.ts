import { MAHJONG_VARIANTS, type MahjongMove, type MahjongResult, type MahjongVariant, type MahjongView, type MahjongWin, type Meld, type Suit, type Tile } from '../views.ts';
import { shuffle } from './cards.ts';
import { BONUS, KINDS, MIN_FAAN, baseChips, indexOf, isBonus, scoreHand, sortTiles } from './faan.ts';
import { copy, isRecord, type Ctx, type GameModule, type Step } from './module.ts';
import { riichiBase, riichiChips, scoreRiichi } from './riichi.ts';
import { scoreSichuan, SICHUAN_BASE, SICHUAN_CAP } from './sichuan.ts';
import { waitsOf } from './waits.ts';

interface Seat {
  id: string;
  hand: Tile[];
  melds: Meld[];
  bonus: Tile[];
}
type Claim = { type: 'win' | 'pong' | 'kong' | 'pass' } | { type: 'chow'; tiles: [Tile, Tile] };

export interface MahjongState {
  variant: MahjongVariant;
  phase: 'void' | 'turn' | 'claim' | 'done';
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
  /** Diese Hände liegen offen. */
  shown: number[];
  /** Was noch zu zahlen ist, der Reihe nach. Wird am Ende jedes Zugs abgerechnet. */
  due: { from: string; to: string; chips: number }[];
  totals: Record<string, number>;

  /** Ab hier Riichi, immer nach Platz. */
  honba: number;
  /** Ersatzziegel nach einem Kong und was dafür aus der Mauer nachrückt. */
  spare: Tile[];
  dead: Tile[];
  dora: Tile[];
  ura: Tile[];
  kongs: number;
  river: Tile[][];
  taken: number[][];
  riichi: (0 | 1 | 2)[];
  riichiAt: (number | null)[];
  ippatsu: boolean[];
  /** Hat einen möglichen Gewinnziegel vorbeigelassen. */
  missed: boolean[];

  /** Ab hier Sichuan. */
  away: (Suit | null)[];
  wins: MahjongWin[];
  /** Mehrere gewannen mit demselben Ziegel: Dann wird Dealer, wer ihn abgeworfen hat. */
  nextDealer: number | null;
}
interface Options {
  players: string[];
  variant?: MahjongVariant;
}

/** Gespielt wird zu viert oder zu zweit. */
const TABLES = [2, 4];
const sizeOf = (state: MahjongState): number => state.seats.length;
const isDuel = (state: MahjongState): boolean => sizeOf(state) === 2;
const nextOf = (state: MahjongState, seat: number, by = 1): number => (seat + by) % sizeOf(state);
const windOf = (state: MahjongState, seat: number): number => (seat - state.dealer + sizeOf(state)) % sizeOf(state);
/** Zu zweit wäre die Mauer zu lang. Wie beim japanischen Spiel zu dritt fehlen dann die Zahlen 2 bis 8. */
const MISSING: readonly Tile[] = ['m2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8'];
const countOf = (hand: Tile[], tile: Tile): number => hand.filter((t) => t === tile).length;

function removeTiles(hand: Tile[], tiles: Tile[]): void {
  for (const tile of tiles) hand.splice(hand.indexOf(tile), 1);
}

const nameOf = (state: MahjongState, seat: number): string => state.seats[seat]!.id;
const isOut = (state: MahjongState, seat: number): boolean => state.wins.some((w) => w.id === nameOf(state, seat));
const everyone = (state: MahjongState): number[] => state.seats.map((_, i) => i);
const active = (state: MahjongState): number[] => everyone(state).filter((s) => !isOut(state, s));
/** Wer als Nächstes zieht. Beim Sichuan setzen Gewinner aus. */
function following(state: MahjongState, seat: number): number {
  let next = nextOf(state, seat);
  while (isOut(state, next)) next = nextOf(state, next);
  return next;
}
const owe = (state: MahjongState, from: number, to: number, chips: number): void => {
  state.due.push({ from: nameOf(state, from), to: nameOf(state, to), chips });
};
const waitsFor = (state: MahjongState, seat: number): Tile[] => {
  const { hand, melds } = state.seats[seat]!;
  if (state.variant === 'hk') return [];
  const away = state.away[seat];
  if (away && hand.some((t) => t[0] === away)) return [];
  return waitsOf(hand, melds, state.variant).filter((t) => t[0] !== away);
};
/** Wer selbst schon abgeworfen hat, worauf er wartet, darf nur noch selbst ziehen. */
const isFuriten = (state: MahjongState, seat: number): boolean =>
  state.variant === 'riichi' && (state.missed[seat]! || waitsFor(state, seat).some((t) => state.river[seat]!.includes(t)));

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
  const { variant } = state;
  state.hand++;
  state.step = 0;
  // Sichuan hat schon ohne Ehrenziegel eine kurze Mauer und braucht alle drei Farben zum Abwählen.
  const kinds = variant === 'sichuan' ? KINDS.slice(0, 27) : isDuel(state) ? KINDS.filter((k) => !MISSING.includes(k)) : KINDS;
  state.wall = shuffle([...kinds.flatMap((k) => [k, k, k, k]), ...(variant === 'hk' ? BONUS : [])], ctx.random);
  Object.assign(state, fresh());
  if (variant === 'riichi') {
    state.spare = state.wall.splice(0, 4);
    state.dora = state.wall.splice(0, 5);
    state.ura = state.wall.splice(0, 5);
  }
  state.seats = state.seats.map(({ id }) => ({ id, hand: [], melds: [], bonus: [] }));
  for (const i of everyone(state)) {
    const seat = nextOf(state, state.dealer, i);
    for (let n = 0; n < 13; n++) draw(state, seat);
  }
  Object.assign(state, { pool: [], offer: null, answers: {}, result: null, discards: 0, replacement: false });
  state.phase = variant === 'sichuan' ? 'void' : 'turn';
  state.turn = state.dealer;
  draw(state, state.dealer);
}

/** Alles, was pro Hand neu beginnt. */
const fresh = () => ({
  shown: [], due: [], totals: {}, spare: [], dead: [], dora: [], ura: [], kongs: 0, wins: [], nextDealer: null,
  river: [[], [], [], []], taken: [[], [], [], []], riichi: [0, 0, 0, 0] as MahjongState['riichi'], riichiAt: [null, null, null, null],
  ippatsu: [false, false, false, false], missed: [false, false, false, false], away: [null, null, null, null],
});

function beginTurn(state: MahjongState, seat: number, replacement = false): Step<MahjongState> {
  state.phase = 'turn';
  state.turn = seat;
  state.offer = null;
  state.answers = {};
  state.drawn = null;
  state.replacement = replacement;
  if (replacement) {
    state.ippatsu = state.ippatsu.map(() => false);
    state.kongs++;
  }
  if (replacement && state.variant === 'riichi') {
    // Der Ersatz kommt aus der toten Mauer, dafür wird die lebende um einen kürzer.
    const tile = state.spare.pop()!;
    state.dead.push(state.wall.shift()!);
    state.seats[seat]!.hand.push(tile);
    state.drawn = tile;
    return { state };
  }
  if (!draw(state, seat)) return exhausted(state);
  return { state };
}

/** Die Mauer ist leer. */
function exhausted(state: MahjongState): Step<MahjongState> {
  if (state.variant === 'hk') return finish(state, { reason: 'draw' });
  const left = active(state);
  const ready = left.filter((s) => waitsFor(state, s).length > 0);
  const open = left.filter((s) => !ready.includes(s));
  if (state.variant === 'riichi') {
    state.shown = ready;
    // Zusammen 30 Chips von denen, die nicht warten, an die, die warten. Zwei gegen zwei zahlt jeder einer Person.
    if (ready.length === 2) open.forEach((from, i) => owe(state, from, ready[i]!, 15));
    else if (ready.length > 0) for (const from of open) for (const to of ready) owe(state, from, to, 30 / (open.length * ready.length));
  } else {
    state.shown = everyone(state);
    // Wer noch Ziegel der abgewählten Farbe hat, zahlt allen den Höchstwert, sonst zahlt man nur an fertige Hände.
    const pig = (s: number) => state.seats[s]!.hand.some((t) => t[0] === state.away[s]);
    for (const from of open) {
      for (const to of left) {
        if (pig(from) ? !pig(to) : ready.includes(to)) owe(state, from, to, SICHUAN_BASE * (pig(from) ? SICHUAN_CAP : bestOf(state, to)));
      }
    }
  }
  const ids = ready.map((s) => nameOf(state, s));
  return finish(state, { reason: state.wins.length > 0 ? 'win' : 'draw', winner: state.wins[0]?.id ?? null, ready: ids });
}

/** Der höchste Wert, den diese wartende Hand noch hätte bekommen können. */
function bestOf(state: MahjongState, seat: number): number {
  const { hand, melds } = state.seats[seat]!;
  return Math.max(1, ...waitsFor(state, seat).map((t) => scoreSichuan({ tiles: [...hand, t], melds, away: state.away[seat]! })?.faan ?? 1));
}

function finish(state: MahjongState, result: Partial<MahjongResult> & Pick<MahjongResult, 'reason'>): Step<MahjongState> {
  state.phase = 'done';
  state.answers = {};
  if (result.reason !== 'win' && state.offer && !state.offer.robbing) state.pool.push(state.offer.tile);
  state.offer = null;
  state.result = { winner: null, from: null, tile: null, items: [], faan: 0, changes: { ...state.totals }, ...result };
  return { state };
}

/** Wertung, falls dieser Platz jetzt mit dem angebotenen oder gezogenen Ziegel fertig wäre. */
function winFor(state: MahjongState, seat: number): { items: MahjongResult['items']; faan: number; fu?: number } | null {
  const { hand, melds, bonus } = state.seats[seat]!;
  const winning = state.offer?.tile ?? state.drawn;
  if (!winning) return null;
  const selfDrawn = !state.offer;
  const robbedKong = state.offer?.robbing ?? false;
  const kongReplacement = selfDrawn && state.replacement;
  const tiles = selfDrawn ? hand : [...hand, winning];
  if (state.variant === 'sichuan') {
    return scoreSichuan({ tiles, melds, away: state.away[seat]!, kongReplacement, robbedKong, lastTile: state.wall.length === 0 });
  }
  if (state.variant === 'riichi') {
    return scoreRiichi({
      tiles,
      melds,
      winning,
      selfDrawn,
      seatWind: windOf(state, seat),
      roundWind: state.roundWind,
      riichi: state.riichi[seat]!,
      ippatsu: state.ippatsu[seat]!,
      robbedKong,
      kongReplacement,
      lastTile: state.wall.length === 0 && !kongReplacement && !robbedKong,
      blessed: selfDrawn && state.river[seat]!.length === 0 && state.seats.every((s) => s.melds.length === 0),
      dora: openDora(state),
      ura: state.ura.slice(0, openDora(state).length),
      short: isDuel(state),
    });
  }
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

const openDora = (state: MahjongState): Tile[] => (state.variant === 'riichi' ? state.dora.slice(0, 1 + state.kongs) : []);
const leastOf = (state: MahjongState): number => (state.variant === 'hk' ? MIN_FAAN : 1);
const mayWin = (state: MahjongState, seat: number): boolean =>
  (winFor(state, seat)?.faan ?? 0) >= leastOf(state) && !(state.offer && isFuriten(state, seat));

/** Nur diese Ziegel darf man abwerfen. `null`: alle. */
function onlyOf(state: MahjongState): Tile[] | null {
  const { hand } = state.seats[state.turn]!;
  if (state.riichi[state.turn] && state.drawn) return [state.drawn];
  const away = hand.filter((t) => t[0] === state.away[state.turn]);
  return away.length > 0 ? sortTiles([...new Set(away)]) : null;
}

/** Abwürfe, nach denen die verdeckte Hand fertig wartet. */
function riichiTiles(state: MahjongState): Tile[] {
  const { hand, melds } = state.seats[state.turn]!;
  if (state.variant !== 'riichi' || !state.drawn || state.riichi[state.turn] || state.wall.length < sizeOf(state)) return [];
  if (melds.some((m) => m.type !== 'concealedKong')) return [];
  return sortTiles([...new Set(hand)]).filter((tile) => {
    const rest = [...hand];
    removeTiles(rest, [tile]);
    return waitsOf(rest, melds, 'riichi').length > 0;
  });
}

/** Kongs aus der eigenen Hand: vier gleiche oder der vierte zu einem Pong. */
function ownKongs(state: MahjongState): Tile[] {
  if (!state.drawn || state.wall.length === 0) return [];
  const { hand, melds } = state.seats[state.turn]!;
  if (state.variant === 'riichi' && (state.riichi[state.turn] || state.kongs >= 4)) return [];
  return KINDS.filter(
    (tile) =>
      tile[0] !== state.away[state.turn] &&
      (countOf(hand, tile) === 4 ||
        (hand.includes(tile) && melds.some((m) => m.type === 'pong' && m.tiles[0] === tile))),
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
  if (!offer || offer.from === seat || isOut(state, seat)) return none;
  const win = mayWin(state, seat);
  // Der letzte Abwurf darf nur noch zum Gewinnen genommen werden.
  if (offer.robbing || state.wall.length === 0 || state.riichi[seat] || offer.tile[0] === state.away[seat]) return { ...none, win };
  const { hand } = state.seats[seat]!;
  const same = countOf(hand, offer.tile);
  const chows: [Tile, Tile][] = [];
  if (state.variant !== 'sichuan' && seat === nextOf(state, offer.from) && 'mps'.includes(offer.tile[0]!)) {
    const [suit, n] = [offer.tile[0]!, Number(offer.tile[1])];
    for (const [a, b] of [[n - 2, n - 1], [n - 1, n + 1], [n + 1, n + 2]] as const) {
      const pair: [Tile, Tile] = [`${suit}${a}`, `${suit}${b}`];
      if (a >= 1 && b <= 9 && pair.every((t) => hand.includes(t))) chows.push(pair);
    }
  }
  return { win, kong: same === 3 && !(state.variant === 'riichi' && state.kongs >= 4), pong: same >= 2, chows };
}

const hasAny = (c: Claims): boolean => c.win || c.pong || c.chows.length > 0;

/** Bietet einen Ziegel an. Will oder darf niemand, geht es sofort weiter. */
function offerTile(state: MahjongState, tile: Tile, robbing: boolean): Step<MahjongState> {
  state.offer = { tile, from: state.turn, robbing };
  state.drawn = null;
  state.phase = 'claim';
  state.answers = {};
  for (const seat of everyone(state)) if (hasAny(claimsOf(state, seat))) state.answers[seat] = null;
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
      return { seat, answer, distance: (seat - offer.from + sizeOf(state)) % sizeOf(state), rank: answer ? RANK[answer.type] : best };
    })
    .sort((a, b) => b.rank - a.rank || a.distance - b.distance);
  const top = asked[0];
  // Solange jemand noch Stärkeres ansagen könnte, wird gewartet.
  if (top && top.rank > 0 && !top.answer) return { state };
  // Beim Sichuan gewinnen alle, die wollen, auch mit demselben Ziegel.
  const winners = asked.filter((a) => a.rank === RANK.win);
  if (state.variant === 'sichuan' && winners.some((a) => !a.answer)) return { state };

  state.step++;
  if (state.variant === 'sichuan' && winners.length > 0) return winMany(state, winners.map((a) => a.seat));
  if (top?.answer?.type !== 'win' || state.variant !== 'riichi') passBy(state);
  if (!top || top.rank === 0) return unclaimed(state);
  const { seat } = top;
  const claim = top.answer!;
  if (claim.type === 'win') return win(state, seat);

  const player = state.seats[seat]!;
  const used = claim.type === 'chow' ? claim.tiles : Array<Tile>(claim.type === 'kong' ? 3 : 2).fill(offer.tile);
  removeTiles(player.hand, used);
  player.melds.push({ type: claim.type as 'chow' | 'pong' | 'kong', tiles: sortTiles([...used, offer.tile]) });
  state.ippatsu = state.ippatsu.map(() => false);
  state.taken[offer.from]!.push(state.river[offer.from]!.length - 1);
  if (claim.type === 'kong') {
    if (state.variant === 'sichuan') owe(state, offer.from, seat, 2 * SICHUAN_BASE);
    return beginTurn(state, seat, true);
  }
  Object.assign(state, { phase: 'turn', turn: seat, offer: null, answers: {}, drawn: null, replacement: false });
  return { state };
}

/** Niemand gewinnt mit diesem Ziegel. Ein angesagtes Riichi gilt ab jetzt, und wer hier hätte gewinnen können, wartet falsch. */
function passBy(state: MahjongState): void {
  if (state.variant !== 'riichi') return;
  const { tile, from, robbing } = state.offer!;
  for (const seat of active(state)) if (seat !== from && waitsFor(state, seat).includes(tile)) state.missed[seat] = true;
  const at = state.riichiAt[from];
  if (robbing || at === null || state.riichi[from]) return;
  state.riichi[from] = state.river[from]!.length === 1 && state.seats.every((s) => s.melds.length === 0) ? 2 : 1;
  state.ippatsu[from] = true;
}

function unclaimed(state: MahjongState): Step<MahjongState> {
  const { tile, from, robbing } = state.offer!;
  if (!robbing) {
    state.pool.push(tile);
    return beginTurn(state, following(state, from));
  }
  const meld = state.seats[from]!.melds.find((m) => m.type === 'pong' && m.tiles[0] === tile)!;
  meld.type = 'kong';
  meld.tiles.push(tile);
  if (state.variant === 'sichuan') for (const seat of active(state)) if (seat !== from) owe(state, seat, from, SICHUAN_BASE);
  return beginTurn(state, from, true);
}

/** Sichuan: Wer gewinnt, scheidet aus, und die anderen spielen weiter, bis nur noch eine Person übrig oder die Mauer leer ist. */
function winMany(state: MahjongState, seats: number[]): Step<MahjongState> {
  const { offer } = state;
  const tile = offer?.tile ?? state.drawn!;
  const scores = seats.map((seat) => winFor(state, seat)!);
  const paying = active(state);
  if (state.wins.length === 0) state.nextDealer = seats.length > 1 ? offer!.from : seats[0]!;
  seats.forEach((seat, i) => {
    const { items, faan } = scores[i]!;
    state.wins.push({ id: nameOf(state, seat), from: offer && nameOf(state, offer.from), tile, items, faan });
    // Selbst gezogen kommt für alle ein einfacher Einsatz dazu.
    if (offer) owe(state, offer.from, seat, SICHUAN_BASE * faan);
    else for (const from of paying) if (from !== seat) owe(state, from, seat, SICHUAN_BASE * (faan + 1));
  });
  if (offer) {
    state.pool.push(tile);
    state.offer = null;
  }
  if (active(state).length > 1) return beginTurn(state, following(state, seats.at(-1)!));
  state.shown = everyone(state);
  return finish(state, { reason: 'win', winner: state.wins[0]!.id });
}

function win(state: MahjongState, seat: number): Step<MahjongState> {
  if (state.variant === 'sichuan') return winMany(state, [seat]);
  const { items, faan, fu } = winFor(state, seat)!;
  const winner = state.seats[seat]!;
  const from = state.offer ? state.seats[state.offer.from]!.id : null;
  const tile = state.offer?.tile ?? state.drawn!;
  if (state.offer) winner.hand.push(tile);
  // Der Gewinnziegel bleibt markiert.
  state.drawn = tile;
  state.shown = [seat];
  const giver = state.offer?.from ?? null;
  for (const payer of everyone(state)) {
    if (payer === seat) continue;
    if (state.variant === 'hk') {
      owe(state, payer, seat, (giver === null || giver === payer ? 2 : 1) * baseChips(faan));
      continue;
    }
    const base = riichiBase(faan, fu!);
    const dealerWins = seat === state.dealer;
    // Zu zweit teilt sich niemand den Preis fürs Selbstziehen.
    if (giver === payer || (giver === null && isDuel(state))) owe(state, payer, seat, riichiChips(base, dealerWins ? 6 : 4) + 3 * state.honba);
    else if (giver === null) owe(state, payer, seat, riichiChips(base, dealerWins || payer === state.dealer ? 2 : 1) + state.honba);
    if (state.riichi[payer]) owe(state, payer, seat, RIICHI_STICK);
  }
  return finish(state, { reason: 'win', winner: winner.id, from, tile, items, faan, ...(fu === undefined ? {} : { fu }) });
}
/** Was ein Riichi kostet, wenn jemand anderes gewinnt. */
const RIICHI_STICK = 10;

/** Rechnet ab, was offen ist. Niemand zahlt mehr, als er hat. */
function settle(step: Step<MahjongState>, ctx: Ctx): Step<MahjongState> {
  const { state } = step;
  if (state.due.length === 0) return step;
  const payouts: Record<string, number> = {};
  for (const { from, to, chips } of state.due) {
    const has = (ctx.seats.find((s) => s.id === from)?.chips ?? 0) + (payouts[from] ?? 0);
    const paid = Math.min(chips, Math.max(0, has));
    payouts[from] = (payouts[from] ?? 0) - paid;
    payouts[to] = (payouts[to] ?? 0) + paid;
  }
  state.due = [];
  for (const [id, change] of Object.entries(payouts)) state.totals[id] = (state.totals[id] ?? 0) + change;
  if (state.result) state.result.changes = { ...state.totals };
  return { state, payouts };
}

function play(state: MahjongState, seat: number, move: MahjongMove): Step<MahjongState> | null {
  const player = state.seats[seat]!;
  if (state.phase === 'void') {
    if (move.type !== 'void' || state.away[seat]) return null;
    state.away[seat] = move.suit;
    if (everyone(state).every((s) => state.away[s])) {
      state.phase = 'turn';
      state.step++;
    }
    return { state };
  }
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
  if (move.type === 'discard' || move.type === 'riichi') {
    if (!player.hand.includes(move.tile) || onlyOf(state)?.includes(move.tile) === false) return null;
    if (move.type === 'riichi') {
      if (!riichiTiles(state).includes(move.tile)) return null;
      state.riichiAt[seat] = state.river[seat]!.length;
    }
    state.step++;
    state.discards++;
    state.river[seat]!.push(move.tile);
    state.ippatsu[seat] = false;
    if (!state.riichi[seat]) state.missed[seat] = false;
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
      if (state.variant === 'sichuan') for (const from of active(state)) if (from !== seat) owe(state, from, seat, 2 * SICHUAN_BASE);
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
  const { reason, winner, ready = [] } = state.result!;
  if (state.variant === 'sichuan') {
    state.dealer = state.nextDealer ?? state.dealer;
    deal(state, ctx);
    return { state };
  }
  if (state.variant === 'riichi' && reason !== 'left') {
    // Beim Riichi muss der Dealer dafür gewonnen haben oder fertig warten.
    const dealer = nameOf(state, state.dealer);
    const stays = reason === 'win' ? winner === dealer : ready.includes(dealer);
    state.honba = stays || reason === 'draw' ? state.honba + 1 : 0;
    if (!stays) pushDealer(state);
    deal(state, ctx);
    return { state };
  }
  // Der Dealer bleibt, wenn er gewinnt oder niemand gewinnt.
  if (reason === 'win' && winner !== state.seats[state.dealer]!.id) {
    pushDealer(state);
  }
  deal(state, ctx);
  return { state };
}

function pushDealer(state: MahjongState): void {
  state.dealer = nextOf(state, state.dealer);
  if (state.dealer === 0) state.roundWind = (state.roundWind + 1) % 4;
}

export const mahjong: GameModule<MahjongState, MahjongMove, Options, MahjongView> = {
  parseOptions(input) {
    if (!isRecord(input) || !Array.isArray(input.players)) return null;
    const players: unknown[] = input.players;
    const variant = MAHJONG_VARIANTS.find((v) => v === (input.variant ?? 'hk'));
    if (!variant) return null;
    const valid = TABLES.includes(players.length) && players.every((p) => typeof p === 'string');
    return valid && new Set(players).size === players.length ? { players: players as string[], variant } : null;
  },

  start({ players, variant = 'hk' }, ctx) {
    if (!players.every((id) => ctx.seats.some((s) => s.id === id))) return null;
    const state: MahjongState = {
      variant,
      honba: 0,
      ...fresh(),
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
    if (type === 'void') {
      const suit = (['m', 'p', 's'] as const).find((s) => s === input.suit);
      return suit ? { type, suit } : null;
    }
    if (type === 'discard' || type === 'kong' || type === 'riichi') return isTile(input.tile) ? { type, tile: input.tile } : null;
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
    return step && settle(step, ctx);
  },

  sync(state, ctx) {
    if (state.phase === 'done' || state.seats.every((s, i) => isOut(state, i) || ctx.seats.some((c) => c.id === s.id))) return { state };
    const ended = copy(state);
    // Was schon gezahlt wurde, bleibt gezahlt.
    return finish(ended, { reason: 'left' });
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
    const least = leastOf(state);
    const riichi = state.variant === 'riichi';
    const waits = me >= 0 && !isOut(state, me) && state.phase !== 'done' && state.phase !== 'void' ? waitsFor(state, me) : [];
    return {
      variant: state.variant,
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
        tiles: i === me || state.shown.includes(i) ? sortTiles(seat.hand) : null,
        melds: seat.melds,
        bonus: seat.bonus,
        river: riichi ? state.river[i]! : [],
        taken: riichi ? state.taken[i]! : [],
        riichiAt: state.riichiAt[i]!,
        away: state.phase !== 'void' || i === me ? state.away[i]! : null,
        chosen: state.away[i] !== null,
      })),
      dora: openDora(state),
      ura: result?.winner && state.riichi[state.shown[0]!] ? state.ura.slice(0, openDora(state).length) : [],
      honba: state.honba,
      wins: state.wins,
      riichi: myTurn ? riichiTiles(state) : [],
      only: myTurn ? onlyOf(state) : null,
      waits,
      furiten: waits.length > 0 && isFuriten(state, me),
      drawn: myTurn ? state.drawn : null,
      mayDiscard: myTurn,
      mayWin: claims?.win ?? (score?.faan ?? 0) >= least,
      mayPong: claims?.pong ?? false,
      mayPass: asked,
      kongs: claims ? (claims.kong ? [offer!.tile] : []) : myTurn ? ownKongs(state) : [],
      chows: claims?.chows ?? [],
      short: score && score.faan < least ? score.faan : null,
      minFaan: least,
      result,
    };
  },
};
