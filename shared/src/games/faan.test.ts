import { describe, expect, it } from 'vitest';
import type { Meld, Tile } from '../views.ts';
import { baseChips, scoreHand, shapes, type WinContext } from './faan.ts';

/** "m123 p55 we" wird zu einzelnen Ziegeln. */
const tiles = (text: string): Tile[] =>
  text.split(' ').flatMap((part) => ('mps'.includes(part[0]!) ? [...part.slice(1)].map((n) => part[0]! + n) : [part]));
const honors = (tile: Tile, n: number): string => Array(n).fill(tile).join(' ');
const pong = (tile: Tile): Meld => ({ type: 'pong', tiles: [tile, tile, tile] });

/** Neutrale Umstände: fremde Blume, offener Satz fehlt, Gewinn durch Abwurf. */
const score = (hand: string, more: Partial<WinContext> = {}) => {
  const all = tiles(hand);
  return scoreHand({
    tiles: all,
    melds: [],
    bonus: ['f4'],
    winning: all[0]!,
    selfDrawn: false,
    seatWind: 0,
    roundWind: 0,
    robbedKong: false,
    lastTile: false,
    kongReplacement: false,
    heavenly: false,
    earthly: false,
    ...more,
  });
};
const kinds = (hand: string, more: Partial<WinContext> = {}) =>
  Object.fromEntries((score(hand, more)?.items ?? []).map((i) => [i.kind, i.faan]));

describe('Zerlegung', () => {
  it('findet jede Aufteilung', () => {
    expect(shapes(tiles('m111222333 p55'))).toHaveLength(2);
    expect(shapes(tiles('m123 p456 s789 m456 p55'))).toHaveLength(1);
    expect(shapes(tiles('m124 p456 s789 m456 p55'))).toHaveLength(0);
    expect(shapes(tiles('m891 p456 s789 m456 p55'))).toHaveLength(0);
    expect(shapes(tiles('we ws ww p456 s789 m456 p55'))).toHaveLength(0);
  });
});

describe('Faan', () => {
  it('wertet eine reine Folgenhand', () => {
    expect(kinds('m123 p456 s789 m456 p55')).toEqual({ commonHand: 1, concealedHand: 1 });
    expect(kinds('m123 p456 s789 m456 p55', { selfDrawn: true, bonus: [] })).toEqual({
      commonHand: 1,
      concealedHand: 1,
      selfDrawn: 1,
      noFlowers: 1,
    });
  });

  it('wertet Farben und Ehrenziegel', () => {
    expect(kinds(`m123456789 m55 ${honors('ww', 3)}`)).toEqual({ mixedSuit: 3, concealedHand: 1 });
    expect(kinds('m123456789 m22 m345')).toEqual({ commonHand: 1, oneSuit: 7, concealedHand: 1 });
    expect(score(`${honors('we', 3)} ${honors('ws', 3)} ${honors('dr', 3)} ${honors('dg', 3)} dw dw`)?.items).toEqual([
      { kind: 'allHonors', faan: 10 },
    ]);
  });

  it('wertet Drachen und Winde', () => {
    const open = [pong('dr'), pong('dg')];
    expect(kinds('m123 p456 dw dw', { melds: open })).toEqual({ smallDragons: 3, dragon: 2 });
    expect(kinds('m123 p55', { melds: [...open, pong('dw')] })).toEqual({ greatDragons: 5, dragon: 3 });
    expect(kinds('m123 p55 m456', { melds: [pong('we'), pong('ws')] })).toEqual({ seatWind: 1, roundWind: 1 });
    expect(kinds('m123 p55 m456', { melds: [pong('we'), pong('ws')], seatWind: 1 })).toEqual({ seatWind: 1, roundWind: 1 });
    expect(kinds('m123 wn wn', { melds: ['we', 'ws', 'ww'].map(pong), seatWind: 3, roundWind: 3, bonus: ['f1'] })).toEqual({
      mixedSuit: 3,
      smallWinds: 6,
    });
    expect(kinds('m55', { melds: ['we', 'ws', 'ww', 'wn'].map(pong) })).toEqual({ greatWinds: 10 });
  });

  it('unterscheidet offene und verdeckte Drillinge', () => {
    const hand = 'm222 p444 s666 m888 p55';
    expect(kinds(hand)).toEqual({ allTriplets: 3, concealedHand: 1 });
    expect(kinds(hand, { selfDrawn: true })).toMatchObject({ concealedTriplets: 8 });
    expect(kinds(hand, { winning: 'p5' })).toMatchObject({ concealedTriplets: 8 });
    expect(kinds('p444 s666 m888 p55', { melds: [pong('m2')], selfDrawn: true })).toEqual({ allTriplets: 3, selfDrawn: 1 });
  });

  it('nimmt die teurere Zerlegung', () => {
    // Drei Folgen oder drei Drillinge
    expect(kinds('m111222333 p55', { melds: [pong('p7')] })).toMatchObject({ allTriplets: 3 });
  });

  it('kennt die Limithände', () => {
    const limit = (hand: string, more: Partial<WinContext> = {}) => score(hand, more)?.items;
    expect(limit('m19 p19 s19 we ws ww wn dr dg dw dw')).toEqual([{ kind: 'thirteenOrphans', faan: 10 }]);
    expect(limit('m11123456789995'.slice(0, 15))).toEqual([{ kind: 'nineGates', faan: 10 }]);
    expect(limit('m111999 p111999 s11')).toEqual([{ kind: 'allTerminals', faan: 10 }]);
    const kongs = ['m2', 'p4', 's6', 'dr'].map((t): Meld => ({ type: 'kong', tiles: [t, t, t, t] }));
    expect(limit('p55', { melds: kongs })).toEqual([{ kind: 'allKongs', faan: 10 }]);
    expect(limit('m123 p456 s789 m456 p55', { heavenly: true, selfDrawn: true })).toEqual([{ kind: 'heavenlyHand', faan: 10 }]);
    expect(score('m19 p19 s19 we ws ww wn dr dg dw m2')).toBeNull();
  });

  it('zählt Blumen', () => {
    const hand = 'm123 p456 s789 m456 p55';
    expect(kinds(hand, { bonus: ['f1', 'g1', 'g2'] })).toMatchObject({ ownFlower: 1 });
    expect(score(hand, { bonus: ['f1', 'g1', 'g2'] })?.faan).toBe(4);
    expect(kinds(hand, { bonus: ['f1', 'f2', 'f3', 'f4'] })).toMatchObject({ flowerSet: 2 });
  });
});

it('zahlt nach der vereinbarten Tabelle', () => {
  expect([3, 4, 5, 6, 7, 8, 9, 10, 17].map(baseChips)).toEqual([10, 20, 30, 40, 60, 80, 120, 160, 160]);
});
