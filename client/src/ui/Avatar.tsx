import { Avatar as Drawing, Style } from '@dicebear/core/lite';
import personas from '@dicebear/styles/personas.json';
import { memo } from 'react';

const style = new Style(personas);

/** Kleidung und Haare nur in ruhigen Tönen der Palette, damit die Runde einheitlich wirkt. */
const draw = (seed: string, size: number): string =>
  new Drawing(style, {
    seed,
    size,
    clothingColor: ['#9aa2aa', '#edeae3', '#15171a'],
    hairColor: ['#362c47', '#6c4545', '#dee1f5'],
    facialHairColor: ['#362c47', '#6c4545', '#dee1f5'],
    facialHairVariant: ['beardMustache', 'goatee', 'pyramid', 'soulPatch', 'walrus'],
    mouthVariant: ['smile', 'bigSmile', 'smirk', 'lips', 'surprise'],
  }).toDataUri();

export const Avatar = memo(function Avatar({ seed, size }: { seed: string; size: number }) {
  return <img className="avatar" src={draw(seed, size)} width={size} height={size} alt="" />;
});

export const randomSeed = (): string =>
  Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => (b % 36).toString(36)).join('');
