/** Was der Client von einem Spiel zu sehen bekommt. Verdeckte Karten sind immer `null`. */

export type Card = string;
export type HiddenCard = Card | null;

export type TableView = { key: string } & (
  | { game: 'blackjack'; view: BlackjackView }
  | { game: 'poker'; view: PokerView }
  | { game: 'chess'; view: ChessView }
  | { game: 'go'; view: GoView }
  | { game: 'shogi'; view: ShogiView }
);

export type BlackjackAction = 'hit' | 'stand' | 'double' | 'split';
export type BlackjackOutcome = 'win' | 'blackjack' | 'push' | 'lose' | 'bust';
export type BlackjackMove = { type: BlackjackAction | 'next' } | { type: 'bet'; amount: number };

export interface BlackjackView {
  phase: 'bet' | 'play' | 'done';
  round: number;
  dealer: HiddenCard[];
  dealerTotal: number;
  turn: string | null;
  seats: {
    id: string;
    /** null: noch nicht entschieden, 0: setzt aus. */
    bet: number | null;
    hands: {
      cards: Card[];
      bet: number;
      total: number;
      active: boolean;
      outcome: BlackjackOutcome | null;
      /** Gewinn oder Verlust in Chips, erst am Ende. */
      change: number;
    }[];
  }[];
  /** Was diese Person gerade tun darf. */
  actions: BlackjackAction[];
  mayBet: boolean;
  lastBet: number;
  step: number;
}

export type PokerRank =
  | 'highCard'
  | 'pair'
  | 'twoPair'
  | 'trips'
  | 'straight'
  | 'flush'
  | 'fullHouse'
  | 'quads'
  | 'straightFlush';
export type PokerMove = { type: 'fold' | 'check' | 'call' | 'next' } | { type: 'raise'; to: number };

export interface PokerView {
  phase: 'play' | 'done';
  hand: number;
  board: Card[];
  pot: number;
  button: string;
  turn: string | null;
  /** Serverzeit, zu der automatisch geschoben oder gepasst wird. */
  deadline: number | null;
  seats: {
    id: string;
    stack: number;
    bet: number;
    folded: boolean;
    cards: HiddenCard[];
    rank: PokerRank | null;
    won: number;
  }[];
  /** Nur für die Person am Zug. */
  actions: { check: boolean; call: number; raise: { min: number; max: number } | null } | null;
}

export type ResultReason =
  | 'resign'
  | 'left'
  | 'time'
  | 'checkmate'
  | 'stalemate'
  | 'repetition'
  | 'fifty'
  | 'material'
  | 'agreed'
  | 'perpetual'
  | 'declared'
  | 'score';
export interface BoardResult {
  winner: string | null;
  reason: ResultReason;
}

export type ChessColor = 'w' | 'b';
export type ChessRole = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
export type ChessMove =
  | { type: 'move'; from: string; to: string; promotion?: ChessRole }
  | { type: 'resign' | 'offerDraw' | 'acceptDraw' | 'rematch' };

export interface ChessView {
  white: string;
  black: string;
  /** Von a8 bis h1. */
  board: ({ color: ChessColor; role: ChessRole } | null)[];
  turn: string | null;
  legal: Record<string, string[]>;
  last: { from: string; to: string } | null;
  check: boolean;
  drawOffer: string | null;
  result: BoardResult | null;
  /** Restzeit in ms zum Zeitpunkt `since` (Serverzeit). */
  clock: { white: number; black: number; running: 'white' | 'black' | null; since: number } | null;
}

export type GoMove =
  | { type: 'place' | 'dead'; x: number; y: number }
  | { type: 'pass' | 'resign' | 'agree' | 'resume' | 'rematch' };

export interface GoView {
  black: string;
  white: string;
  size: number;
  komi: number;
  /** 1 Schwarz, -1 Weiß, 0 leer. */
  board: number[][];
  last: { x: number; y: number } | null;
  /** Letzter Zug war Passen. */
  passed: boolean;
  captures: { black: number; white: number };
  phase: 'play' | 'count' | 'done';
  turn: string | null;
  dead: { x: number; y: number }[];
  agreed: string[];
  score: { black: number; white: number } | null;
  /** Gebiet beim Zählen: 1 Schwarz, -1 Weiß. */
  area: number[][] | null;
  result: BoardResult | null;
}

export type ShogiRole =
  | 'king'
  | 'rook'
  | 'bishop'
  | 'gold'
  | 'silver'
  | 'knight'
  | 'lance'
  | 'pawn'
  | 'dragon'
  | 'horse'
  | 'promotedsilver'
  | 'promotedknight'
  | 'promotedlance'
  | 'tokin';
export type ShogiMove =
  | { type: 'move'; from: string; to: string; promote: boolean }
  | { type: 'drop'; role: ShogiRole; to: string }
  | { type: 'resign' | 'offerDraw' | 'acceptDraw' | 'declare' | 'rematch' };

export interface ShogiView {
  sente: string;
  gote: string;
  /** Aus Sicht von Sente: von 9a oben links bis 1i unten rechts. */
  board: ({ color: 'sente' | 'gote'; role: ShogiRole } | null)[];
  hands: { sente: [ShogiRole, number][]; gote: [ShogiRole, number][] };
  turn: string | null;
  legal: Record<string, { to: string; promote: 'no' | 'may' | 'must' }[]>;
  drops: Partial<Record<ShogiRole, string[]>>;
  last: { from: string | null; to: string } | null;
  check: boolean;
  drawOffer: string | null;
  mayDeclare: boolean;
  result: BoardResult | null;
}
