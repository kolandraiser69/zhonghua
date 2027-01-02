import {
  Anchor, Archive, Bank, Basket, Bathtub, BeerStein, Binoculars, Books, BoxingGlove, Bread, CastleTurret, Coffee, CookingPot, Crown, Door, Drop, Fire, Hammer, MaskHappy, Newspaper, Plant, Printer,
  ShieldChevron, Storefront, Tag, Vault, Wall, type Icon,
} from '@phosphor-icons/react';
import type { ReactNode } from 'react';
import { houseColor, houseCost, type PabloColor, type PabloHouse, type PabloRole } from 'shared';
import { useI18n } from '../i18n/index.ts';

const SIGNS: Record<PabloHouse, Icon> = {
  cafe: Coffee, theater: MaskHappy, palace: Crown, well: Drop, tea: Plant, bath: Bathtub, library: Books, kiosk: Newspaper, market: Basket, bakery: Bread, workshop: Hammer, harbor: Anchor,
  store: Storefront, guard: ShieldChevron, fire: Fire, arena: BoxingGlove, tower: CastleTurret, regulars: BeerStein, stone: Wall, lookout: Binoculars, vault: Vault, museum: Bank, press: Printer, flea: Tag,
  kitchen: CookingPot, archive: Archive, gate: Door,
};
const PAINT: Record<PabloColor, string> = { y: 'var(--yellow)', b: 'var(--blue)', g: 'var(--green)', r: 'var(--red)', s: 'var(--ink)' };
/** Jede Farbe hat ihre eigene Dachform, damit man sie nicht nur an der Farbe erkennt. */
const ROOFS: Record<PabloColor, string> = {
  y: 'M4 24C6 10 54 10 56 24Z',
  b: 'M4 24 30 6 56 24Z',
  g: 'M4 24V12H56V24Z',
  r: 'M4 24V8H14V14H25V8H35V14H46V8H56V24Z',
  s: 'M4 24C14 22 20 14 24 5H36C40 14 46 22 56 24Z',
};

/** Ein Haus: Dach in der Farbe der Straße, darunter das Zeichen und der Preis. */
export function House({ house }: { house: PabloHouse }) {
  const { t } = useI18n();
  const color = houseColor(house);
  const Sign = SIGNS[house];
  return (
    <svg className="pabloHouse" viewBox="0 0 60 78" role="img" aria-label={`${t(`pbHouse.${house}`)}, ${t(`pbColor.${color}`)}, ${houseCost(house)}`}>
      <path d={ROOFS[color]} fill={PAINT[color]} stroke="var(--edge)" strokeLinejoin="round" />
      <path d="M7 24H53V74H7Z" fill="var(--piece)" stroke="var(--edge)" />
      <Sign x="17" y="27" width="26" height="26" color="var(--ink)" aria-hidden />
      <text x="30" y="71" textAnchor="middle" fontSize="18" fontWeight="600" fill="var(--ink)">
        {houseCost(house)}
      </text>
    </svg>
  );
}

const line = { fill: 'none', stroke: 'var(--ink)', strokeWidth: 2.4, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const head = (body: string, more: ReactNode) => (
  <>
    <path d="M8 48C8 38 15 34 24 34S40 38 40 48Z" fill={body} />
    <path d="M15 21C15 31 19 36 24 36S33 31 33 21 30 11 24 11 15 13 15 21Z" fill="var(--piece)" stroke="var(--ink)" strokeWidth="1.400" />
    <path d="M20 24V25M28 24V25" {...line} />
    {more}
  </>
);
const ROLES: Record<PabloRole, ReactNode> = {
  shadow: head('var(--ink)', <path d="M10 38C8 18 12 5 24 4S40 18 38 38L33 32C35 22 31 13 24 13S13 22 15 32Z" fill="var(--ink)" stroke="var(--back)" />),
  thief: head('var(--back)', <><path d="M14 17C14 9 18 7 24 7S34 9 34 17L41 19 34 20H14Z" fill="var(--ink)" /><path d="M14 22H34V27H26L24 25 22 27H14Z" fill="var(--ink)" /><path d="M19 24.500H21M27 24.500H29" stroke="var(--piece)" strokeWidth="2" strokeLinecap="round" /></>),
  juggler: head('var(--red)', <><path d="M14 18C6 16 5 9 9 5 13 11 19 9 24 12 29 9 35 11 39 5 43 9 42 16 34 18 29 14 19 14 14 18Z" fill="var(--yellow)" stroke="var(--ink)" strokeWidth="1.200" /><circle cx="8" cy="5" r="2.800" fill="var(--red)" /><circle cx="40" cy="5" r="2.800" fill="var(--red)" /><path d="M19 29C22 32 26 32 29 29" {...line} /></>),
  patron: head('var(--yellow)', <><path d="M15 14C15 4 19 3 24 5 29 3 33 4 33 14Z" fill="var(--piece)" stroke="var(--ink)" strokeWidth="1.400" /><path d="M15 11H33V15H15Z" fill="var(--ink)" /><path d="M5 17C12 13 36 13 43 17 36 20 12 20 5 17Z" fill="var(--piece)" stroke="var(--ink)" strokeWidth="1.400" /><path d="M18 30C21 27 23 29 24 30 25 29 27 27 30 30" {...line} /></>),
  keeper: head('var(--blue)', <><circle cx="24" cy="6" r="5" fill="var(--ink)" /><path d="M13 22C12 12 17 8 24 8S36 12 35 22C32 15 28 14 24 14S16 15 13 22Z" fill="var(--ink)" /><path d="M20 30C22 32 26 32 28 30" {...line} /><path d="M18 36H30L28 48H20Z" fill="var(--piece)" /></>),
  trader: head('var(--green)', <><path d="M12 17C11 8 20 5 28 6 36 7 38 13 35 17 28 13 20 14 12 17Z" fill="var(--green)" stroke="var(--ink)" strokeWidth="1.200" /><path d="M15 28V29M33 28V29" stroke="var(--yellow)" strokeWidth="4" strokeLinecap="round" /><path d="M20 30H28" {...line} /></>),
  builder: head('var(--back)', <><path d="M13 17C13 8 18 5 24 5S35 8 35 17Z" fill="var(--yellow)" stroke="var(--ink)" strokeWidth="1.200" /><path d="M10 17H38V20H10Z" fill="var(--yellow)" stroke="var(--ink)" strokeWidth="1.200" /><path d="M24 5V16" stroke="var(--ink)" strokeWidth="1.400" /><path d="M20 30H28" {...line} /></>),
  wrecker: head('var(--red)', <><path d="M14 17C14 8 18 6 24 6S34 8 34 17Z" fill="var(--red)" stroke="var(--ink)" strokeWidth="1.200" /><path d="M13 15H35V19H13Z" fill="var(--piece)" stroke="var(--ink)" strokeWidth="1.200" /><path d="M15 27C16 40 32 40 33 27 30 30 27 29 24 29S18 30 15 27Z" fill="var(--ink)" /></>),
};
export const RoleFace = ({ role }: { role: PabloRole }) => (
  <svg className="pabloRole" viewBox="0 0 48 48" aria-hidden>
    {ROLES[role]}
  </svg>
);
export const HatSign = () => (
  <svg className="pabloHat" viewBox="3 1 42 21" aria-hidden>
    <path d="M15 14C15 4 19 3 24 5 29 3 33 4 33 14Z" fill="var(--piece)" stroke="var(--ink)" strokeWidth="1.800" />
    <path d="M15 11H33V15H15Z" fill="var(--ink)" />
    <path d="M5 17C12 13 36 13 43 17 36 21 12 21 5 17Z" fill="var(--piece)" stroke="var(--ink)" strokeWidth="1.800" />
  </svg>
);
