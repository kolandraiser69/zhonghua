/** Kartenfieber: Pokerhände, Talismane und Werte, für Server und Client. Prinzip von Balatro, eigene Namen, Werte und Zeichnungen. */
export const FEVER_LENGTHS = [4, 8] as const;
/** Minuten für alle zusammen, 0 heißt ohne Uhr. */
export const FEVER_MINUTES = [0, 10, 20] as const;
/** Jede Stufe hat drei Hürden, die dritte mit einer Erschwernis. */
export const FEVER_STEPS = 3;
export const FEVER_HAND = 8;
export const FEVER_PLAYS = 4;
export const FEVER_TOSSES = 3;
export const FEVER_SLOTS = 5;
export const FEVER_START = 4;
export const FEVER_PAY = [3, 4, 5] as const;
export const FEVER_SCROLL = 3;
export const FEVER_CRAFT = 4;
export const FEVER_REROLL = 4;
/** Zinsen: eine Münze pro 5, höchstens 5. */
export const feverInterest = (coins: number): number => Math.min(5, Math.floor(coins / 5));

const BASE = [300, 900, 1_900, 3_400, 5_400, 8_000, 11_500, 16_000];
const GROWS = [1, 1.5, 2];
/** Hürden zählen ab 0. */
export const feverGoal = (hurdle: number): number => BASE[Math.floor(hurdle / FEVER_STEPS)]! * GROWS[hurdle % FEVER_STEPS]!;

export const FEVER_KINDS = ['high', 'pair', 'twoPair', 'three', 'straight', 'flush', 'full', 'four', 'royal'] as const;
export type FeverKind = (typeof FEVER_KINDS)[number];
/** Punkte und Faktor, dann was jede Schriftrolle dazugibt. */
export const FEVER_HANDS: Record<FeverKind, readonly [points: number, factor: number, morePoints: number, moreFactor: number]> = {
  high: [8, 1, 12, 1],
  pair: [12, 2, 16, 1],
  twoPair: [22, 2, 20, 1],
  three: [28, 3, 20, 2],
  straight: [34, 4, 30, 2],
  flush: [36, 4, 18, 2],
  full: [42, 4, 25, 2],
  four: [64, 7, 30, 3],
  royal: [95, 8, 40, 4],
};
export const feverBase = (kind: FeverKind, level: number): { points: number; factor: number } => {
  const [points, factor, morePoints, moreFactor] = FEVER_HANDS[kind];
  return { points: points + morePoints * (level - 1), factor: factor + moreFactor * (level - 1) };
};

/** Gold gibt beim Werten Faktor, Jade Punkte. */
export const FEVER_MARKS = { gold: 4, jade: 40 } as const;
export type FeverMark = keyof typeof FEVER_MARKS;
export interface FeverCard {
  id: number;
  /** Wert plus Farbe, wie überall. */
  face: string;
  mark: FeverMark | null;
}
const RANKS = '23456789TJQKA';
export const feverRank = (card: FeverCard): number => RANKS.indexOf(card.face[0]!) + 2;
export const feverWorth = (card: FeverCard): number => (feverRank(card) === 14 ? 11 : Math.min(10, feverRank(card)));
const isRed = (card: FeverCard) => 'hd'.includes(card.face[1]!);
const isFace = (card: FeverCard) => 'JQK'.includes(card.face[0]!);

/** Preis pro Talisman. Die Wirkung steht in `feverScore` und im Spielmodul. */
export const FEVER_CHARMS = {
  fan: 4, lantern: 5, ink: 5, fish: 4, kite: 6, umbrella: 7, tripod: 7, teapot: 4, coin: 5, cat: 6, frog: 4, bell: 6,
  cup: 5, mask: 5, abacus: 5, crane: 4, drum: 7, mirror: 6, bamboo: 5, gourd: 4, pouch: 6, seal: 7, phoenix: 7, lion: 8,
} as const;
export type FeverCharm = keyof typeof FEVER_CHARMS;
export const FEVER_CHARM_IDS = Object.keys(FEVER_CHARMS) as FeverCharm[];
export const feverRefund = (charm: FeverCharm): number => Math.max(1, Math.floor(FEVER_CHARMS[charm] / 2));
/** `n`: was der Talisman schon gesammelt hat. Nur der Bambus wächst. */
export interface FeverOwned {
  id: FeverCharm;
  n: number;
}

/** Erschwernisse der dritten Hürde. */
export const FEVER_TRIALS = ['red', 'black', 'faces', 'keep', 'five', 'narrow', 'half', 'fresh'] as const;
export type FeverTrial = (typeof FEVER_TRIALS)[number];
export const FEVER_CRAFTS = ['gold', 'jade', 'burn', 'copy'] as const;
export type FeverCraft = (typeof FEVER_CRAFTS)[number];
/** So viele Karten darf man in der Werkstatt wählen. */
export const FEVER_CRAFT_MAX: Record<FeverCraft, number> = { gold: 1, jade: 1, burn: 2, copy: 1 };
export const FEVER_SHOWN = 5;

/** Welche Hand das ist und welche Karten davon zählen. */
export function feverHand(cards: readonly FeverCard[]): { kind: FeverKind; scoring: FeverCard[] } {
  const groups = new Map<number, FeverCard[]>();
  for (const card of cards) groups.set(feverRank(card), [...(groups.get(feverRank(card)) ?? []), card]);
  const sizes = [...groups.values()].sort((a, b) => b.length - a.length || feverRank(b[0]!) - feverRank(a[0]!));
  const ranks = [...groups.keys()].sort((a, b) => a - b);
  const five = cards.length === 5;
  const flush = five && cards.every((c) => c.face[1] === cards[0]!.face[1]);
  const straight = five && ranks.length === 5 && (ranks[4]! - ranks[0]! === 4 || ranks.join() === '2,3,4,5,14');
  const [first = [], second = []] = sizes;
  if (straight && flush) return { kind: 'royal', scoring: [...cards] };
  if (first.length >= 4) return { kind: 'four', scoring: first.slice(0, 5) };
  if (first.length === 3 && second.length === 2) return { kind: 'full', scoring: [...cards] };
  if (flush) return { kind: 'flush', scoring: [...cards] };
  if (straight) return { kind: 'straight', scoring: [...cards] };
  if (first.length === 3) return { kind: 'three', scoring: first };
  if (first.length === 2 && second.length === 2) return { kind: 'twoPair', scoring: [...first, ...second] };
  if (first.length === 2) return { kind: 'pair', scoring: first };
  return { kind: 'high', scoring: first };
}

export interface FeverSituation {
  charms: readonly FeverOwned[];
  levels: Record<FeverKind, number>;
  coins: number;
  /** Abwürfe, die noch übrig sind. */
  tosses: number;
  /** Erste und letzte Hand dieser Hürde. */
  first: boolean;
  last: boolean;
  trial: FeverTrial | null;
}
export interface FeverScore {
  kind: FeverKind;
  /** Karten, die gezählt haben. */
  scoring: number[];
  /** Talismane, die gewirkt haben. */
  worked: FeverCharm[];
  points: number;
  factor: number;
  total: number;
}

/** Zählt eine Hand. Erst kommt alles mit Plus dazu, dann alles mit Mal, darum ist die Reihenfolge der Talismane egal. */
export function feverScore(cards: readonly FeverCard[], at: FeverSituation): FeverScore {
  const { kind, scoring } = feverHand(cards);
  let { points, factor } = feverBase(kind, at.levels[kind]);
  if (at.trial === 'half') [points, factor] = [Math.ceil(points / 2), Math.ceil(factor / 2)];
  let times = 1;
  const worked = new Set<FeverCharm>();
  const own = new Map(at.charms.map((c) => [c.id, c.n]));
  const plus = (id: FeverCharm, p: number, f = 0) => {
    if (!own.has(id) || (p <= 0 && f <= 0)) return;
    points += p;
    factor += f;
    worked.add(id);
  };
  const mal = (id: FeverCharm, by: number, when = true) => {
    if (!own.has(id) || !when || by <= 1) return;
    times *= by;
    worked.add(id);
  };
  const dead = (c: FeverCard) => (at.trial === 'red' && isRed(c)) || (at.trial === 'black' && !isRed(c)) || (at.trial === 'faces' && isFace(c));
  const count = (c: FeverCard) => {
    const rank = feverRank(c);
    points += feverWorth(c) + (c.mark === 'jade' ? FEVER_MARKS.jade : 0);
    if (c.mark === 'gold') factor += FEVER_MARKS.gold;
    if (isRed(c)) plus('lantern', 0, 2);
    else plus('ink', 0, 2);
    if (isFace(c)) {
      plus('frog', 25);
      plus('mask', 0, 4);
    } else if (rank % 2 === 0 && rank <= 10) plus('abacus', 0, 3);
    else plus('crane', 25);
  };
  const live = scoring.filter((c) => !dead(c));
  live.forEach(count);
  if (own.has('mirror') && live[0]) {
    count(live[0]);
    worked.add('mirror');
  }
  const ranks = new Map<number, number>();
  for (const c of cards) ranks.set(feverRank(c), (ranks.get(feverRank(c)) ?? 0) + 1);
  const most = Math.max(...ranks.values());
  plus('fan', 0, 5);
  if (most >= 2) plus('fish', 0, 9);
  if (cards.length <= 3) plus('cup', 0, 14);
  plus('teapot', 30 * at.tosses);
  plus('cat', 0, Math.floor(at.coins / 3));
  plus('bamboo', 0, own.get('bamboo') ?? 0);
  mal('kite', 3, kind === 'straight' || kind === 'royal');
  mal('umbrella', 2.5, kind === 'flush' || kind === 'royal');
  mal('tripod', 2.5, most >= 3);
  mal('bell', 3, at.last);
  mal('drum', 2, at.first);
  mal('phoenix', 2, !cards.some(isFace));
  mal('lion', 1 + 0.5 * (FEVER_SLOTS - at.charms.length));
  factor = Math.round(factor * times * 10) / 10;
  return { kind, scoring: live.map((c) => c.id), worked: [...worked], points, factor, total: Math.round(points * factor) };
}

export type FeverMove =
  | { type: 'play' | 'toss' | 'craft'; cards: number[] }
  | { type: 'buy'; charm: FeverCharm }
  | { type: 'sell'; charm: FeverCharm }
  | { type: 'scroll' | 'workshop' | 'reroll' | 'go' | 'stop' | 'next' };

export type FeverStage = 'play' | 'shop' | 'craft' | 'out' | 'won';
export interface FeverShop {
  charms: (FeverCharm | null)[];
  scroll: FeverKind | null;
  craft: FeverCraft | null;
  reroll: number;
}
export interface FeverSeatView {
  id: string;
  /** Geschaffte Hürden. */
  hurdle: number;
  score: number;
  stage: FeverStage;
  /** Erst am Ende, vorher verriete es den Laden. */
  charms: FeverCharm[];
  best: number;
}
export interface FeverView {
  phase: 'run' | 'done';
  round: number;
  stages: number;
  until: number | null;
  seats: FeverSeatView[];
  winners: string[];
  /** Die Erschwernisse, eine pro Stufe, für alle gleich. */
  trials: FeverTrial[];
  mine: {
    stage: FeverStage;
    hand: FeverCard[];
    deck: number;
    score: number;
    plays: number;
    tosses: number;
    coins: number;
    charms: FeverOwned[];
    levels: Record<FeverKind, number>;
    shop: FeverShop | null;
    /** In der Werkstatt: welche Karten zur Wahl stehen. */
    shown: FeverCard[];
    crafting: FeverCraft | null;
    /** Handarten, die in dieser Hürde schon gespielt sind, nur wichtig für `fresh`. */
    kinds: FeverKind[];
    last: (FeverScore & { cards: FeverCard[]; n: number }) | null;
    /** Was die letzte Hürde gebracht hat. */
    gain: { pay: number; rest: number; interest: number; coin: number } | null;
  } | null;
}
