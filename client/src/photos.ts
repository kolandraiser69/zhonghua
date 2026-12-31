import { PHOTO_BYTES, PHOTO_SIDE } from 'shared';

/** Verkleinert ein Bild auf dem Gerät. Ort und Kameradaten fallen dabei weg. */
export async function shrinkPhoto(file: File): Promise<Blob | null> {
  try {
    const image = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, PHOTO_SIDE / Math.max(image.width, image.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const pen = canvas.getContext('2d')!;
    // JPEG kennt keine Durchsicht, sonst würde sie schwarz.
    pen.fillStyle = 'white';
    pen.fillRect(0, 0, canvas.width, canvas.height);
    pen.drawImage(image, 0, 0, canvas.width, canvas.height);
    image.close();
    for (const quality of [0.82, 0.65, 0.45, 0.25]) {
      const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', quality));
      if (blob && blob.size <= PHOTO_BYTES) return blob;
    }
  } catch {
    // Keine Bilddatei oder ein Format, das dieser Browser nicht lesen kann.
  }
  return null;
}
