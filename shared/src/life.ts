/** Lebenslauf: Brett, Berufe, Wohnungen und Ereignisse. Alle Beträge in Tausend. */
export const LIFE_MAX = 6;
export const SPIN = 10;
export const STUDY_COST = 180;
export const COURSE_COST = 20;
export const LOAN = 50;
export const LOAN_BACK = 60;
export const RAISE = 10;
export const RAISES_MAX = 4;
export const PAY_BONUS = 20;
export const KID_WORTH = 30;
export const GIFT = 10;
export const WED_MEMORIES = 2;
export const LUCKY_PAYS = 10;
export const DUEL = 30;
export const RISKS = [0, 20, 50] as const;
/** Ab dieser Zahl geht ein Wagnis gut aus. */
export const RISK_WINS = 5;
export const MEMORY_WORTH = [10, 20, 30, 40, 50] as const;
export const RETIRE = [60, 40, 20] as const;

export type LifeType =
  | 'start' | 'pay' | 'event' | 'kid' | 'twins' | 'raise' | 'tax' | 'lucky' | 'risk' | 'memory' | 'duel'
  | 'job' | 'wedding' | 'house' | 'family' | 'course' | 'job2' | 'end';
/** Hier bleibt jede Figur stehen, egal wie viel noch übrig ist, und dreht danach noch einmal. */
export const LIFE_STOPS: readonly LifeType[] = ['job', 'wedding', 'house', 'family', 'course', 'job2', 'end'];

export interface LifeSpot {
  type: LifeType;
  x: number;
  y: number;
  /** Zwei Einträge an einer Gabelung. */
  next: number[];
}

export const LIFE_SPOTS: readonly LifeSpot[] = (() => {
  const spots: LifeSpot[] = [];
  let ends: number[] = [];
  const add = (type: LifeType, x: number, y: number, from = ends): number => {
    const at = spots.push({ type, x, y, next: [] }) - 1;
    for (const i of from) spots[i]!.next.push(at);
    return at;
  };
  const row = (types: LifeType[], y: number, back: boolean, x = back ? 8 : 0) => {
    for (const type of types) {
      ends = [add(type, x, y)];
      x += back ? -1 : 1;
    }
  };
  const fork = (upper: LifeType[], lower: LifeType[], y: number, back: boolean) => {
    const from = ends;
    const tails: number[] = [];
    for (const [i, types] of [upper, lower].entries()) {
      ends = from;
      row(types, y + i, back, back ? 7 : 1);
      tails.push(...ends);
    }
    ends = tails;
  };
  ends = [add('start', 0, 0.5)];
  fork(['job', 'pay', 'event', 'memory', 'pay', 'event', 'raise'], ['memory', 'event', 'lucky', 'event', 'memory', 'job', 'pay'], 0, false);
  ends = [add('event', 8, 0.5)];
  row(['lucky', 'pay', 'event', 'wedding', 'risk', 'pay', 'memory', 'event', 'raise'], 2, true);
  row(['house', 'event', 'pay', 'tax', 'duel', 'event', 'pay', 'memory', 'lucky'], 3, false);
  ends = [add('family', 8, 4.5)];
  fork(['kid', 'event', 'kid', 'pay', 'twins', 'event', 'kid'], ['memory', 'risk', 'memory', 'pay', 'event', 'memory', 'duel'], 4, true);
  ends = [add('pay', 0, 4.5)];
  row(['event', 'raise', 'memory', 'risk', 'pay', 'event', 'duel', 'tax', 'pay'], 6, false);
  ends = [add('course', 8, 7.5)];
  fork(['event', 'job2', 'raise', 'pay', 'event', 'memory', 'raise'], ['risk', 'pay', 'memory', 'event', 'risk', 'memory', 'duel'], 7, true);
  ends = [add('pay', 0, 7.5)];
  row(['event', 'memory', 'risk', 'pay', 'kid', 'event', 'pay', 'tax', 'end'], 9, false);
  return spots;
})();

/** Lohn in Tausend. Die zweite Hälfte verlangt ein Studium oder die Weiterbildung. */
export const LIFE_JOBS = [
  { pay: 30 }, { pay: 35 }, { pay: 35 }, { pay: 40 }, { pay: 40 }, { pay: 45 }, { pay: 50 },
  { pay: 50, degree: true }, { pay: 55, degree: true }, { pay: 55, degree: true }, { pay: 60, degree: true }, { pay: 65, degree: true }, { pay: 70, degree: true }, { pay: 75, degree: true },
] as const satisfies readonly { pay: number; degree?: boolean }[];
/** Preis und was die Wohnung am Ende bringt, je nachdem wie der Markt steht. */
export const LIFE_HOUSES = [
  { price: 80, low: 70, high: 130 }, { price: 100, low: 80, high: 180 }, { price: 120, low: 120, high: 160 }, { price: 150, low: 120, high: 250 },
  { price: 180, low: 180, high: 240 }, { price: 200, low: 140, high: 320 }, { price: 250, low: 210, high: 340 }, { price: 300, low: 200, high: 480 },
] as const;

export type LifeEvent = { type: 'cash'; amount: number } | { type: 'kids'; amount: number } | { type: 'each'; amount: number } | { type: 'memory' } | { type: 'raise' } | { type: 'go'; steps: number };
/** Die Texte stehen unter `lfEvent.<Nummer>`. */
export const LIFE_EVENTS: readonly LifeEvent[] = [
  { type: 'cash', amount: 20 }, { type: 'cash', amount: 30 }, { type: 'cash', amount: 50 }, { type: 'cash', amount: 15 }, { type: 'cash', amount: 40 }, { type: 'cash', amount: 25 },
  { type: 'cash', amount: -10 }, { type: 'cash', amount: -20 }, { type: 'cash', amount: -30 }, { type: 'cash', amount: -15 }, { type: 'cash', amount: -40 }, { type: 'cash', amount: -25 },
  { type: 'each', amount: 10 }, { type: 'each', amount: -5 }, { type: 'memory' }, { type: 'memory' }, { type: 'memory' }, { type: 'raise' }, { type: 'kids', amount: 10 }, { type: 'kids', amount: -5 },
  { type: 'go', steps: 2 }, { type: 'go', steps: 3 },
];

export type LifeAsk = 'way' | 'job' | 'house' | 'wedding' | 'lucky' | 'risk' | 'duel';
export interface LifeLog {
  n: number;
  id: string;
  type: 'spin' | 'pay' | 'event' | 'kid' | 'twins' | 'raise' | 'tax' | 'lucky' | 'luckyPaid' | 'riskWon' | 'riskLost' | 'memory' | 'duelWon' | 'duelLost' | 'job' | 'house' | 'rent' | 'wed' | 'single' | 'study' | 'course' | 'retire' | 'loan';
  amount?: number;
  /** Ereignis, Beruf, Wohnung oder gedrehte Zahl. */
  what?: number;
  to?: string;
}
export interface LifeSeat {
  id: string;
  token: number;
  at: number;
  cash: number;
  loans: number;
  degree: boolean;
  job: number | null;
  salary: number;
  house: number | null;
  partner: boolean;
  kids: number;
  memories: number;
  lucky: number | null;
  /** Der wievielte im Ruhestand. */
  retired: number | null;
  /** Erst am Ende: was alles zusammenkommt. */
  final: { house: number; kids: number; memories: number; loans: number; total: number } | null;
}
export interface LifeView {
  phase: 'spin' | 'choose' | 'done';
  round: number;
  step: number;
  seats: LifeSeat[];
  turn: string | null;
  ask: LifeAsk | null;
  /** Zur Wahl stehende Berufe oder Wohnungen. */
  offers: number[];
  spin: number | null;
  spins: number;
  log: LifeLog[];
  result: 'finished' | 'left' | null;
  winners: string[];
}
