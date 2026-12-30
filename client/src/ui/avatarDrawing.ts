import { Avatar as Drawing, Style } from '@dicebear/core/lite';
import personas from '@dicebear/styles/personas.json';

const style = new Style(personas);

/** Kleidung und Haare nur in ruhigen Tönen der Palette, damit die Runde einheitlich wirkt. */
export const draw = (seed: string, size: number): string =>
  new Drawing(style, {
    seed,
    size,
    clothingColor: ['#9aa2aa', '#edeae3', '#15171a'],
    hairColor: ['#362c47', '#6c4545', '#dee1f5'],
    facialHairColor: ['#362c47', '#6c4545', '#dee1f5'],
    facialHairVariant: ['beardMustache', 'goatee', 'pyramid', 'soulPatch', 'walrus'],
    mouthVariant: ['smile', 'bigSmile', 'smirk', 'lips', 'surprise'],
  }).toDataUri();
