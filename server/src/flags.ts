import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { isOldFlag, type OldFlagId } from 'shared';
import { oldFlag } from './oldflags.ts';

/** So viele Kennungen bleiben gültig. Die ältesten fallen weg. */
const KEEP = 2_000;

/** Gibt Flaggen unter zufälligen Kennungen heraus, damit die Adresse das Land nicht verrät. */
export class Flags {
  private readonly known = new Map<string, string>();
  private folder: string | null = null;

  seal = (flag: string): string => {
    const id = randomBytes(12).toString('base64url');
    this.known.set(id, flag);
    if (this.known.size > KEEP) this.known.delete(this.known.keys().next().value!);
    return id;
  };

  /** Das Bild zur Kennung, `null` wenn es sie nicht gibt. */
  svg(id: string): string | null {
    const flag = this.known.get(id);
    return flag ? this.draw(flag) : null;
  }

  draw(flag: string): string {
    if (isOldFlag(flag)) return oldFlag(flag.slice(4) as OldFlagId);
    this.folder ??= join(dirname(createRequire(import.meta.url).resolve('flag-icons/package.json')), 'flags', '4x3');
    // Im Bild selbst steht das Land als Kennung.
    return readFileSync(join(this.folder, `${flag}.svg`), 'utf8').replace(/ id="flag-icons-[\w-]+"/, '');
  }
}
