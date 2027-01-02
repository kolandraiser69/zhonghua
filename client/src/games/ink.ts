import { SKETCH_HEIGHT, SKETCH_OWN, SKETCH_WIDTH, SKETCH_WIDTHS, type Stroke } from 'shared';

/** Farben der Stifte, die letzte ist das Papier und damit der Radierer. */
export const INKS = ['ink', 'red', 'blue', 'yellow', 'green', 'muted', 'piece'] as const;

/** Füllungen rechnet jedes Gerät auf einem gleich großen Blatt, damit überall dieselbe Fläche voll wird. */
const SCALE = 1.6;
const [W, H] = [SKETCH_WIDTH * SCALE, SKETCH_HEIGHT * SCALE];

export const ownColor = (hex: string): number => SKETCH_OWN + Number.parseInt(hex.slice(1), 16);
export const hexOf = (c: number): string => `#${(c - SKETCH_OWN).toString(16).padStart(6, '0')}`;
/** Für CSS. */
export const inkColor = (c: number): string => (c >= SKETCH_OWN ? hexOf(c) : `var(--${INKS[c]})`);

export function drawStroke(pen: CanvasRenderingContext2D, { w, p }: Stroke, color: string): void {
  pen.lineCap = 'round';
  pen.lineJoin = 'round';
  pen.strokeStyle = color;
  pen.lineWidth = SKETCH_WIDTHS[w]!;
  pen.beginPath();
  pen.moveTo(p[0]!, p[1]!);
  if (p.length === 2) pen.lineTo(p[0]! + 0.1, p[1]!);
  // Weiche Linie: Die Punkte ziehen, der Strich läuft durch die Mitten.
  for (let i = 2; i < p.length - 2; i += 2) pen.quadraticCurveTo(p[i]!, p[i + 1]!, (p[i]! + p[i + 2]!) / 2, (p[i + 1]! + p[i + 3]!) / 2);
  if (p.length > 2) pen.lineTo(p.at(-2)!, p.at(-1)!);
  pen.stroke();
}

/** Alle Pixel, die mit dem Startpunkt zusammenhängen und fast dieselbe Farbe haben. */
export function floodMask(data: Uint8ClampedArray, width: number, height: number, x: number, y: number): Uint8Array {
  const mask = new Uint8Array(width * height);
  const start = (y * width + x) * 4;
  const [r, g, b] = [data[start]!, data[start + 1]!, data[start + 2]!];
  const fits = (i: number) => !mask[i] && Math.abs(data[i * 4]! - r) + Math.abs(data[i * 4 + 1]! - g) + Math.abs(data[i * 4 + 2]! - b) < 90;
  const stack = [y * width + x];
  while (stack.length > 0) {
    let i = stack.pop()!;
    if (!fits(i)) continue;
    const row = Math.floor(i / width) * width;
    while (i > row && fits(i - 1)) i--;
    // Eine Zeile nach rechts, oben und unten merkt sie sich nur den Beginn jeder Lücke.
    let [above, below] = [false, false];
    for (; i < row + width && fits(i); i++) {
      mask[i] = 1;
      const up = i >= width && fits(i - width);
      if (up && !above) stack.push(i - width);
      above = up;
      const down = i + width < mask.length && fits(i + width);
      if (down && !below) stack.push(i + width);
      below = down;
    }
  }
  return mask;
}

/** Füllt und greift zwei Pixel unter den Rand, sonst bliebe neben jedem Strich eine helle Kante. */
function fill(pen: CanvasRenderingContext2D, { p }: Stroke, color: string): void {
  const image = pen.getImageData(0, 0, W, H);
  const at = (n: number, max: number) => Math.min(max - 1, Math.round(n * SCALE));
  const { data } = image;
  const mask = floodMask(data, W, H, at(p[0]!, W), at(p[1]!, H));
  pen.fillStyle = color;
  pen.fillRect(0, 0, 1, 1);
  const [r, g, b] = pen.getImageData(0, 0, 1, 1).data;
  const set = (i: number) => {
    data[i * 4] = r!;
    data[i * 4 + 1] = g!;
    data[i * 4 + 2] = b!;
    data[i * 4 + 3] = 255;
  };
  for (let y = 0, i = 0; y < H; y++) {
    for (let x = 0; x < W; x++, i++) {
      if (!mask[i]) continue;
      if (x > 1 && x < W - 2 && y > 1 && y < H - 2 && (!mask[i - 1] || !mask[i + 1] || !mask[i - W] || !mask[i + W])) {
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(i + dy * W + dx);
      } else set(i);
    }
  }
  pen.putImageData(image, 0, 0);
}

/** Die Farbe unter einem Punkt: ein Stift, wenn sie fast passt, sonst eine eigene. */
export function colorAt(target: HTMLCanvasElement, x: number, y: number): number {
  const view = target.getContext('2d')!;
  const at = (n: number, size: number, max: number) => Math.min(size - 1, Math.round((n / max) * size));
  const [r, g, b] = view.getImageData(at(x, target.width, SKETCH_WIDTH), at(y, target.height, SKETCH_HEIGHT), 1, 1).data;
  const style = getComputedStyle(target);
  const found = INKS.findIndex((name) => {
    // Der Umweg über `fillStyle` macht aus jeder Schreibweise `#rrggbb`.
    view.fillStyle = style.getPropertyValue(`--${name}`).trim();
    const n = Number.parseInt(String(view.fillStyle).slice(1), 16);
    return Math.abs((n >> 16) - r!) + Math.abs(((n >> 8) & 255) - g!) + Math.abs((n & 255) - b!) < 12;
  });
  return found >= 0 ? found : SKETCH_OWN + (r! << 16) + (g! << 8) + b!;
}

const same = (a: Stroke, b: Stroke) => a === b || (a.c === b.c && a.w === b.w && a.f === b.f && a.p.length === b.p.length && a.p[0] === b.p[0] && a.p[1] === b.p[1]);

/** Merkt sich alles bis auf den letzten Strich als fertiges Bild. So kostet eine Füllung nur einmal Zeit. */
export class Sheet {
  private done: Stroke[] = [];
  private readonly canvas = document.createElement('canvas');
  private pen: CanvasRenderingContext2D | null = null;
  private look = '';

  paint(target: HTMLCanvasElement, ink: readonly Stroke[]): void {
    const view = target.getContext('2d');
    if (!view) return;
    if (!this.pen) {
      [this.canvas.width, this.canvas.height] = [W, H];
      this.pen = this.canvas.getContext('2d', { willReadFrequently: true });
    }
    const pen = this.pen;
    if (!pen) return;
    const style = getComputedStyle(target);
    const color = (c: number) => (c >= SKETCH_OWN ? hexOf(c) : style.getPropertyValue(`--${INKS[c]}`).trim());
    const look = INKS.map((_, i) => color(i)).join();
    // Wer gerade zeichnet, verlängert nur den letzten Strich. Alles davor bleibt.
    const open = ink.at(-1)?.f ? ink.length : ink.length - 1;
    if (look !== this.look || this.done.length > open || this.done.some((s, i) => !same(s, ink[i]!))) {
      pen.setTransform(1, 0, 0, 1, 0, 0);
      pen.fillStyle = color(INKS.length - 1);
      pen.fillRect(0, 0, W, H);
      this.done = [];
      this.look = look;
    }
    while (this.done.length < open) {
      const stroke = ink[this.done.length]!;
      pen.setTransform(1, 0, 0, 1, 0, 0);
      if (stroke.f) fill(pen, stroke, color(stroke.c));
      else {
        pen.setTransform(SCALE, 0, 0, SCALE, 0, 0);
        drawStroke(pen, stroke, color(stroke.c));
      }
      this.done.push(stroke);
    }
    view.setTransform(1, 0, 0, 1, 0, 0);
    view.imageSmoothingQuality = 'high';
    view.drawImage(this.canvas, 0, 0, target.width, target.height);
    const last = ink[open];
    if (!last) return;
    view.setTransform(target.width / SKETCH_WIDTH, 0, 0, target.width / SKETCH_WIDTH, 0, 0);
    drawStroke(view, last, color(last.c));
  }
}
