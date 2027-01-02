import { createContext, use } from 'react';
import type { WordLanguage } from 'shared';
import type { MessageKey, Messages } from './de.ts';
import type { Rules } from './rules/de.ts';

export type { MessageKey } from './de.ts';

/** Jede Sprache ist eine eigene Datei. `numbers` ist getrennt: Chrome kennt `gsw` nicht und formatiert `bs` englisch statt mit Punkt. */
export const LANGUAGES = {
  de: { name: 'Deutsch', load: () => import('./de.ts').then((f) => f.de), rules: () => import('./rules/de.ts').then((f) => f.de), numbers: 'de-DE' },
  gsw: { name: 'Schwiizerdütsch', load: () => import('./gsw.ts').then((f) => f.gsw), rules: () => import('./rules/gsw.ts').then((f) => f.gsw), numbers: 'de-CH' },
  bar: { name: 'Boarisch', load: () => import('./bar.ts').then((f) => f.bar), rules: () => import('./rules/bar.ts').then((f) => f.bar), numbers: 'de-DE' },
  'zh-Hans': { name: '简体中文', load: () => import('./zh.ts').then((f) => f.zh), rules: () => import('./rules/zh.ts').then((f) => f.zh), numbers: 'zh-CN' },
  ja: { name: '日本語', load: () => import('./ja.ts').then((f) => f.ja), rules: () => import('./rules/ja.ts').then((f) => f.ja), numbers: 'ja-JP' },
  it: { name: 'Italiano', load: () => import('./it.ts').then((f) => f.it), rules: () => import('./rules/it.ts').then((f) => f.it), numbers: 'it-IT' },
  bs: { name: 'Smajicianisch', load: () => import('./bs.ts').then((f) => f.bs), rules: () => import('./rules/bs.ts').then((f) => f.bs), numbers: 'de-DE' },
  // Keine Browser melden `hr-x-kaj`, aber `hr`: Kroatische Geräte beginnen damit.
  'hr-x-kaj': { name: 'Kajkavski', load: () => import('./kaj.ts').then((f) => f.kaj), rules: () => import('./rules/kaj.ts').then((f) => f.kaj), numbers: 'hr-HR' },
  'en-x-atl': { name: 'Atlanta', load: () => import('./atl.ts').then((f) => f.atl), rules: () => import('./rules/atl.ts').then((f) => f.atl), numbers: 'en-US' },
  // Scherzsprache. Der Code beginnt mit `de`, damit Vorlesen und Silbentrennung deutsch bleiben.
  'de-x-weeb': { name: 'Doitsu für Noah', load: () => import('./weeb.ts').then((f) => f.weeb), rules: () => import('./rules/weeb.ts').then((f) => f.weeb), numbers: 'de-DE' },
} satisfies Record<string, { name: string; load: () => Promise<Messages>; rules: () => Promise<Rules>; numbers: string }>;

export type Language = keyof typeof LANGUAGES;
export const LANGUAGE_IDS = Object.keys(LANGUAGES) as Language[];

/** Wörter und Karten gibt es nicht in jeder Sprache. Bayerisch und die Scherzsprache nehmen die deutschen. */
export const wordsOf = (language: Language): WordLanguage => (language === 'de-x-weeb' || language === 'bar' ? 'de' : language);

/** Diese beiden gibt es nur, wenn man sie wählt. Englische Geräte bleiben bei Deutsch. */
const BY_CHOICE: readonly Language[] = ['en-x-atl', 'de-x-weeb'];

/** Für Daten. Chrome kennt Bosnisch nicht, Kroatisch schreibt sie gleich. */
export const datesOf = (language: Language): string => (language === 'bs' ? 'hr-HR' : LANGUAGES[language].numbers);

/** Gespeicherte Wahl zuerst, dann Browsersprachen, sonst Deutsch. */
export function pickLanguage(saved: string | null, browser: readonly string[]): Language {
  const exact = LANGUAGE_IDS.find((id) => id === saved);
  if (exact) return exact;
  for (const tag of browser) {
    const base = tag.toLowerCase().split('-')[0];
    const match = LANGUAGE_IDS.find((id) => id.split('-')[0] === base && !BY_CHOICE.includes(id));
    if (match) return match;
  }
  return 'de';
}

export async function loadTranslator(language: Language) {
  return translator(language, await LANGUAGES[language].load());
}

function translator(language: Language, messages: Messages) {
  const format = new Intl.NumberFormat(LANGUAGES[language].numbers);
  return {
    language,
    number: (n: number) => format.format(n),
    t: (key: MessageKey, values: Record<string, string | number> = {}) =>
      messages[key].replace(/\{(\w+)\}/g, (_, name: string) => String(values[name] ?? '')),
  };
}

export type Translator = ReturnType<typeof translator>;
export type I18n = Translator & { setLanguage: (language: Language) => void };
export const I18nContext = createContext<I18n | null>(null);

export function useI18n(): I18n {
  const value = use(I18nContext);
  if (!value) throw new Error('I18nContext fehlt');
  return value;
}
