import { createContext, use } from 'react';
import { bs } from './bs.ts';
import { de, type MessageKey, type Messages } from './de.ts';
import { gsw } from './gsw.ts';
import { it } from './it.ts';
import { ja } from './ja.ts';
import { zh } from './zh.ts';

export type { MessageKey } from './de.ts';

/** `numbers` ist getrennt: Chrome kennt `gsw` nicht und formatiert `bs` englisch statt mit Punkt. */
export const LANGUAGES = {
  de: { name: 'Deutsch', messages: de, numbers: 'de-DE' },
  gsw: { name: 'Schwiizerdütsch', messages: gsw, numbers: 'de-CH' },
  'zh-Hans': { name: '简体中文', messages: zh, numbers: 'zh-CN' },
  ja: { name: '日本語', messages: ja, numbers: 'ja-JP' },
  it: { name: 'Italiano', messages: it, numbers: 'it-IT' },
  bs: { name: 'Bosanski', messages: bs, numbers: 'de-DE' },
} satisfies Record<string, { name: string; messages: Messages; numbers: string }>;

export type Language = keyof typeof LANGUAGES;
export const LANGUAGE_IDS = Object.keys(LANGUAGES) as Language[];

/** Gespeicherte Wahl zuerst, dann Browsersprachen, sonst Deutsch. */
export function pickLanguage(saved: string | null, browser: readonly string[]): Language {
  const exact = LANGUAGE_IDS.find((id) => id === saved);
  if (exact) return exact;
  for (const tag of browser) {
    const base = tag.toLowerCase().split('-')[0];
    const match = LANGUAGE_IDS.find((id) => id.split('-')[0] === base);
    if (match) return match;
  }
  return 'de';
}

export function translator(language: Language) {
  const { messages, numbers } = LANGUAGES[language];
  const format = new Intl.NumberFormat(numbers);
  return {
    language,
    number: (n: number) => format.format(n),
    t: (key: MessageKey, values: Record<string, string | number> = {}) =>
      messages[key].replace(/\{(\w+)\}/g, (_, name: string) => String(values[name] ?? '')),
  };
}

export type I18n = ReturnType<typeof translator> & { setLanguage: (language: Language) => void };
export const I18nContext = createContext<I18n | null>(null);

export function useI18n(): I18n {
  const value = use(I18nContext);
  if (!value) throw new Error('I18nContext fehlt');
  return value;
}
