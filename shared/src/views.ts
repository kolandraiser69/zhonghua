import type { SkatCall, SkatGame, WattenCard, WattenRank, WattenSuit } from './cardgames.ts';
import type { RingSign, PegRisk, RoadLevel } from './odds.ts';
import type { WolfExtra, WolfRole, WordCategory, WordLanguage } from './words.ts';
import type { SlotRound } from './slots.ts';
import type { Ship } from './fleet.ts';
import type { DrakesView } from './drakes.ts';
import type { FeverView } from './fever.ts';
import type { PabloView } from './pablo.ts';
import type { ThreadView } from './thread.ts';
import type { ChaseView } from './chase.ts';
import type { IslesView } from './isles.ts';
import type { LifeView } from './life.ts';
import type { WiresView } from './wires.ts';
import type { JadeView } from './jade.ts';
import type { LockView } from './lock.ts';
import type { SudokuView } from './sudoku.ts';
import type { ContinentId, LandId } from './worldmap.ts';
import type { MistFoeId, MistPlaceId, MistRoleId, MistSave, MistSavedHero, MistTaleId, MistTile, Stat, StatValues } from './mist.ts';

/** Was der Client von einem Spiel zu sehen bekommt. Verdeckte Karten sind immer `null`. */

export type Card = string;
export type HiddenCard = Card | null;

export type TableView = { key: string } & (
  | { game: 'blackjack'; view: BlackjackView }
  | { game: 'poker'; view: PokerView }
  | { game: 'chess'; view: ChessView }
  | { game: 'go'; view: GoView }
  | { game: 'shogi'; view: ShogiView }
  | { game: 'mahjong'; view: MahjongView }
  | { game: 'baccarat'; view: BaccaratView }
  | { game: 'race'; view: RaceView }
  | { game: 'lastcard'; view: LastCardView }
  | { game: 'backgammon'; view: BackgammonView }
  | { game: 'songs'; view: SongsView }
  | { game: 'world'; view: WorldView }
  | { game: 'connect' | 'tictactoe'; view: LinesView }
  | { game: 'checkers'; view: CheckersView }
  | { game: 'ships'; view: ShipsView }
  | { game: 'code'; view: CodeView }
  | { game: 'fives'; view: FivesView }
  | { game: 'clues'; view: CluesView }
  | { game: 'impostor'; view: ImpostorView }
  | { game: 'songspy'; view: SongspyView }
  | { game: 'wolves'; view: WolvesView }
  | { game: 'blanks'; view: BlanksView }
  | { game: 'roulette'; view: RouletteView }
  | { game: 'gems'; view: SoloView<GemsMine> }
  | { game: 'rings'; view: SoloView<RingsMine> }
  | { game: 'chicken'; view: SoloView<ChickenMine> }
  | { game: 'pegs'; view: SoloView<PegsMine> }
  | { game: 'mill'; view: MillView }
  | { game: 'xiangqi'; view: XiangqiView }
  | { game: 'lantern'; view: LanternView }
  | { game: 'halma'; view: HalmaView }
  | { game: 'ludo'; view: LudoView }
  | { game: 'pairs'; view: PairsView }
  | { game: 'watten'; view: WattenView }
  | { game: 'skat'; view: SkatView }
  | { game: 'canasta'; view: CanastaView }
  | { game: 'drakes'; view: DrakesView }
  | { game: 'pablo'; view: PabloView }
  | { game: 'fever'; view: FeverView }
  | { game: 'thread'; view: ThreadView }
  | { game: 'sketch'; view: SketchView }
  | { game: 'doodles'; view: ChainView }
  | { game: 'tales'; view: ChainView }
  | { game: 'city'; view: CityView }
  | { game: 'whoami'; view: WhoamiView }
  | { game: 'fortune'; view: FortuneView }
  | { game: 'beans'; view: BeansView }
  | { game: 'streets'; view: StreetsView }
  | { game: 'bluff'; view: BluffView }
  | { game: 'flags'; view: QuizView }
  | { game: 'runes'; view: QuizView }
  | { game: 'memes'; view: MemesView }
  | { game: 'mist'; view: MistView }
  | { game: 'lock'; view: LockView }
  | { game: 'sudoku'; view: SudokuView }
  | { game: 'jade'; view: JadeView }
  | { game: 'wires'; view: WiresView }
  | { game: 'isles'; view: IslesView }
  | { game: 'life'; view: LifeView }
  | { game: 'chase'; view: ChaseView }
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
  | 'borneOff'
  | 'gammon'
  | 'backgammon'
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
  | 'score'
  | 'line'
  | 'full'
  | 'captured'
  | 'quiet'
  | 'sunk'
  | 'few'
  | 'snuffed'
  | 'arrived';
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
  /** Chess960. Rochade heißt dann: König auf den eigenen Turm. */
  shuffled: boolean;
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

/**
 * Ziegel als zwei Zeichen: m1 bis m9 (萬), p1 bis p9 (Kreise), s1 bis s9 (Bambus),
 * we ws ww wn (Winde), dr dg dw (Drachen), f1 bis f4 (Blumen), g1 bis g4 (Jahreszeiten).
 */
export type Tile = string;

export interface Meld {
  type: 'chow' | 'pong' | 'kong' | 'concealedKong';
  tiles: Tile[];
}

export type MahjongMove =
  | { type: 'discard' | 'kong'; tile: Tile }
  | { type: 'chow'; tiles: [Tile, Tile] }
  | { type: 'riichi'; tile: Tile }
  | { type: 'void'; suit: Suit }
  | { type: 'win' | 'pong' | 'pass' | 'next' };

export const MAHJONG_VARIANTS = ['hk', 'riichi', 'sichuan'] as const;
export type MahjongVariant = (typeof MAHJONG_VARIANTS)[number];
/** Zahlen, Kreise, Bambus. */
export type Suit = 'm' | 'p' | 's';

/** Wertungen beim Riichi, unter ihrem japanischen Namen. */
export const YAKU = [
  'riichi', 'doubleRiichi', 'ippatsu', 'tsumo', 'pinfu', 'tanyao', 'iipeikou', 'yakuhai', 'rinshan', 'chankan', 'haitei', 'houtei',
  'sanshoku', 'sanshokudoukou', 'ittsu', 'toitoi', 'sanankou', 'sankantsu', 'chiitoitsu', 'chanta', 'honroutou', 'shousangen',
  'honitsu', 'junchan', 'ryanpeikou', 'chinitsu', 'dora', 'ura', 'kokushi', 'suuankou', 'daisangen', 'shousuushii', 'daisuushii',
  'tsuuiisou', 'chinroutou', 'ryuuiisou', 'suukantsu', 'chuuren', 'tenhou', 'chiihou',
] as const;
export type Yaku = (typeof YAKU)[number];

export type FaanKind =
  | Yaku
  | 'plain'
  | 'sevenPairs'
  | 'root'
  | 'commonHand'
  | 'allTriplets'
  | 'mixedSuit'
  | 'oneSuit'
  | 'allHonors'
  | 'smallDragons'
  | 'greatDragons'
  | 'smallWinds'
  | 'greatWinds'
  | 'thirteenOrphans'
  | 'nineGates'
  | 'allKongs'
  | 'allTerminals'
  | 'mixedTerminals'
  | 'concealedTriplets'
  | 'dragon'
  | 'seatWind'
  | 'roundWind'
  | 'selfDrawn'
  | 'concealedHand'
  | 'robbedKong'
  | 'lastTile'
  | 'kongReplacement'
  | 'heavenlyHand'
  | 'earthlyHand'
  | 'noFlowers'
  | 'ownFlower'
  | 'flowerSet';

export interface FaanItem {
  kind: FaanKind;
  faan: number;
}

export interface MahjongResult {
  /** `draw`: Mauer leer. `left`: jemand hat den Platz verlassen. */
  reason: 'win' | 'draw' | 'left';
  winner: string | null;
  /** Wer den Gewinnziegel hergab, `null` beim Selbstziehen. */
  from: string | null;
  tile: Tile | null;
  items: FaanItem[];
  faan: number;
  /** Nur beim Riichi. */
  fu?: number;
  changes: Record<string, number>;
  /** Leere Mauer, Riichi und Sichuan: wem noch genau ein Ziegel fehlte. */
  ready?: string[];
}
/** Ein Sieg beim Sichuan. Bis zu drei pro Hand. */
export interface MahjongWin {
  id: string;
  from: string | null;
  tile: Tile;
  items: FaanItem[];
  faan: number;
}

export interface MahjongView {
  variant: MahjongVariant;
  /** `void`: Alle wählen beim Sichuan die Farbe, die sie abgeben. */
  phase: 'void' | 'turn' | 'claim' | 'done';
  hand: number;
  /** 0 Ost, 1 Süd, 2 West, 3 Nord. */
  roundWind: number;
  wall: number;
  turn: string | null;
  /** Alle Abwürfe der Reihe nach. Übernommene fehlen. */
  pool: Tile[];
  /** Der Ziegel, um den es bei einer Ansage geht. Er liegt noch nicht im Pool. */
  offer: { tile: Tile; from: string; robbing: boolean } | null;
  seats: {
    id: string;
    wind: number;
    count: number;
    /** Nur die eigene Hand, am Ende auch die des Gewinners. */
    tiles: Tile[] | null;
    melds: Meld[];
    bonus: Tile[];
    /** Riichi: eigene Abwürfe der Reihe nach, auch die, die jemand genommen hat (`taken`). */
    river: Tile[];
    taken: number[];
    /** Mit welchem Abwurf Riichi angesagt wurde. */
    riichiAt: number | null;
    /** Sichuan: die abgewählte Farbe, für andere erst sichtbar, wenn alle gewählt haben. */
    away: Suit | null;
    chosen: boolean;
  }[];
  /** Riichi: aufgedeckte Anzeiger und Wiederholungen des Dealers. */
  dora: Tile[];
  ura: Tile[];
  honba: number;
  /** Sichuan: wer schon gewonnen hat, der Reihe nach. */
  wins: MahjongWin[];
  /** Abwürfe, mit denen man jetzt Riichi ansagen kann. */
  riichi: Tile[];
  /** Nur diese Ziegel dürfen abgeworfen werden. `null`: alle. */
  only: Tile[] | null;
  /** Worauf die eigene Hand wartet, und ob man nur noch selbst ziehen darf. */
  waits: Tile[];
  furiten: boolean;
  /** Der zuletzt gezogene eigene Ziegel. */
  drawn: Tile | null;
  mayDiscard: boolean;
  mayWin: boolean;
  mayPong: boolean;
  mayPass: boolean;
  kongs: Tile[];
  chows: [Tile, Tile][];
  /** Die Hand ist fertig, hat aber zu wenig Faan. */
  short: number | null;
  minFaan: number;
  result: MahjongResult | null;
}

/** Gemeinsam für alle Spiele, bei denen man vorab auf Felder setzt. */
export type BetMove = { type: 'bet'; bets: number[] } | { type: 'next' };

export interface BetView {
  phase: 'bet' | 'run' | 'done';
  round: number;
  seats: {
    id: string;
    /** Summe der Einsätze. null: noch nicht entschieden, 0: setzt aus. */
    total: number | null;
    /** Einsatz pro Feld, für andere erst sichtbar, wenn alle gesetzt haben. */
    bets: number[] | null;
    change: number;
  }[];
  mayBet: boolean;
  lastBets: number[];
  step: number;
}

export type BaccaratOutcome = 'player' | 'bank' | 'tie';
/** Felder in dieser Reihenfolge: Spieler, Bank, Unentschieden. */
export interface BaccaratView extends BetView {
  player: Card[];
  bank: Card[];
  outcome: BaccaratOutcome | null;
}

export interface RaceRun {
  /** Zeit bis ins Ziel in ms. */
  finish: number;
  /** Schwankung unterwegs, siehe `raceProgress` in `progress.ts`. */
  sway: number;
  phase: number;
}
export interface RaceView extends BetView {
  /** Ein Feld pro Pferd. Die Quote schließt den Einsatz ein. */
  horses: { name: string; odds: number }[];
  /** Serverzeit des Starts, sobald niemand mehr setzen kann. */
  startsAt: number | null;
  runs: RaceRun[] | null;
}

export type LastCardColor = 'r' | 'b' | 'g' | 'y';
/**
 * Farbe und Wert, zum Beispiel r5. Werte: 0 bis 9, S aussetzen, R Richtungswechsel, D zwei ziehen.
 * W ist die Farbwahl, F die Farbwahl mit vier ziehen.
 */
export type LastCard = string;
export type LastCardMove =
  | { type: 'play'; card: LastCard; color?: LastCardColor; more?: LastCard[]; target?: string }
  | { type: 'draw' | 'pass' | 'call' | 'catch' | 'next' };

/** Sonderregeln, die der Host vor dem Start einschaltet. */
export const LAST_CARD_RULES = ['stack', 'jump', 'double', 'sevenZero', 'drawUntil'] as const;
export type LastCardRules = Record<(typeof LAST_CARD_RULES)[number], boolean>;

/** Was beim letzten Schritt passiert ist, für Sprechblasen, Töne und fliegende Karten. */
export type LastCardEvent =
  | { type: 'play' | 'jump' | 'call' | 'pass' | 'skip' | 'reverse' | 'rotate'; id: string }
  | { type: 'many'; id: string; cards: LastCard[] }
  | { type: 'draw' | 'caught'; id: string; count: number }
  | { type: 'swap'; id: string; with: string };

export interface LastCardView {
  phase: 'play' | 'done';
  round: number;
  seats: { id: string; count: number; points: number }[];
  hand: LastCard[];
  top: LastCard;
  /** Liegt darunter. Sichtbar, solange die neue Karte noch fliegt. */
  below: LastCard | null;
  /** Größe des Ablagestapels. Ändert sich, sobald jemand eine Karte legt. */
  played: number;
  /** Gültige Farbe, auch nach einer Farbwahl. */
  color: LastCardColor;
  clockwise: boolean;
  turn: string | null;
  mayDraw: boolean;
  mayPass: boolean;
  rules: LastCardRules;
  /** So viele Karten zieht, wer jetzt nicht drauflegt. Nur mit der Regel `stack`. */
  pending: number;
  step: number;
  events: LastCardEvent[];
  /** Eine Karte übrig, aber noch nicht angesagt. */
  exposed: string | null;
  winner: string | null;
  won: number;
}

export type BackgammonMove = { type: 'roll' | 'undo' | 'done' | 'resign' | 'rematch' } | { type: 'move'; from: number; die: number };

export interface BackgammonView {
  white: string;
  black: string;
  /**
   * Steine pro Punkt, jeweils aus eigener Sicht: 24 ist am weitesten weg,
   * 25 ist die Bar, 0 das Ziel. Punkt p liegt für den Gegner auf 25 - p.
   */
  men: { white: number[]; black: number[] };
  turn: string | null;
  phase: 'roll' | 'move' | 'done';
  dice: number[];
  /** Noch nicht gespielte Würfel. */
  left: number[];
  /** Nur für die Person am Zug. */
  legal: { from: number; to: number; die: number }[];
  mayUndo: boolean;
  mayFinish: boolean;
  last: { from: number; to: number; by: string }[];
  result: BoardResult | null;
}

export interface Song {
  /** Kennung des Videos bei YouTube. */
  video: string;
  title: string;
}
export type SongsMove =
  | { type: 'add'; video: string; title: string }
  | { type: 'remove'; video: string }
  | { type: 'vote'; choice: 0 | 1 }
  | { type: 'next' }
  | { type: 'again'; theme: string };

export type SongspyMove =
  | { type: 'add'; video: string; title: string }
  | { type: 'remove' }
  | { type: 'vote'; id: string }
  | { type: 'guess'; word: string }
  | { type: 'next' };
/** Songpostor: wie Impostor, nur sind die Hinweise Songs. */
export interface SongspyView {
  phase: 'submit' | 'play' | 'vote' | 'guess' | 'done';
  round: number;
  /** Durchgang und wie viele Songs jede Person einreicht. */
  lap: number;
  perPerson: number;
  language: WordLanguage;
  category: WordCategory;
  word: string | null;
  youAre: 'impostor' | 'group' | null;
  /** Der Host. Nur er schaltet beim Anhören weiter. */
  leader: string | null;
  /** Der eigene eingereichte Song, den noch niemand gehört hat. */
  mine: Song | null;
  /** `songs` enthält nur, was schon gelaufen ist. */
  seats: { id: string; songs: Song[]; ready: boolean; voted: boolean; vote: string | null; points: number }[];
  playing: { by: string; song: Song; number: number; of: number } | null;
  guess: string | null;
  impostor: string | null;
  result: ImpostorView['result'];
}

export interface SongsView {
  /** Einreichen, beide Songs hören, abstimmen, Ergebnis des Duells, Ende. */
  phase: 'submit' | 'play' | 'vote' | 'result' | 'done';
  round: number;
  theme: string;
  perPerson: number;
  /** Der Host. Nur er schaltet weiter. */
  leader: string | null;
  mine: Song[];
  /** Wie viele Songs jede Person schon eingereicht hat. */
  counts: { id: string; count: number }[];
  mayNext: boolean;
  duel: {
    songs: [Song, Song];
    playing: 0 | 1;
    number: number;
    of: number;
    voted: number;
    voters: number;
    mine: 0 | 1 | null;
    /** Einer der beiden Songs ist von dieser Person. Dann stimmt sie nicht ab. */
    barred: boolean;
    /** Erst nach der Abstimmung, und nur als Summe. */
    votes: [number, number] | null;
    winner: 0 | 1 | null;
    /** Gleichstand, das Los hat entschieden. */
    lot: boolean;
  } | null;
  /** Erst am Ende: wer was eingereicht hat, bester Song zuerst. */
  ranking: { song: Song; by: string[]; wins: number }[] | null;
}

export type CardSign = 'circle' | 'square' | 'triangle' | 'star';
export type Mission =
  | { type: 'continents'; continents: [ContinentId, ContinentId] }
  /** So viele Gebiete besitzen, jeweils mit mindestens `troops` Truppen. */
  | { type: 'lands'; lands: number; troops: number }
  | { type: 'world' };
export type WorldMove =
  | { type: 'trade' | 'endAttack' | 'endTurn' | 'rematch' }
  | { type: 'place'; land: LandId; count: number }
  /** `all` kämpft bis zur Entscheidung. */
  | { type: 'attack'; from: LandId; to: LandId; all: boolean }
  | { type: 'occupy'; count: number }
  | { type: 'move'; from: LandId; to: LandId; count: number };

export interface WorldView {
  phase: 'place' | 'attack' | 'occupy' | 'move' | 'done';
  /** Reihenfolge am Tisch. Der Platz bestimmt Farbe und Form der Spielsteine. */
  seats: { id: string; lands: number; troops: number; cards: number; out: boolean }[];
  /** `seat` null heißt neutral. */
  lands: Record<LandId, { seat: number | null; troops: number }>;
  turn: string | null;
  toPlace: number;
  occupy: { from: LandId; to: LandId; min: number; max: number } | null;
  battle: { from: LandId; to: LandId; attack: number[]; defend: number[]; conquered: boolean } | null;
  /** Eigene Karten, für andere nur als Anzahl in `seats`. */
  cards: CardSign[];
  /** Truppen für den nächsten Kartentausch, falls er möglich ist. */
  tradeFor: number | null;
  mustTrade: boolean;
  mission: Mission | null;
  result: { winner: string | null; reason: 'mission' | 'left' | 'last'; mission: Mission | null } | null;
}

export type LinesMove = { type: 'place'; at: number } | { type: 'resign' | 'rematch' };
/** Vier gewinnt und Tic-Tac-Toe. */
export interface LinesView {
  first: string;
  second: string;
  cols: number;
  rows: number;
  /** 0 gehört `first`, 1 gehört `second`. Zeile für Zeile von oben. */
  cells: (0 | 1 | null)[];
  turn: string | null;
  last: number | null;
  /** Felder der Gewinnreihe. */
  line: number[] | null;
  score: Record<string, number>;
  result: BoardResult | null;
}

/** Großbuchstaben sind Damen. */
export type DraughtsMan = 'w' | 'W' | 'b' | 'B';
export type CheckersMove = { type: 'move'; from: number; to: number } | { type: 'resign' | 'offerDraw' | 'acceptDraw' | 'rematch' };
export interface CheckersView {
  white: string;
  black: string;
  /** 64 Felder ab oben links. Weiß steht unten. */
  board: (DraughtsMan | null)[];
  turn: string | null;
  /** Nur für die Person am Zug. */
  legal: Record<number, number[]>;
  chain: number | null;
  mustJump: boolean;
  last: { from: number; to: number } | null;
  drawOffer: string | null;
  result: BoardResult | null;
}

export type ShipsMove =
  | { type: 'ready'; ships: Ship[] }
  | { type: 'shoot'; at: number }
  | { type: 'shuffle' | 'resign' | 'rematch' };
interface SeaView {
  id: string;
  ready: boolean;
  /** Beschossene Felder, auch das sichere Wasser um versenkte Schiffe. */
  shots: number[];
  hits: number[];
  sunk: Ship[];
  /** Fremde Schiffe sind bis zum Ende `null`. */
  ships: Ship[] | null;
}
export interface ShipsView {
  phase: 'place' | 'shoot' | 'done';
  seas: [SeaView, SeaView];
  turn: string | null;
  last: { by: string; at: number; hit: boolean; sunk: number | null } | null;
  result: BoardResult | null;
}

export const CODE_COLORS = 6;
export const CODE_TRIES = 10;
export type CodeMove = { type: 'guess'; colors: number[] } | { type: 'next' };
export interface CodeView {
  phase: 'play' | 'done';
  round: number;
  length: number;
  /** Erst am Ende. */
  secret: number[] | null;
  winners: string[];
  seats: {
    id: string;
    tries: number[][] | null;
    /** Richtig am Platz, richtige Farbe am falschen Platz. */
    marks: [number, number][];
    finished: boolean;
    solved: boolean;
    wins: number;
  }[];
}

export const FIVES = [
  'ones',
  'twos',
  'threes',
  'fours',
  'fives',
  'sixes',
  'threeKind',
  'fourKind',
  'fullHouse',
  'smallRun',
  'largeRun',
  'fiveKind',
  'chance',
] as const;
export type FivesKind = (typeof FIVES)[number];
export type FivesMove = { type: 'roll'; keep: boolean[] } | { type: 'write'; kind: FivesKind } | { type: 'next' };
export interface FivesView {
  phase: 'play' | 'done';
  round: number;
  seats: { id: string; card: Partial<Record<FivesKind, number>>; extra: number; upper: number; bonus: number; total: number }[];
  turn: string | null;
  /** Leer, solange in diesem Zug noch nicht gewürfelt wurde. */
  dice: number[];
  kept: boolean[];
  rolls: number;
  /** So oft darf die Person am Zug noch würfeln. */
  left: number;
  /** Punkte der freien Felder, nur für die Person am Zug. */
  options: Partial<Record<FivesKind, number>>;
  last: { id: string; kind: FivesKind; points: number } | null;
  winners: string[];
}

export interface RouletteView extends BetView {
  /** Erst da, wenn niemand mehr setzen kann. */
  number: number | null;
  /** Die letzten Zahlen, die neueste zuerst. */
  history: number[];
}

/** Alle spielen gleichzeitig für sich. Von anderen sieht man Einsatz und Gewinn. */
export interface SoloView<V> {
  seats: {
    id: string;
    stake: number;
    /** Die Drehung läuft noch, der Gewinn ist noch geheim. */
    busy: boolean;
    /** Was die Person gerade mitnehmen könnte. */
    worth: number;
    /** Letzte Auszahlung. `count` wächst mit jeder, auch mit einer leeren. */
    paid: number;
    count: number;
  }[];
  mine: ({ n: number; stake: number; busy: boolean; /** Der Einsatz lässt sich gerade nicht ändern. */ fixed: boolean } & V) | null;
  step: number;
}
export interface GemsMine {
  round: SlotRound | null;
}
export interface RingsMine {
  /** Volle Felder je Ring, von innen nach außen. */
  filled: number[];
  sign: RingSign | null;
  /** Dieser Ring wurde gerade voll und hat gezahlt. */
  full: number | null;
}
export interface PegsMine {
  risk: PegRisk;
  /** Der Weg jeder Kugel, siehe `pegSlot`. */
  balls: number[];
}
export interface ChickenMine {
  level: RoadLevel;
  lane: number;
  phase: 'ready' | 'run' | 'hit' | 'home';
}

export type CluesOwner = 0 | 1 | 'neutral' | 'bomb';
export type CluesMove =
  | { type: 'join'; team: 0 | 1; spy: boolean }
  | { type: 'shuffle' | 'begin' | 'pass' | 'next' }
  | { type: 'clue'; word: string; count: number }
  | { type: 'guess'; at: number }
  /** Vorauswahl, die alle sehen. */
  | { type: 'mark'; at: number | null };
export interface CluesView {
  phase: 'teams' | 'clue' | 'guess' | 'done';
  round: number;
  language: WordLanguage;
  leader: string | null;
  /** `spy` kennt den Plan und gibt die Hinweise. */
  teams: { id: string; team: 0 | 1; spy: boolean }[];
  /** `owner` ist nur für aufgedeckte Wörter da, für `spy` und am Ende für alle. */
  cards: { word: string; open: boolean; owner: CluesOwner | null }[];
  /** Welches Wort wer vom ratenden Team gerade im Auge hat. */
  marks: Record<string, number>;
  turn: 0 | 1 | null;
  clue: { word: string; count: number } | null;
  left: number;
  mayPass: boolean;
  remaining: [number, number];
  log: { team: 0 | 1; word: string; count: number }[];
  last: number | null;
  winner: 0 | 1 | null;
  reason: 'words' | 'bomb' | 'left' | null;
  mayBegin: boolean;
}

export type ImpostorMove =
  | { type: 'hint'; word: string }
  | { type: 'vote'; id: string }
  | { type: 'call'; vote: boolean }
  | { type: 'guess'; word: string }
  | { type: 'next' };
export interface ImpostorView {
  /** `call`: Alle entscheiden, ob sie jetzt abstimmen. */
  phase: 'hints' | 'call' | 'vote' | 'guess' | 'done';
  round: number;
  /** Die wievielte Runde mit Hinweisen. */
  lap: number;
  language: WordLanguage;
  category: WordCategory;
  /** Fehlt dem Impostor und allen, die nicht mitspielen. */
  word: string | null;
  youAre: 'impostor' | 'group' | null;
  seats: { id: string; hints: string[]; voted: boolean; vote: string | null; points: number }[];
  turn: string | null;
  /** Was der Impostor nach dem Erwischen geschrieben hat, erst am Ende. */
  guess: string | null;
  impostor: string | null;
  result: 'found' | 'guessed' | 'escaped' | 'left' | null;
}

export type WolvesMove =
  | { type: 'sleep' | 'peek' | 'next' }
  | { type: 'pick' | 'shoot'; id: string }
  | { type: 'love'; ids: [string, string] }
  | { type: 'brew'; heal: boolean; poison: string | null }
  | { type: 'vote'; id: string | null };
export interface WolvesView {
  phase: 'night' | 'witch' | 'hunter' | 'day' | 'dusk' | 'done';
  round: number;
  day: number;
  leader: string | null;
  extras: WolfExtra[];
  /** Zahl der Werwölfe zu Beginn. */
  wolves: number;
  /** `role` ist nur da, wenn die Person sie kennen darf. */
  seats: { id: string; alive: boolean; role: WolfRole | null; voted: boolean; vote: string | null }[];
  me: {
    role: WolfRole;
    alive: boolean;
    lover: string | null;
    acted: boolean;
    /** Wen die Werwölfe gerade meinen. */
    picks: Record<string, string>;
    seen: { id: string; role: WolfRole }[];
    /** Zwei Namen, einer davon ist ein Werwolf. */
    peek: string[] | null;
    lastGuarded: string | null;
    heal: boolean;
    poison: boolean;
    victim: string | null;
    vote: string | null;
    voted: boolean;
  } | null;
  /** Wer gerade gestorben ist. */
  news: string[];
  turn: string | null;
  result: 'village' | 'wolves' | 'lovers' | 'nobody' | null;
}

/** `_` ist eine Lücke. */
export interface BlanksCard {
  kind: 'answer' | 'question';
  text: string;
}
export type BlanksMove =
  | { type: 'write'; kind: BlanksCard['kind']; text: string }
  | { type: 'erase' | 'choose'; at: number }
  | { type: 'play'; cards: number[] }
  | { type: 'begin' | 'next' };
export interface BlanksView {
  phase: 'write' | 'answer' | 'judge' | 'result' | 'done';
  round: number;
  goal: number;
  leader: string | null;
  /** Wählt in dieser Runde die beste Antwort. */
  judge: string | null;
  question: string | null;
  hand: string[];
  played: string[] | null;
  /** Nur die eigenen selbst geschriebenen Karten. */
  written: BlanksCard[];
  seats: { id: string; points: number; ready: boolean; written: number }[];
  /** Erst da, wenn alle gelegt haben. `by` bleibt bis zur Wahl leer. */
  answers: { cards: string[]; by: string | null; won: boolean }[];
  winner: string | null;
  mayBegin: boolean;
}

/** Züge, die jedes Zweierspiel am Brett kennt. */
export type DuelTalk = { type: 'resign' | 'offerDraw' | 'acceptDraw' | 'rematch' };
export type DuelColor = 'white' | 'black';
export interface DuelView {
  white: string;
  black: string;
  turn: string | null;
  drawOffer: string | null;
  result: BoardResult | null;
}

export type MillMove = DuelTalk | { type: 'place'; at: number } | { type: 'take'; at: number } | { type: 'move'; from: number; to: number };
export interface MillView extends DuelView {
  /** Feld 0 bis 23, siehe `millSpot`. */
  cells: (DuelColor | null)[];
  /** Steine, die noch nicht auf dem Brett sind. */
  hand: Record<DuelColor, number>;
  phase: 'place' | 'move' | 'take';
  /** Felder zum Setzen oder Wegnehmen, nur für die Person am Zug. */
  spots: number[];
  legal: Record<number, number[]>;
  last: { from: number | null; to: number } | null;
}

/** General, Berater, Elefant, Pferd, Wagen, Kanone, Soldat. */
export type XiangqiRole = 'k' | 'a' | 'e' | 'h' | 'r' | 'c' | 's';
export type XiangqiMove = DuelTalk | { type: 'move'; from: number; to: number };
/** Rot (`white`) beginnt und steht unten. */
export interface XiangqiView extends DuelView {
  /** 9 × 10 Punkte, zeilenweise von oben. */
  board: ({ color: DuelColor; role: XiangqiRole } | null)[];
  legal: Record<number, number[]>;
  last: { from: number; to: number } | null;
  check: boolean;
}

export const LANTERN_SIZE = 7;
export type LanternMove = DuelTalk | { type: 'move'; from: number; to: number };
/** Laternenlauf. Hell (`white`) beginnt und steht unten. */
export interface LanternView extends DuelView {
  /** 7 × 7 Felder, zeilenweise von oben. */
  board: ({ color: DuelColor; lantern: boolean } | null)[];
  /** Zahl jedes Feldes, 1 bis 3. So weit geht ein Bote, der darauf steht. */
  steps: number[];
  legal: Record<number, number[]>;
  last: { from: number; to: number } | null;
  /** Die Laterne der Person am Zug kann gleich geschlagen werden. */
  danger: boolean;
}

export type HalmaMove = { type: 'move'; from: number; to: number } | { type: 'next' };
export interface HalmaView {
  phase: 'play' | 'done';
  round: number;
  /** `corner` 0 ist oben, dann im Uhrzeigersinn. `home` zählt Steine im Ziel. */
  seats: { id: string; corner: number; home: number }[];
  /** Platznummer pro Feld, siehe `HALMA_CELLS`. */
  cells: (number | null)[];
  turn: string | null;
  legal: Record<number, number[]>;
  /** Alle Felder des letzten Zugs in Reihenfolge. */
  path: number[];
  winner: string | null;
}

export type LudoMove = { type: 'roll' } | { type: 'next' } | { type: 'move'; piece: number };
export interface LudoView {
  phase: 'play' | 'done';
  round: number;
  /** Figuren: -1 zu Hause, 0 bis 39 ab dem eigenen Startfeld, 40 bis 43 im Ziel. */
  seats: { id: string; corner: number; pieces: number[] }[];
  turn: string | null;
  /** Gewürfelt, noch nicht gezogen. */
  die: number | null;
  options: number[];
  /** Zählt jeden Wurf, damit gleiche Zahlen neu ausrollen. */
  rolls: number;
  last: { id: string; die: number; hit: string | null; stuck: boolean } | null;
  winner: string | null;
}

export type PairsMove = { type: 'flip'; at: number } | { type: 'next' };
export interface PairsView {
  phase: 'play' | 'done';
  round: number;
  /** Motiv nur bei offenen und gefundenen Karten. */
  cards: { motif: number | null; owner: string | null }[];
  /** Gerade aufgedeckt, noch nicht entschieden oder kein Paar. */
  open: number[];
  seats: { id: string; pairs: number }[];
  turn: string | null;
  found: { id: string; count: number } | null;
  winners: string[];
}

/** Ein Strich: Farbe, Breite, dann x und y im Wechsel (0 bis 1000 breit, 0 bis 750 hoch). */
export interface Stroke {
  /** Nummer des Stifts oder `SKETCH_OWN` plus 0xRRGGBB. */
  c: number;
  w: number;
  p: number[];
  /** Füllt die Fläche um den einen Punkt, statt zu zeichnen. */
  f?: true;
}
export type SketchMove =
  | { type: 'pick'; choice: number }
  | { type: 'ink'; fresh: boolean; stroke: Stroke }
  | { type: 'undo' }
  | { type: 'clear' }
  | { type: 'next' }
  | { type: 'guess'; text: string };
export interface SketchView {
  phase: 'pick' | 'draw' | 'reveal' | 'done';
  round: number;
  rounds: number;
  language: WordLanguage;
  drawer: string | null;
  /** Nur für die zeichnende Person beim Aussuchen. */
  choices: string[] | null;
  /** Ganz nur für alle, die es wissen dürfen, sonst mit `_` für jeden fehlenden Buchstaben. */
  word: string | null;
  known: boolean;
  until: number;
  ink: Stroke[];
  seats: { id: string; points: number; gained: number; solved: boolean }[];
  chat: { n: number; id: string; text: string | null }[];
  /** Der eigene letzte Tipp war fast richtig. */
  close: boolean;
  winners: string[];
}

/** Ein Glied einer Kette: ein Satz, ein Stück Geschichte oder eine Zeichnung. */
export interface ChainPart {
  by: string;
  text: string | null;
  ink: Stroke[] | null;
}
/** Kritzelpost und Fortsetzung folgt: Alle arbeiten gleichzeitig, jede Kette wandert weiter. */
export type ChainMove =
  | { type: 'ink'; fresh: boolean; stroke: Stroke }
  | { type: 'undo' }
  | { type: 'clear' }
  | { type: 'draft'; text: string }
  | { type: 'ready'; text: string }
  | { type: 'look'; chain: number }
  | { type: 'next' };
export interface ChainView {
  phase: 'make' | 'show' | 'done';
  step: number;
  steps: number;
  until: number | null;
  /** Der Host. Nur er blättert am Ende weiter. */
  leader: string | null;
  language: WordLanguage;
  /** Was diese Person gerade tun soll. */
  task: 'text' | 'draw' | null;
  /** Das letzte Glied der eigenen Kette, ohne Namen. `null`: Man fängt an. */
  prompt: Omit<ChainPart, 'by'> | null;
  /** Ein Vorschlag für den ersten Satz. */
  idea: string | null;
  /** Der eigene Stand, damit er ein Neuladen übersteht. */
  text: string;
  ink: Stroke[];
  seats: { id: string; ready: boolean }[];
  /** Am Ende: eine Kette, so weit sie schon aufgedeckt ist. */
  album: { owner: string; index: number; of: number; parts: ChainPart[]; more: boolean } | null;
  /** Erst wenn alles aufgedeckt ist: wer jede Kette begonnen hat. */
  owners: string[];
}

export type CityMove =
  | { type: 'draft' | 'finish'; answers: string[] }
  | { type: 'doubt'; id: string; category: number }
  | { type: 'next' };
export interface CityView {
  phase: 'write' | 'check' | 'done';
  round: number;
  rounds: number;
  letter: string;
  categories: string[];
  until: number | null;
  leader: string | null;
  mine: string[] | null;
  seats: { id: string; points: number; ready: boolean }[];
  /** Erst beim Vergleichen da, in der Reihenfolge der Plätze. */
  sheets: { id: string; answers: { text: string; points: number; doubts: number; mine: boolean }[] }[];
  winners: string[];
}

export type QuizMove = { type: 'pick'; choice: number } | { type: 'next' };
export interface QuizView {
  phase: 'ask' | 'reveal' | 'done';
  round: number;
  rounds: number;
  until: number | null;
  leader: string | null;
  /** Genau eines von beiden: die Frage oder die Kennung der Flagge für `/api/flag`. */
  question: string | null;
  image: string | null;
  /** Antworten, beim Flaggenquiz die Kennungen der Länder. */
  choices: string[];
  /** Erst nach der Auflösung. */
  truth: number | null;
  pick: number | null;
  seats: { id: string; points: number; right: number; gained: number; ready: boolean; pick: number | null }[];
  winners: string[];
}
export type BluffMove = { type: 'lie'; text: string } | { type: 'pick'; choice: number } | { type: 'next' };
export interface BluffView {
  phase: 'write' | 'pick' | 'reveal' | 'done';
  round: number;
  rounds: number;
  question: string;
  until: number | null;
  leader: string | null;
  lie: string | null;
  /** Die eigene Eingabe war die richtige Antwort. */
  knew: boolean;
  pick: number | null;
  seats: { id: string; points: number; gained: number; ready: boolean }[];
  /** Was stimmt und von wem etwas kommt, steht erst bei der Auflösung darin. */
  choices: { text: string; own: boolean; truth: boolean | null; by: string[]; picked: string[] }[];
  winners: string[];
}

export type MemesMove = { type: 'caption'; text: string } | { type: 'vote'; value: 0 | 1 | 2 } | { type: 'next' };
/** Ein fertiges Meme mit 0 bis 100 Punkten. */
export interface Meme {
  by: string;
  photo: string;
  text: string;
  score: number;
}
export interface MemesView {
  phase: 'collect' | 'write' | 'vote' | 'show' | 'scores' | 'done';
  round: number;
  rounds: number;
  until: number | null;
  leader: string | null;
  /** Die eigenen hochgeladenen Bilder. */
  photos: string[];
  total: number;
  needed: number;
  /** Die Vorlagen aus dem Netz fehlen gerade, darum eigene Bilder. */
  missing: boolean;
  task: { photo: string; text: string | null } | null;
  /** Von wem es ist, steht erst nach der Bewertung darin. */
  meme: { photo: string; text: string; own: boolean; by: string | null; score: number | null } | null;
  at: number;
  of: number;
  vote: number | null;
  /** Nach einer Runde die Memes der Runde, am Ende alle, das beste zuerst. */
  made: Meme[];
  seats: { id: string; points: number; gained: number; photos: number; ready: boolean }[];
  winners: string[];
}

export type WhoamiMove =
  | { type: 'write' | 'ask' | 'guess'; text: string }
  | { type: 'answer'; yes: boolean }
  | { type: 'next' };
export interface WhoamiView {
  phase: 'write' | 'play' | 'done';
  round: number;
  /** Für wen man einen Namen ausdenkt. */
  target: string | null;
  written: string | null;
  /** Der eigene Name fehlt, bis er erraten ist. */
  seats: { id: string; name: string | null; ready: boolean; place: number | null; asked: number }[];
  turn: string | null;
  question: { kind: 'ask' | 'guess'; text: string; answers: Record<string, boolean> } | null;
  mayAnswer: boolean;
  /** Die eigenen Fragen bisher. */
  notes: { text: string; yes: boolean }[];
  last: { id: string; kind: 'ask' | 'guess'; text: string; yes: boolean } | null;
}

export type FortuneMove = { type: 'spin' } | { type: 'drop' } | { type: 'entries'; entries: string[] };
export interface FortuneView {
  entries: string[];
  spins: number;
  /** Feld, auf dem das Rad steht oder stehen wird. `shift` ist die Lage im Feld von 0 bis 1. */
  result: { index: number; shift: number; by: string } | null;
  before: { index: number; shift: number } | null;
  until: number;
  leader: string | null;
}

export interface BeanCard {
  id: number;
  kind: number;
}
export type BeansMove =
  | { type: 'plant'; card: number; field: number }
  | { type: 'harvest'; field: number }
  | { type: 'buy' | 'flip' | 'withdraw' | 'finish' }
  | { type: 'offer'; give: number[]; want: number[] }
  | { type: 'accept'; offer: number }
  | { type: 'next' };
export interface BeansView {
  phase: 'plant' | 'trade' | 'lay' | 'done';
  round: number;
  turn: string | null;
  planted: number;
  kinds: number;
  price: number;
  duel: boolean;
  deck: number;
  /** So oft wird der Stapel noch leer, bis das Spiel endet. */
  left: number;
  open: BeanCard[];
  seats: { id: string; coins: number; cards: number; fields: ({ kind: number; count: number } | null)[]; pending: number[] }[];
  hand: BeanCard[];
  pending: BeanCard[];
  offers: { id: number; from: string; give: number[]; want: number[]; forYou: boolean; possible: boolean }[];
  last: { id: string; kind: number; count: number; coins: number } | null;
  winners: string[];
}

export interface StreetsDeal {
  cash: number;
  lots: number[];
}
export type StreetsMove =
  | { type: 'roll' | 'bail' | 'buy' | 'pass' | 'finish' | 'bankrupt' }
  | { type: 'next' }
  | { type: 'build' | 'sell' | 'pledge' | 'redeem'; at: number }
  | { type: 'bid'; amount: number }
  | { type: 'offer'; to: string; give: StreetsDeal; want: StreetsDeal }
  | { type: 'accept'; offer: number }
  | { type: 'decline'; offer: number };
export interface StreetsView {
  phase: 'roll' | 'buy' | 'auction' | 'debt' | 'end' | 'done';
  round: number;
  /** 0 heißt ohne Ende nach Runden. */
  limit: number;
  turn: string | null;
  seats: { id: string; token: number; cash: number; at: number; jail: number; out: boolean; worth: number; bid: boolean }[];
  deeds: { at: number; owner: string; houses: number; pledged: boolean }[];
  dice: [number, number] | null;
  rolls: number;
  again: boolean;
  debt: { to: string | null; amount: number } | null;
  yourBid: number | null;
  offers: { id: number; from: string; to: string; give: StreetsDeal; want: StreetsDeal }[];
  /** Was zuletzt passiert ist, der Reihe nach. */
  log: {
    n: number;
    id: string;
    type: 'start' | 'tax' | 'rent' | 'event' | 'jail' | 'bought' | 'won' | 'unsold' | 'deal' | 'bankrupt';
    amount?: number;
    to?: string;
    at?: number;
    event?: number;
  }[];
  winners: string[];
}

/** Nebelpfad. */
export type MistMove =
  | { type: 'hero'; name: string; role: MistRoleId; stats: StatValues }
  /** Übernimmt einen wartenden Helden. */
  | { type: 'take'; id: string }
  | { type: 'walk'; at: number }
  | { type: 'attack' | 'skill' | 'help'; id: string }
  | { type: 'roll' }
  | { type: 'end' }
  // Ab hier nur die Leitung.
  | { type: 'check'; stat: Stat; need: number; who: string | null }
  | { type: 'close' | 'fight' | 'stop' | 'rest' }
  | { type: 'open'; zone: number }
  | { type: 'place'; place: MistPlaceId }
  /** `null`: frei erzählen. */
  | { type: 'tale'; tale: MistTaleId | null }
  | { type: 'scene'; scene: number }
  | { type: 'load'; save: MistSave }
  | { type: 'foe'; foe: MistFoeId; at: number }
  | { type: 'put'; id: string; at: number }
  | { type: 'remove'; id: string }
  | { type: 'life'; id: string; by: 1 | -1 };

export interface MistCheck {
  stat: Stat;
  need: number;
  rolls: { id: string; dice: [number, number] | null; plus: number; good: boolean }[];
}
/** Ein Angriff auf eine Figur. Helden haben einen Namen, Gegner eine Art. */
export interface MistStrike {
  id: string;
  name: string | null;
  foe: MistFoeId | null;
  at: number;
  dice: [number, number];
  plus: number;
  need: number;
  damage: number;
  fell: boolean;
}
export interface MistUnit {
  id: string;
  at: number;
  life: number;
  max: number;
  guard: number;
  burns: boolean;
  warded: boolean;
  foe: MistFoeId | null;
  hero: { name: string; role: MistRoleId; stats: StatValues; uses: number } | null;
}
/** Eine Szene des Abenteuers. Nur die Leitung bekommt sie. */
export interface MistSceneView {
  tale: MistTaleId;
  /** Ab 0. */
  at: number;
  of: number;
  title: string;
  read: string;
  notes: readonly string[];
  checks: readonly { stat: Stat; need: number; what: string; good: string; bad: string }[];
}
export interface MistView {
  phase: 'free' | 'fight';
  lead: string;
  place: MistPlaceId;
  /** Aufgedeckte Teile der Karte. */
  open: number[];
  /** `null` liegt noch im Nebel. Die Leitung sieht alles. */
  tiles: (MistTile | null)[];
  seats: { id: string; ready: boolean }[];
  units: MistUnit[];
  /** Figur am Zug und wer sie führt. */
  turn: string | null;
  who: string | null;
  round: number;
  steps: number;
  acted: boolean;
  /** Was die Person, die schaut, gerade tun kann. */
  reach: number[];
  targets: string[];
  skill: string[];
  help: string[];
  check: MistCheck | null;
  last: {
    n: number;
    by: string;
    name: string | null;
    foe: MistFoeId | null;
    kind: 'attack' | 'skill' | 'help';
    strikes: MistStrike[];
    healed: { id: string; amount: number } | null;
  } | null;
  over: 'won' | 'lost' | 'stopped' | null;
  scene: MistSceneView | null;
  /** Helden, die jemand übernehmen kann. */
  waiting: (MistSavedHero & { id: string; max: number })[];
}

/** Was gerade jemand gesagt oder getan hat, für die Sprechblase. */
interface Said<W extends string> {
  id: string;
  what: W;
  n?: number;
}

export type WattenMove =
  | { type: 'rank'; rank: WattenRank }
  | { type: 'suit'; suit: WattenSuit }
  | { type: 'play'; card: WattenCard }
  | { type: 'raise' | 'accept' | 'fold' | 'next' };
export interface WattenView {
  /** `raise`: Jemand hat erhöht, `turn` muss antworten. `over`: Spiel vorbei, die Partie geht weiter. */
  phase: 'rank' | 'suit' | 'play' | 'raise' | 'over' | 'done';
  round: number;
  deal: number;
  step: number;
  goal: number;
  /** Zu dritt spielt Team 0 allein, und `points` gilt pro Person. */
  seats: { id: string; team: number; count: number; points: number }[];
  dealer: string;
  turn: string | null;
  /** Schlag und Trumpf. */
  rank: WattenRank | null;
  suit: WattenSuit | null;
  trick: { id: string; card: WattenCard }[];
  last: { cards: { id: string; card: WattenCard }[]; winner: string } | null;
  tricks: number[];
  worth: number;
  points: number[];
  hand: WattenCard[];
  legal: WattenCard[];
  mayRaise: boolean;
  mayFold: boolean;
  /** Gespannt: höchstens zwei Punkte vor dem Ziel. */
  tight: boolean[];
  result: { team: number; worth: number; reason: 'tricks' | 'fold' } | null;
  winners: string[];
  said: Said<'raise' | 'accept' | 'fold'> | null;
}

export type SkatMove =
  | { type: 'bid' | 'pass' | 'take' | 'next' }
  | { type: 'call'; game: SkatGame; push: string[]; schneider: boolean; schwarz: boolean; ouvert: boolean }
  | { type: 'play'; card: string };
export interface SkatView {
  /** `skat`: aufnehmen oder aus der Hand spielen. `push`: zwei Karten drücken und ansagen. */
  phase: 'bid' | 'skat' | 'push' | 'play' | 'over' | 'done';
  round: number;
  deal: number;
  deals: number;
  step: number;
  seats: { id: string; score: number; count: number; out: boolean; passed: boolean }[];
  dealer: string;
  turn: string | null;
  bid: number;
  /** Ein Gebot steht, `turn` hält oder passt. */
  asked: boolean;
  next: number | null;
  declarer: string | null;
  call: SkatCall | null;
  hand: string[];
  legal: string[];
  /** Offene Hand bei Ouvert. */
  shown: string[] | null;
  trick: { id: string; card: string }[];
  last: { cards: { id: string; card: string }[]; winner: string } | null;
  result: { won: boolean; over: boolean; worth: number; change: number; eyes: number; tricks: number; skat: string[] } | null;
  winners: string[];
  said: Said<'bid' | 'hold' | 'pass' | 'call'> | null;
}

export interface CanastaGroup {
  rank: string;
  cards: number[];
}
export type CanastaMove = { type: 'draw' | 'next' } | { type: 'discard'; card: number } | { type: 'meld' | 'take'; groups: CanastaGroup[] };
export interface CanastaView {
  phase: 'draw' | 'play' | 'over' | 'done';
  round: number;
  deal: number;
  step: number;
  goal: number;
  seats: { id: string; team: number; count: number }[];
  /** `opening`: So viel muss die erste Meldung zählen, 0 sobald ausgelegt ist. */
  teams: { points: number; melds: CanastaGroup[]; reds: number[]; opening: number }[];
  needed: number;
  dealer: string;
  turn: string | null;
  stock: number;
  pile: number;
  top: number | null;
  frozen: boolean;
  hand: number[];
  result: { cards: number; canastas: number; reds: number; out: number; left: number; total: number; outBy: string | null }[] | null;
  winners: string[];
  said: Said<'draw' | 'take' | 'canasta' | 'out'> | null;
}
