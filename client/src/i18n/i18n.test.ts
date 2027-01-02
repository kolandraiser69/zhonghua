import { GAMES } from 'shared';
import { describe, expect, it } from 'vitest';
import { LANGUAGE_IDS, LANGUAGES, loadTranslator, pickLanguage } from './index.ts';
import { de, type MessageKey } from './de.ts';

const slots = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();

describe.each(LANGUAGE_IDS)('Sprache %s', (id) => {
  it('hat zu jedem Text einen Inhalt mit denselben Platzhaltern', async () => {
    const messages = await LANGUAGES[id].load();
    for (const key of Object.keys(de) as MessageKey[]) {
      const text = messages[key];
      expect(text.trim(), key).not.toBe('');
      expect(slots(text), key).toEqual(slots(de[key]));
      expect(text, key).not.toMatch(/—/);
    }
  });
});

it.each(LANGUAGE_IDS)('Spielregeln %s haben zu jedem Spiel dieselben Abschnitte', async (id) => {
  const [reference, rules] = await Promise.all([LANGUAGES.de.rules(), LANGUAGES[id].rules()]);
  for (const game of GAMES) {
    expect(rules[game].length, game).toBe(reference[game].length);
    for (const part of rules[game].flat()) expect(part, game).not.toMatch(/—|^\s*$/);
  }
});

it('wählt gespeicherte Sprache vor Browsersprache, sonst Deutsch', () => {
  expect(pickLanguage('bs', ['it-IT'])).toBe('bs');
  expect(pickLanguage('xx', ['fr-FR', 'zh-CN'])).toBe('zh-Hans');
  expect(pickLanguage(null, ['de-CH'])).toBe('de');
  expect(pickLanguage(null, ['fr'])).toBe('de');
  expect(pickLanguage('de-x-weeb', ['it-IT'])).toBe('de-x-weeb');
  expect(pickLanguage(null, ['hr-HR', 'en-US'])).toBe('hr-x-kaj');
  expect(pickLanguage('en-x-atl', ['de-DE'])).toBe('en-x-atl');
  expect(pickLanguage(null, ['en-US'])).toBe('de');
});

it('setzt Werte ein', async () => {
  expect((await loadTranslator('de')).t('atTable', { n: 3, max: 8 })).toBe('3 von 8 am Tisch');
});

it('schreibt Tausender auf Bosnisch mit Punkt', async () => {
  expect((await loadTranslator('bs')).number(1000)).toBe('1.000');
});
