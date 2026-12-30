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

it('wählt gespeicherte Sprache vor Browsersprache, sonst Deutsch', () => {
  expect(pickLanguage('bs', ['it-IT'])).toBe('bs');
  expect(pickLanguage('xx', ['fr-FR', 'zh-CN'])).toBe('zh-Hans');
  expect(pickLanguage(null, ['de-CH'])).toBe('de');
  expect(pickLanguage(null, ['fr'])).toBe('de');
});

it('setzt Werte ein', async () => {
  expect((await loadTranslator('de')).t('atTable', { n: 3, max: 8 })).toBe('3 von 8 am Tisch');
});

it('schreibt Tausender auf Bosnisch mit Punkt', async () => {
  expect((await loadTranslator('bs')).number(1000)).toBe('1.000');
});
