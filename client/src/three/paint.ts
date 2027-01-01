import { CanvasTexture, RepeatWrapping, SRGBColorSpace, type Texture } from 'three';
import { SUITS } from '../games/PlayingCard.tsx';

/** Alles hier zeichnet das Programm selbst. Es gibt keine fremden Bilder, Modelle oder Texturen. */
function canvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const element = Object.assign(document.createElement('canvas'), { width, height });
  const pen = element.getContext('2d');
  if (!pen) throw new Error('2D-Zeichnen fehlt');
  return [element, pen];
}
const textureOf = (element: HTMLCanvasElement): Texture => {
  const texture = new CanvasTexture(element);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
};
export const token = (name: string): string => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/** Immer dieselbe Maserung, sonst sähe der Tisch nach jedem Laden anders aus. */
function seeded(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

export function wood(light: boolean, size: number): Texture {
  const [element, pen] = canvas(size, size);
  const random = seeded(7);
  const planks = 7;
  const width = size / planks;
  for (let p = 0; p < planks; p++) {
    const tone = (random() - 0.5) * 6;
    const base = light ? [32, 44, 56 + tone] : [24, 36, 19 + tone * 0.6];
    pen.fillStyle = `hsl(${base[0]} ${base[1]}% ${base[2]}%)`;
    pen.fillRect(p * width, 0, width + 1, size);
    pen.save();
    pen.beginPath();
    pen.rect(p * width, 0, width, size);
    pen.clip();
    const [knot, height, pull] = [p * width + random() * width, random() * size, size * (0.05 + random() * 0.05)];
    for (let line = 0; line < 46; line++) {
      const x0 = (p - 0.3 + (line / 46) * 1.6) * width;
      const [phase, sway] = [random() * 0.5, size * 0.004 * (1 + random())];
      pen.strokeStyle = `hsl(${base[0]! - 4} ${base[1]}% ${base[2]! - 9}% / ${0.12 + random() * 0.34})`;
      pen.lineWidth = size * (0.0006 + random() * 0.0022);
      pen.beginPath();
      for (let y = 0; y <= size; y += size / 48) {
        // Die Jahresringe weichen dem Ast aus.
        const near = Math.exp(-(((y - height) / (size * 0.11)) ** 2));
        const x = x0 + Math.sin(y / (size * 0.16) + p + phase) * sway + Math.sign(x0 - knot) * near * pull * Math.exp(-Math.abs(x0 - knot) / (width * 0.35));
        if (y === 0) pen.moveTo(x, y);
        else pen.lineTo(x, y);
      }
      pen.stroke();
    }
    pen.restore();
    pen.fillStyle = `hsl(${base[0]} 40% ${light ? 36 : 9}% / 0.7)`;
    pen.fillRect(p * width, 0, Math.max(1, size * 0.0016), size);
  }
  const texture = textureOf(element);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  return texture;
}

const CARD = { width: 250, height: 350 };
/** Große Rangzahl und Farbe oben links, unten rechts die Farbe noch einmal groß, wie in 2D. */
export function cardFace(card: string): Texture {
  const [element, pen] = canvas(CARD.width, CARD.height);
  pen.fillStyle = token('--piece');
  pen.fillRect(0, 0, CARD.width, CARD.height);
  // Ohne Linie verschwimmen zwei überlappende Karten.
  pen.strokeStyle = token('--back');
  pen.lineWidth = 4;
  pen.beginPath();
  pen.roundRect(1, 1, CARD.width - 2, CARD.height - 2, 24);
  pen.stroke();
  pen.fillStyle = token('hd'.includes(card[1]!) ? '--red' : '--ink');
  pen.font = `600 ${card[0] === 'T' ? 128 : 148}px ${token('--font')}`;
  pen.textBaseline = 'alphabetic';
  pen.fillText(card[0] === 'T' ? '10' : card[0]!, 20, 138);
  pen.translate(158, 246);
  pen.scale(5.9, 5.9);
  pen.fill(new Path2D(SUITS[card[1]!]));
  return textureOf(element);
}
export function cardBack(): Texture {
  const [element, pen] = canvas(CARD.width, CARD.height);
  pen.fillStyle = token('--piece');
  pen.fillRect(0, 0, CARD.width, CARD.height);
  pen.fillStyle = token('--blue');
  pen.beginPath();
  pen.roundRect(16, 16, CARD.width - 32, CARD.height - 32, 22);
  pen.fill();
  pen.strokeStyle = token('--piece');
  pen.globalAlpha = 0.35;
  pen.lineWidth = 5;
  pen.strokeRect(46, 46, CARD.width - 92, CARD.height - 92);
  pen.strokeRect(86, 126, CARD.width - 172, CARD.height - 252);
  return textureOf(element);
}
