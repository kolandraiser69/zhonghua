import type { FaanItem, FaanKind, Meld, Tile } from '../views.ts';
import { countKinds, indexOf, isNineGates, isThirteenOrphans, KINDS, shapes, sortTiles } from './faan.ts';
import { isSevenPairs } from './waits.ts';

export interface RiichiContext {
  /** Verdeckte Ziegel einschließlich Gewinnziegel. */
  tiles: Tile[];
  melds: Meld[];
  winning: Tile;
  selfDrawn: boolean;
  /** 0 Ost bis 3 Nord. */
  seatWind: number;
  roundWind: number;
  /** 2: im allerersten Zug angesagt. */
  riichi: 0 | 1 | 2;
  ippatsu: boolean;
  robbedKong: boolean;
  lastTile: boolean;
  kongReplacement: boolean;
  /** Fertig mit dem allerersten Ziegel, ohne dass jemand etwas genommen hat. */
  blessed: boolean;
  dora: Tile[];
  ura: Tile[];
  /** Ohne die Zahlen 2 bis 8: Nach der 1 kommt dort gleich die 9. */
  short?: boolean;
}
export interface RiichiScore {
  items: FaanItem[];
  /** Han. 0: fertig, aber ohne Yaku. */
  faan: number;
  fu: number;
}

interface Group {
  run: boolean;
  at: number;
  open: boolean;
  kong: boolean;
}

const honor = (i: number) => i >= 27;
const end = (i: number) => !honor(i) && (i % 9 === 0 || i % 9 === 8);
const outer = (i: number) => honor(i) || end(i);
const GREEN = ['s2', 's3', 's4', 's6', 's8', 'dg'].map(indexOf);
const YAKUMAN = 13;

/** Der Ziegel, den ein Dora-Anzeiger meint: der nächste in der Reihe. */
export function doraOf(shown: Tile, short = false): Tile {
  if (short && shown === 'm1') return 'm9';
  const i = indexOf(shown);
  if (!honor(i)) return KINDS[Math.floor(i / 9) * 9 + ((i % 9) + 1) % 9]!;
  if (i < 31) return KINDS[27 + ((i - 27 + 1) % 4)]!;
  return { dw: 'dg', dg: 'dr', dr: 'dw' }[shown as 'dw']!;
}

/** Grundpunkte aus Han und Fu. */
export function riichiBase(han: number, fu: number): number {
  if (han >= 13) return 8000;
  if (han >= 11) return 6000;
  if (han >= 8) return 4000;
  if (han >= 6) return 3000;
  return han >= 5 ? 2000 : Math.min(2000, fu * 2 ** (2 + han));
}

/** Zahlung in Chips, ein Chip pro 100 Punkte, auf volle Hunderter aufgerundet. */
export const riichiChips = (base: number, factor: number): number => Math.ceil((base * factor) / 100);

/** Beste Wertung der Hand. `null`, wenn sie nicht fertig ist. */
export function scoreRiichi(win: RiichiContext): RiichiScore | null {
  const closed = win.melds.every((m) => m.type === 'concealedKong');
  const found: RiichiScore[] = [];
  const yakuman = (kind: FaanKind) => found.push({ items: [{ kind, faan: YAKUMAN }], faan: YAKUMAN, fu: 0 });
  const common = luck(win, closed);
  const all = [...win.tiles, ...win.melds.flatMap((m) => m.tiles)];

  const add = (yaku: FaanItem[], fu: number) => {
    const sum = [...yaku, ...common].reduce((n, i) => n + i.faan, 0);
    const extra = sum > 0 ? bonus(win, all) : [];
    const items = [...yaku, ...common, ...extra];
    found.push({ items, faan: sum && items.reduce((n, i) => n + i.faan, 0), fu });
  };

  const split = shapes(win.tiles);
  const pairs = win.melds.length === 0 && isSevenPairs(win.tiles, false);
  const orphans = win.melds.length === 0 && isThirteenOrphans(win.tiles);
  if (split.length === 0 && !pairs && !orphans) return null;
  if (win.blessed) yakuman(win.seatWind === 0 ? 'tenhou' : 'chiihou');
  if (orphans) yakuman('kokushi');
  if (win.melds.length === 0 && isNineGates(win.tiles)) yakuman('chuuren');

  const kinds = all.map(indexOf);
  if (kinds.every(honor)) yakuman('tsuuiisou');
  if (kinds.every(end)) yakuman('chinroutou');
  if (kinds.every((i) => GREEN.includes(i))) yakuman('ryuuiisou');
  if (pairs) add([{ kind: 'chiitoitsu', faan: 2 }, ...suitYaku(kinds, closed)], 25);

  const winning = indexOf(win.winning);
  const melded = win.melds.map((m): Group => ({
    run: m.type === 'chow',
    at: indexOf(sortTiles(m.tiles)[0]!),
    open: m.type !== 'concealedKong',
    kong: m.tiles.length === 4,
  }));
  for (const shape of split) {
    // Der Gewinnziegel kann in mehreren Gruppen stecken, es zählt die teuerste Lesart.
    const places = [
      ...(shape.pair === winning ? [-1] : []),
      ...shape.sets.flatMap((s, i) => ((s.run ? winning >= s.at && winning <= s.at + 2 : winning === s.at) ? [i] : [])),
    ];
    for (const place of places) {
      const groups = [
        ...shape.sets.map((s, i): Group => ({ ...s, kong: false, open: !s.run && i === place && !win.selfDrawn })),
        ...melded,
      ];
      const triplets = groups.filter((g) => !g.run);
      const has = (tile: Tile) => triplets.some((g) => g.at === indexOf(tile));
      const winds = ['we', 'ws', 'ww', 'wn'].filter(has).length;
      const dragons = ['dr', 'dg', 'dw'].filter(has).length;
      const hidden = triplets.filter((g) => !g.open).length;
      const kongs = groups.filter((g) => g.kong).length;
      if (hidden === 4) yakuman('suuankou');
      if (dragons === 3) yakuman('daisangen');
      if (winds === 4) yakuman('daisuushii');
      if (winds === 3 && shape.pair >= 27 && shape.pair <= 30) yakuman('shousuushii');
      if (kongs === 4) yakuman('suukantsu');

      const yaku: FaanItem[] = suitYaku(kinds, closed);
      const give = (kind: FaanKind, faan: number) => yaku.push({ kind, faan });
      const pairFu =
        (shape.pair >= 31 ? 2 : 0) + (shape.pair === 27 + win.seatWind ? 2 : 0) + (shape.pair === 27 + win.roundWind ? 2 : 0);
      const run = place >= 0 && shape.sets[place]!.run ? shape.sets[place]!.at : null;
      const twoSided = run !== null && !(winning === run + 1 || (winning === run + 2 && run % 9 === 0) || (winning === run && run % 9 === 6));
      const pinfu = closed && win.melds.length === 0 && triplets.length === 0 && pairFu === 0 && twoSided;
      if (pinfu) give('pinfu', 1);
      const runs = groups.filter((g) => g.run).map((g) => g.at);
      if (closed) {
        const twins = [...new Set(runs)].reduce((n, at) => n + Math.floor(runs.filter((r) => r === at).length / 2), 0);
        if (twins === 2) give('ryanpeikou', 3);
        else if (twins === 1) give('iipeikou', 1);
      }
      if (runs.some((r) => r < 9 && runs.includes(r + 9) && runs.includes(r + 18))) give('sanshoku', closed ? 2 : 1);
      if (triplets.some((g) => g.at < 9 && triplets.some((x) => x.at === g.at + 9) && triplets.some((x) => x.at === g.at + 18))) give('sanshokudoukou', 2);
      if ([0, 9, 18].some((s) => [0, 3, 6].every((n) => runs.includes(s + n)))) give('ittsu', closed ? 2 : 1);
      if (triplets.length === 4) give('toitoi', 2);
      if (hidden === 3) give('sanankou', 2);
      if (kongs === 3) give('sankantsu', 2);
      if (dragons === 2 && shape.pair >= 31) give('shousangen', 2);
      if (dragons > 0) give('yakuhai', dragons);
      if (has(KINDS[27 + win.seatWind]!)) give('seatWind', 1);
      if (has(KINDS[27 + win.roundWind]!)) give('roundWind', 1);
      const touches = (g: Group) => (g.run ? g.at % 9 === 0 || g.at % 9 === 6 : outer(g.at));
      if (runs.length > 0 && outer(shape.pair) && groups.every(touches)) {
        if (kinds.some(honor)) give('chanta', closed ? 2 : 1);
        else give('junchan', closed ? 3 : 2);
      }

      const sets = triplets.reduce((n, g) => n + 2 * (g.open ? 1 : 2) * (outer(g.at) ? 2 : 1) * (g.kong ? 4 : 1), 0);
      const wait = place === -1 || (run !== null && !twoSided) ? 2 : 0;
      const raw = 20 + sets + pairFu + wait + (win.selfDrawn && !pinfu ? 2 : 0) + (closed && !win.selfDrawn ? 10 : 0);
      // Eine offene Hand ohne alles zählt trotzdem 30.
      add(yaku, pinfu && win.selfDrawn ? 20 : Math.max(30, Math.ceil(raw / 10) * 10));
    }
  }
  return found.reduce((best, next) => (rank(next) > rank(best) ? next : best));
}

const rank = (s: RiichiScore): number => (s.faan === 0 ? -1 : riichiBase(s.faan, s.fu) * 1000 + s.faan);

function suitYaku(kinds: number[], closed: boolean): FaanItem[] {
  const items: FaanItem[] = [];
  if (!kinds.some(outer)) items.push({ kind: 'tanyao', faan: 1 });
  if (kinds.every(outer)) items.push({ kind: 'honroutou', faan: 2 });
  const suits = new Set(kinds.filter((i) => !honor(i)).map((i) => Math.floor(i / 9)));
  if (suits.size === 1) {
    if (kinds.some(honor)) items.push({ kind: 'honitsu', faan: closed ? 3 : 2 });
    else items.push({ kind: 'chinitsu', faan: closed ? 6 : 5 });
  }
  return items;
}

function luck(win: RiichiContext, closed: boolean): FaanItem[] {
  const items: FaanItem[] = [];
  const add = (kind: FaanKind, faan = 1) => items.push({ kind, faan });
  if (win.riichi) add(win.riichi === 2 ? 'doubleRiichi' : 'riichi', win.riichi);
  if (win.riichi && win.ippatsu) add('ippatsu');
  if (closed && win.selfDrawn) add('tsumo');
  if (win.kongReplacement) add('rinshan');
  if (win.robbedKong) add('chankan');
  if (win.lastTile) add(win.selfDrawn ? 'haitei' : 'houtei');
  return items;
}

/** Dora zählen nur dazu, ein Yaku sind sie nicht. */
function bonus(win: RiichiContext, all: Tile[]): FaanItem[] {
  const counts = countKinds(all);
  const count = (shown: Tile[]) => shown.reduce((n, tile) => n + counts[indexOf(doraOf(tile, win.short))]!, 0);
  const items: FaanItem[] = [{ kind: 'dora', faan: count(win.dora) }, { kind: 'ura', faan: win.riichi ? count(win.ura) : 0 }];
  return items.filter((i) => i.faan > 0);
}
