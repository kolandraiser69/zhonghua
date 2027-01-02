import {
  Anchor, Asterisk, Barn, BookOpenText, Books, Cards, CastleTurret, City, Coins, Compass, Confetti, DiceFive, Engine, Fire, FlagBanner, Flask, Gear, Globe,
  GraduationCap, Hammer, HandCoins, HouseLine, Lightbulb, Mountains, Path, PenNib, Plant, Rows, Scroll, Shield, Stamp, Star, Storefront, Sun, Sword, Tent, Tipi, Tree, TreePalm, UsersThree, Waves, Wind,
  type Icon,
} from '@phosphor-icons/react';
import type { ReactNode } from 'react';
import type { ThreadBuilding, ThreadEra, ThreadFx, ThreadGood, ThreadInvention, ThreadPath, ThreadPeople, ThreadWonder } from 'shared';

export const GOOD_ICON: Record<ThreadGood, Icon> = { grain: Plant, folk: UsersThree, gold: Coins, idea: Lightbulb };
export const PATH_ICON: Record<ThreadPath, Icon> = { travel: Path, science: Flask, craft: Hammer, might: Sword };
/** Jeder Pfad, seine Ware und sein Gebäude tragen dieselbe Farbe. */
export const PATH_COLOR: Record<ThreadPath, string> = { travel: 'var(--green)', science: 'var(--blue)', craft: 'var(--yellow)', might: 'var(--red)' };
export const BUILDING_ICON: Record<ThreadBuilding, Icon> = { farm: Barn, school: GraduationCap, market: Storefront, home: HouseLine };
export const BUILDING_COLOR: Record<ThreadBuilding, string> = { farm: PATH_COLOR.travel, school: PATH_COLOR.science, market: PATH_COLOR.craft, home: PATH_COLOR.might };
const PER: Record<string, Icon> = { lands: FlagBanner, lines: Rows, inventions: Gear, finds: Compass };

/** Zeichen einer Wirkung. Punkte sind eine Zahl, damit man sie nie verwechselt. */
export function FxIcon({ fx, size = 16 }: { fx: ThreadFx; size?: number }) {
  const [what, arg] = fx;
  if (what === 'pts') return <b className="fxPoints">{arg}</b>;
  if (what === 'per') {
    const Sign = PER[arg]!;
    return (
      <span className="fxPer">
        <b className="fxPoints">{fx[2]}</b>
        <Sign size={size - 3} weight="bold" aria-hidden />
      </span>
    );
  }
  const Sign = what === 'build' ? BUILDING_ICON[arg] : what === 'roll' ? DiceFive : what === 'any' ? Asterisk : what === 'card' ? Cards : what === 'find' ? Compass : what === 'conquer' ? FlagBanner : what === 'invent' ? Gear : GOOD_ICON[what];
  return (
    <span className="fxSign">
      {typeof arg === 'number' && arg > 1 && <b>{arg}</b>}
      <Sign size={size} weight={what === 'roll' && arg === 0 ? 'regular' : 'bold'} aria-hidden />
    </span>
  );
}

export const PEOPLE_ICON: Record<ThreadPeople, Icon> = { river: Waves, star: Star, forest: Tree, forge: Fire, steppe: Tent, stone: CastleTurret, saga: BookOpenText, dune: Sun, island: TreePalm, mountain: Mountains };
export const ERA_ICON: Record<ThreadEra, Icon> = {
  harvest: Plant, rush: Coins, cradle: UsersThree, salon: Lightbulb, fair: HandCoins, voyage: Anchor, campaign: FlagBanner, atlas: Globe, academy: GraduationCap, guild: Hammer, parade: Shield, plans: City,
  patent: Stamp, peace: Wind, jubilee: Confetti, expo: Gear, roads: Path, print: Books, steam: Engine, levy: Sword, tinker: PenNib, settlers: Tipi, rebirth: DiceFive, saga: Scroll,
};
const signs = (body: string) => <path d={body} fill="none" stroke="currentColor" strokeWidth="1.900" strokeLinecap="round" strokeLinejoin="round" />;
/** Erfindungen, 24 × 24, eigene Zeichnungen. */
const INVENTIONS: Record<ThreadInvention, ReactNode> = {
  wheel: signs('M12 3a9 9 0 1 0 .01 0ZM12 10a2 2 0 1 0 .01 0ZM12 3v7M12 14v7M3 12h7M14 12h7'),
  plough: signs('M3 5c6 0 7 5 9 9l8-1M12 14l-2 6c-3 0-4-3-4-5ZM20 10v6'),
  coin: signs('M12 3a9 9 0 1 0 .01 0ZM9.500 9.500h5v5h-5Z'),
  letter: signs('M4 4c2-1.500 4 1.500 6 0v16c-2 1.500-4-1.500-6 0ZM14 6h6M14 10l6 3M17 10v9M14 19h6'),
  loom: signs('M4 3v18M20 3v18M2 6h20M8 6v9M12 6v9M16 6v9M4 15h16M7 18h10'),
  compass: signs('M12 3a9 9 0 1 0 .01 0ZM15.500 8.500 13.500 13.500 8.500 15.500 10.500 10.500Z'),
  clock: signs('M6 3h12M6 21h12M7 3c0 6 4 6 4 9s-4 3-4 9M17 3c0 6-4 6-4 9s4 3 4 9M10 18h4'),
  lens: signs('M10 4a6.500 6.500 0 1 0 .01 0ZM15 15l6 6M7.500 10c0-2 1-3 2.500-3'),
  press: signs('M4 3h16M6 3v18M18 3v18M4 21h16M12 3v7M8 10h8v3H8ZM7 17h10'),
  mill: signs('M9 21l1.500-9h3L15 21ZM12 10 5 4M12 10l7-6M12 10l-6 5M12 10l6 5'),
  kiln: signs('M4 20V12C4 6 8 4 12 4s8 2 8 8v8ZM9 20v-4c0-2 1.500-3 3-3s3 1 3 3v4'),
  crane: signs('M6 21V4h13M6 8l4-4M3 21h7M17 4v8M14.500 12h5v4h-5Z'),
  abacus: signs('M4 3h16v18H4ZM4 9h16M4 15h16M8 7v4M11 7v4M16 7v4M8 13v4M14 13v4M17 13v4'),
  fort: signs('M4 21V5h3v3h3V5h4v3h3V5h3v16ZM10 21v-5c0-2 4-2 4 0v5'),
  bridge: signs('M2 9h20M5 9v10M19 9v10M5 17c2-7 12-7 14 0M2 19h6M16 19h6'),
  canal: signs('M6 3v18M18 3v18M6 7c3 2 3-2 6 0s3 2 6 0M6 13c3 2 3-2 6 0s3 2 6 0M6 19c3 2 3-2 6 0s3 2 6 0'),
  engine: signs('M3 9h9v8H3ZM12 11h5l4 2v4h-9M6 9V4h3v5M6 17a2 2 0 1 0 .01 0ZM16 17a2 2 0 1 0 .01 0Z'),
  telegraph: signs('M12 3v18M6 7h12M7.500 7V4.500M16.500 7V4.500M8 12h8M3 21h18M2 9c3 2 5 0 4-2M22 9c-3 2-5 0-4-2'),
};
export const InventionSign = ({ id }: { id: ThreadInvention }) => (
  <svg className="inventSign" viewBox="0 0 24 24" aria-hidden>
    {INVENTIONS[id]}
  </svg>
);
/** Die zwölf Wunder, 24 × 24, eigene Zeichnungen. */
const WONDERS: Record<ThreadWonder, ReactNode> = {
  travel0: signs('M9 21V9h6v12M7 9h10M10 9V5h4v4M12 2v3M4 4l3 2M20 4l-3 2M6 21h12'),
  travel1: signs('M3 15h18l-3 5H6ZM12 15V3M12 4l7 8h-7M12 6l-6 6h6'),
  travel2: signs('M12 3a6 6 0 1 0 .01 0ZM6 9h12M12 3c-3 3-3 9 0 12 3-3 3-9 0-12M12 15v4M7 21h10'),
  science0: signs('M4 21h16M5 18h14M7 18V9M12 18V9M17 18V9M4 9h16L12 3Z'),
  science1: signs('M4 21h16M6 21v-7h12v7M6 14a6 6 0 0 1 12 0M12 8l6-5M16 2l3 3'),
  science2: signs('M12 12a1.500 1.500 0 1 0 .01 0M12 7c6 0 10 2 10 5s-4 5-10 5S2 15 2 12s4-5 10-5ZM8 3c3-1 7 3 9 8s2 9-1 10-7-3-9-8-2-9 1-10Z'),
  craft0: signs('M3 21h18M5 21V11h14v10M5 11l7-6 7 6M9 21v-5h6v5M12 5V2'),
  craft1: signs('M8 21h8l-1-15h-6ZM8.500 13h7M9 6h6M12 6V2M10 2h4M5 21h14'),
  craft2: signs('M12 2v5M9 21l3-14 3 14M7 21h10M10.500 14h3M9.800 17.500h4.400M5 5l2 2M19 5l-2 2'),
  might0: signs('M3 21h18M4 21V10h4v3h2v-3h4v3h2v-3h4v11M10 21v-4h4v4M12 10V4l5 2-5 2'),
  might1: signs('M5 21V8c0-7 14-7 14 0v13M9 21V12c0-4 6-4 6 0v9M3 21h18M5 8h14'),
  might2: signs('M12 3 3 21h18ZM12 3v18M7.500 12h9M5 17h14'),
};
export const WonderSign = ({ id }: { id: ThreadWonder }) => (
  <svg className="wonderSign" viewBox="0 0 24 24" aria-hidden>
    {WONDERS[id]}
  </svg>
);
