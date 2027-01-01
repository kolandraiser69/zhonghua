import { randomBytes, randomInt } from 'node:crypto';
import { CODE_ALPHABET, CODE_LENGTH } from 'shared';

/** Gleichverteilte ganze Zahl von 0 bis max - 1, für Mischen und Austeilen. */
export const random = (max: number): number => randomInt(max);

export const newId = (): string => randomBytes(8).toString('base64url');
export const newPhotoId = (): string => randomBytes(18).toString('base64url');
export const newToken = (): string => randomBytes(32).toString('base64url');

export function newCode(length = CODE_LENGTH): string {
  let code = '';
  for (let i = 0; i < length; i++) code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return code;
}
