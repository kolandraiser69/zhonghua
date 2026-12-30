import { Avatar as Drawing, Style } from '@dicebear/core/lite';
import jonna from '@dicebear/styles/jonna.json';

const style = new Style(jonna);
const DIGITS = '0123456789abcdefghijklmnopqrstuvwxyz';
const split = (names: string) => names.split(' ');
const NONE = '-';
const CLOTH = split('#edeae3 #9aa2aa #2f3439 #33658f #8fb0cc #3b7350 #a9c4b6 #d8ab45 #c97b5a #b93a32 #e0a3a0');

/**
 * Ein Avatar ist ein Text aus 16 Zeichen, eins pro Merkmal in dieser Reihenfolge.
 * Neue Auswahl nur hinten an eine Liste hängen, sonst ändern sich gespeicherte Avatare. Höchstens 36 pro Liste.
 */
const PARTS = {
  head: split('round full slim square long'),
  skin: split('#fccca6 #f2ba8f #dea569 #cd884b #b5774a #a0643e #8f5740 #7d4a38'),
  hair: split(
    'crop curtains fringe mop quiff swoop undercut fade curly curls bob bobPart curlyBob long wavy halfUp ponytail lowBun topKnot spaceBuns puffs braid twinBraids boxBraids locs cornrows afro highTop buzz cap capLong beanie beanieLong bucketHat headband headscarf',
  ),
  hairColor: split('#241d22 #4a2c1f #65402a #9c7443 #d6b370 #9b3025 #aab3c0 #c98297 #4f7fa6 #5f8f74'),
  eyes: split('round happy upturned tapered lashes aside upward downturned wink asleep'),
  eyebrows: split('- soft flat raised lifted bold worried'),
  nose: split('button soft round straight wide curved broad long'),
  mouth: split('smile grin beam laugh cheer content smirk aside smilingLips lips smilingFullLips fullLips flat oh open pout frown'),
  glasses: split('- panto square browline catEye shades pantoShades'),
  glassesColor: split('#1c171d #33658f #b93a32 #d8ab45 #3b7350 #9aa2aa'),
  earrings: split('- stud hoop drop beads bar'),
  details: split('- freckles blush dimples mole birthmark vitiligo'),
  facialHair: split('- mustache goatee circle chinCurtain full'),
  clothes: split(
    'hoodie crew varsity shirt polo ringer tank vee scoop turtleneck cardigan blazer dungarees scarf knitVest dots grid zigzag wideStripe pinstripe block roundCollar wrap kurta bowTie tie apron workVest',
  ),
  clothesColor: CLOTH,
  headwearColor: CLOTH,
} as const satisfies Record<string, readonly string[]>;

export type Part = keyof typeof PARTS;
export type Look = Record<Part, number>;
const KEYS = Object.keys(PARTS) as Part[];
export const countOf = (part: Part): number => PARTS[part].length;
export const colorOf = (part: Part, index: number): string | null => {
  const value: string = PARTS[part][index]!;
  return value.startsWith('#') ? value : null;
};
export const isNone = (part: Part, index: number): boolean => (PARTS[part][index] as string) === NONE;
/** Mützen und Tücher haben eine eigene Farbe. */
export const hasHeadwear = (look: Look): boolean => look.hair >= PARTS.hair.indexOf('cap');

/** Diese Merkmale sollen zufällig nur manchmal vorkommen. Prozent. */
const RARE: Partial<Record<Part, number>> = { glasses: 25, earrings: 25, details: 35, facialHair: 6 };

/** Zahlenfolge aus einem Text, damit derselbe kurze Name immer dasselbe Gesicht ergibt. */
function rolls(seed: string): (max: number) => number {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (max) => {
    h = Math.imul(h ^ (h >>> 15), 2246822507) + 0x9e3779b9;
    return ((h ^ (h >>> 13)) >>> 0) % max;
  };
}

export function lookOf(avatar: string): Look {
  if (avatar.length === KEYS.length) {
    return Object.fromEntries(
      KEYS.map((key, i) => [key, Math.max(0, DIGITS.indexOf(avatar[i]!)) % PARTS[key].length]),
    ) as Look;
  }
  const roll = rolls(avatar);
  return Object.fromEntries(
    KEYS.map((key) => {
      const rare = RARE[key];
      if (rare !== undefined) return [key, roll(100) < rare ? 1 + roll(PARTS[key].length - 1) : 0];
      // Traurige Münder und bunte Haare nur, wenn jemand sie selbst wählt.
      return [key, roll(key === 'mouth' ? 12 : key === 'hairColor' ? 6 : PARTS[key].length)];
    }),
  ) as Look;
}
export const codeOf = (look: Look): string => KEYS.map((key) => DIGITS[look[key]]).join('');

const cache = new Map<string, string>();
export function draw(avatar: string, size: number): string {
  const id = `${avatar} ${size}`;
  const known = cache.get(id);
  if (known) return known;
  const look = lookOf(avatar);
  const value = (part: Part): string => PARTS[part][look[part]]!;
  const maybe = (part: Part) =>
    value(part) === NONE
      ? { [`${part}Probability`]: 0 }
      : { [`${part}Probability`]: 100, [`${part}Variant`]: [value(part)] };
  const uri = new Drawing(style, {
    seed: 'x',
    size,
    backgroundColor: ['#ffffff00'],
    headVariant: [value('head')],
    skinColor: [value('skin')],
    hairVariant: [value('hair')],
    hairColor: [value('hairColor')],
    eyesVariant: [value('eyes')],
    noseVariant: [value('nose')],
    mouthVariant: [value('mouth')],
    clothesVariant: [value('clothes')],
    clothesColor: [value('clothesColor')],
    headwearColor: [value('headwearColor')],
    glassesColor: [value('glassesColor')],
    earringsColor: ['#d8ab45'],
    accentColor: [look.clothesColor === 0 ? '#9aa2aa' : '#edeae3'],
    bustVariant: ['medium'],
    hearingAidProbability: 0,
    ...maybe('eyebrows'),
    ...maybe('glasses'),
    ...maybe('earrings'),
    ...maybe('details'),
    ...maybe('facialHair'),
  } as ConstructorParameters<typeof Drawing>[1]).toDataUri();
  if (cache.size > 400) cache.clear();
  cache.set(id, uri);
  return uri;
}
