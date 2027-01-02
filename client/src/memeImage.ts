import { MEME_MARK } from 'shared';

/** Vorlagen aus dem Netz und hochgeladene Bilder liegen an zwei Adressen, beide auf unserem Server. */
export const memeAddress = (id: string): string => `/api/${id.startsWith(MEME_MARK) ? 'meme' : 'photo'}/${id}`;

/** Bricht an Leerzeichen um, zu lange Wörter und Schriften ohne Leerzeichen auch mitten im Wort. */
export function breakLines(text: string, fits: (line: string) => boolean): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    const joined = line ? `${line} ${word}` : word;
    if (fits(joined)) {
      line = joined;
      continue;
    }
    if (line) lines.push(line);
    line = '';
    for (const sign of word) {
      if (line && !fits(line + sign)) {
        lines.push(line);
        line = '';
      }
      line += sign;
    }
  }
  return line ? [...lines, line] : lines;
}

/** Das fertige Bild: oben der Spruch auf Weiß, darunter die Vorlage. */
export async function drawMeme(photo: string, text: string): Promise<Blob | null> {
  const image = new Image();
  image.src = memeAddress(photo);
  await image.decode();
  const width = Math.min(1200, Math.max(700, image.naturalWidth));
  const height = Math.round((image.naturalHeight * width) / image.naturalWidth);
  const size = Math.round(width * 0.062);
  const gap = Math.round(size * 0.6);
  const font = `600 ${size}px "Instrument Sans", system-ui, sans-serif`;
  await document.fonts.load(font, text).catch(() => undefined);
  const canvas = document.createElement('canvas');
  const pen = canvas.getContext('2d')!;
  pen.font = font;
  const lines = breakLines(text, (line) => pen.measureText(line).width <= width - gap * 2);
  const head = gap * 2 + Math.round(lines.length * size * 1.2);
  Object.assign(canvas, { width, height: head + height });
  // Neue Maße setzen die Schrift zurück.
  Object.assign(pen, { font, textAlign: 'center', textBaseline: 'middle', fillStyle: 'white' });
  pen.fillRect(0, 0, width, head + height);
  pen.fillStyle = 'black';
  lines.forEach((line, i) => pen.fillText(line, width / 2, gap + size * 1.2 * (i + 0.5)));
  pen.drawImage(image, 0, head, width, height);
  return new Promise((done) => canvas.toBlob(done, 'image/jpeg', 0.9));
}

/** Am Handy öffnet sich das Blatt zum Teilen, dort steht „Bild sichern“. Sonst landet es bei den Downloads. */
export async function saveMemes(memes: readonly { photo: string; text: string }[]): Promise<boolean> {
  try {
    const files: File[] = [];
    for (const { photo, text } of memes) {
      const blob = await drawMeme(photo, text);
      if (blob) files.push(new File([blob], `zhonghua-meme-${files.length + 1}.jpg`, { type: 'image/jpeg' }));
    }
    if (files.length === 0) return false;
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files })) {
      try {
        await navigator.share({ files });
        return true;
      } catch (error) {
        // Wer das Blatt schließt, will nicht speichern.
        if (error instanceof DOMException && error.name === 'AbortError') return true;
      }
    }
    for (const file of files) {
      const link = document.createElement('a');
      link.href = URL.createObjectURL(file);
      link.download = file.name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 20_000);
      if (files.length > 1) await new Promise((done) => setTimeout(done, 250));
    }
    return true;
  } catch {
    return false;
  }
}
