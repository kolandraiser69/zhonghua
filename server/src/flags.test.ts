import { NOW_FLAGS, OLD_FLAG_IDS } from 'shared';
import { expect, it } from 'vitest';
import { Flags } from './flags.ts';

it('kennt zu jeder Flagge ein Bild, das sein Land nicht im Code nennt', () => {
  const flags = new Flags();
  for (const flag of [...NOW_FLAGS, ...OLD_FLAG_IDS]) {
    const svg = flags.svg(flags.seal(flag))!;
    expect(svg, flag).toMatch(/^<svg [^>]*viewBox="0 0 640 480"/);
    expect(svg, flag).not.toMatch(/flag-icons|<title|<script|NaN|undefined/);
  }
});
it('gibt jedes Mal eine andere Kennung und kennt keine fremden', () => {
  const flags = new Flags();
  const first = flags.seal('de');
  expect(flags.seal('de')).not.toBe(first);
  expect(flags.svg('de')).toBeNull();
  for (let i = 0; i < 2_000; i++) flags.seal('fr');
  expect(flags.svg(first)).toBeNull();
});
