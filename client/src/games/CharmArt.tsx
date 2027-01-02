import type { ReactNode } from 'react';
import type { FeverCharm } from 'shared';

const line = (color = 'var(--ink)', width = 2.4) => ({ fill: 'none', stroke: color, strokeWidth: width, strokeLinecap: 'round', strokeLinejoin: 'round' }) as const;
const RED = 'var(--red)';
const BLUE = 'var(--blue)';
const GREEN = 'var(--green)';
const GOLD = 'var(--yellow)';
const INK = 'var(--ink)';

/** Eigene Zeichnungen im Raster 48 × 48, flach in den Spielfarben. */
const ART: Record<FeverCharm, ReactNode> = {
  fan: <><path d="M24 42 4 20C14 6 34 6 44 20Z" fill={RED} /><path d="M24 42 12 13M24 42 19 10M24 42 29 10M24 42 36 13" {...line('var(--piece)', 1.8)} /><circle cx="24" cy="41" r="3.500" fill={GOLD} /></>,
  lantern: <><path d="M24 3V9M24 37V45" {...line(GOLD)} /><path d="M16 9H32V12H16ZM16 34H32V37H16Z" fill={GOLD} /><path d="M17 12H31C42 18 42 28 31 34H17C6 28 6 18 17 12Z" fill={RED} /><path d="M24 12V34M17 12C13 20 13 26 17 34M31 12C35 20 35 26 31 34" {...line('var(--piece)', 1.4)} /></>,
  ink: <><path d="M5 26H43L39 42H9Z" fill={INK} /><ellipse cx="24" cy="26" rx="19" ry="5" fill="var(--back)" /><path d="M40 5 24 25" {...line(GOLD, 4)} /><path d="M27 20 21 27 29 24Z" fill={INK} /></>,
  fish: <><path d="M4 16C12 7 24 8 31 16L40 9V23L31 16C24 24 12 25 4 16Z" fill={BLUE} /><path d="M44 33C36 24 24 25 17 33L8 26V40L17 33C24 41 36 42 44 33Z" fill={RED} /><path d="M11 15V15.100M37 32V32.100" {...line('var(--piece)', 3.4)} /></>,
  kite: <><path d="M28 3 43 17 25 31 13 14Z" fill={GREEN} /><path d="M28 3 25 31M43 17 13 14" {...line('var(--piece)', 1.8)} /><path d="M25 31C18 34 24 39 17 41 12 43 10 40 6 45" {...line(RED)} /></>,
  umbrella: <><path d="M24 8V38C24 44 16 44 16 38" {...line()} /><path d="M4 26C5 2 43 2 44 26 39 21 34 21 31 26 27 21 21 21 17 26 14 21 9 21 4 26Z" fill={BLUE} /></>,
  tripod: <><path d="M12 32 9 44M24 34V45M36 32 39 44" {...line(INK, 4)} /><path d="M7 17H41V24C41 36 7 36 7 24Z" fill={GREEN} /><path d="M12 17V8H17V17M31 17V8H36V17" {...line(INK, 3)} /><path d="M13 25H35" {...line('var(--piece)')} /></>,
  teapot: <><path d="M12 20H34C38 32 34 41 23 41S8 32 12 20Z" fill={BLUE} /><path d="M35 24 44 17 41 31 34 33" fill={BLUE} /><path d="M11 24C1 22 2 36 11 34" {...line(BLUE, 3.5)} /><path d="M14 17H32M23 13V13.100" {...line(INK, 4)} /></>,
  coin: <><circle cx="24" cy="24" r="19" fill={GOLD} stroke={INK} strokeWidth="1.600" /><path d="M18 18H30V30H18Z" fill="var(--piece)" stroke={INK} strokeWidth="1.600" /><path d="M24 9V12M24 36V39M9 24H12M36 24H39" {...line()} /></>,
  cat: <><path d="M10 46V20L9 7 18 12H28L37 7 36 20V46Z" fill="var(--piece)" stroke={INK} strokeWidth="1.800" /><path d="M36 30C45 26 46 16 41 11 38 8 34 12 37 16" {...line(INK, 3)} /><path d="M18 20V21M28 20V21M21 26H25" {...line()} /><path d="M11 31H35" {...line(RED, 4)} /><circle cx="23" cy="35" r="4" fill={GOLD} /></>,
  frog: <><path d="M5 40C5 22 13 14 24 14S43 22 43 40Z" fill={GREEN} /><circle cx="14" cy="14" r="6.500" fill={GREEN} /><circle cx="34" cy="14" r="6.500" fill={GREEN} /><path d="M14 13V14M34 13V14" {...line('var(--piece)', 4)} /><path d="M14 28C20 34 28 34 34 28" {...line('var(--piece)')} /></>,
  bell: <><path d="M9 36C14 32 12 8 24 8S34 32 39 36Z" fill={GOLD} stroke={INK} strokeWidth="1.600" /><path d="M24 4V8" {...line(INK, 4)} /><circle cx="24" cy="40" r="4" fill={INK} /></>,
  cup: <><path d="M10 6H38L34 32H14Z" fill={RED} /><path d="M12 14H36" {...line('var(--piece)')} /><rect x="6" y="33" width="12" height="12" rx="2.500" fill="var(--piece)" stroke={INK} strokeWidth="1.600" /><rect x="28" y="34" width="12" height="12" rx="2.500" fill="var(--piece)" stroke={INK} strokeWidth="1.600" /><path d="M12 39V39.100M32 38V38.100M36 42V42.100" {...line(INK, 3)} /></>,
  mask: <><path d="M8 7H40V23C40 36 33 44 24 44S8 36 8 23Z" fill="var(--piece)" stroke={INK} strokeWidth="1.800" /><path d="M8 7H24V44C15 44 8 36 8 23Z" fill={RED} /><path d="M14 20H19M29 20H34" {...line(INK, 3.5)} /><path d="M17 32C21 36 27 36 31 32" {...line(INK, 3)} /></>,
  abacus: <><rect x="5" y="8" width="38" height="33" rx="3" fill="none" stroke={INK} strokeWidth="3.500" /><path d="M5 19H43M14 8V41M24 8V41M34 8V41" {...line(INK, 1.6)} /><path d="M14 14V14.100M24 14V14.100M34 14V14.100" {...line(GOLD, 7)} /><path d="M14 26V26.100M24 34V34.100M34 26V26.100M14 34V34.100M34 34V34.100" {...line(RED, 7)} /></>,
  crane: <><path d="M3 20 24 27 45 9 32 34 20 36Z" fill={BLUE} /><path d="M24 27 20 36 14 24Z" fill={INK} /><path d="M20 36 8 42 6 38" {...line(BLUE, 3)} /></>,
  drum: <><path d="M6 15V33C6 43 42 43 42 33V15Z" fill={RED} /><ellipse cx="24" cy="15" rx="18" ry="7" fill="var(--piece)" stroke={INK} strokeWidth="1.600" /><path d="M10 28V28.100M18 31V31.100M30 31V31.100M38 28V28.100" {...line(GOLD, 4)} /><path d="M17 4 24 13M37 3 29 13" {...line(INK, 3)} /></>,
  mirror: <><circle cx="24" cy="19" r="16" fill={GOLD} /><circle cx="24" cy="19" r="11" fill="var(--piece)" stroke={INK} strokeWidth="1.400" /><path d="M24 35V45" {...line(GOLD, 6)} /><path d="M18 21 26 13M23 24 29 18" {...line(BLUE)} /></>,
  bamboo: <><path d="M16 45V4M32 45V12" {...line(GREEN, 7)} /><path d="M12 17H20M12 31H20M28 24H36M28 36H36" {...line('var(--piece)')} /><path d="M18 13C25 5 31 6 33 8 28 14 23 15 18 13ZM34 20C38 13 42 12 46 13 44 20 39 22 34 20Z" fill={GREEN} /></>,
  gourd: <><path d="M24 11C15 11 15 21 19 23 7 27 9 45 24 45S41 27 29 23C33 21 33 11 24 11Z" fill={GOLD} /><path d="M24 11V4L29 3" {...line(GREEN, 3.5)} /><path d="M17 23H31" {...line(RED, 3.5)} /></>,
  pouch: <><path d="M17 14C3 26 5 44 24 44S45 26 31 14Z" fill={BLUE} /><path d="M17 14 12 5 19 8 24 4 29 8 36 5 31 14Z" fill={BLUE} /><path d="M15 15H33" {...line(GOLD, 3.5)} /><path d="M24 15 20 25M24 15 29 24" {...line(GOLD)} /></>,
  seal: <><path d="M15 22C15 2 33 2 33 22V27H15Z" fill={GREEN} /><path d="M10 27H38V39H10Z" fill={INK} /><path d="M10 39H38V44H10Z" fill={RED} /></>,
  phoenix: <><path d="M24 20C12 18 6 10 4 4 14 5 22 8 24 15 26 8 34 5 44 4 42 10 36 18 24 20Z" fill={RED} /><path d="M24 14C30 20 30 27 24 31 18 27 18 20 24 14Z" fill={GOLD} /><path d="M24 30C23 37 17 41 12 45M24 30V46M24 30C25 37 31 41 36 45" {...line(RED, 3.5)} /></>,
  lion: <><path d="M24 4C38 4 45 14 43 26 41 39 33 45 24 45S7 39 5 26C3 14 10 4 24 4Z" fill={RED} /><path d="M12 24C12 14 18 11 24 11S36 14 36 24 32 39 24 39 12 34 12 24Z" fill={GOLD} /><path d="M18 21V22M30 21V22" {...line(INK, 4)} /><path d="M20 28H28L24 31ZM24 31V34M17 35H31" {...line()} /></>,
};
export const CharmArt = ({ charm }: { charm: FeverCharm }) => (
  <svg className="charmArt" viewBox="0 0 48 48" aria-hidden>
    {ART[charm]}
  </svg>
);
