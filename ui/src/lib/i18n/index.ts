import { en } from './en';
import { ptPT } from './pt-PT';
import { uk } from './uk';
import type { Dictionary } from './dictionary';

export const localeNames = {
  en: 'English',
  uk: 'Українська',
  'pt-PT': 'Português (Portugal)',
};

export type Locale = keyof typeof localeNames;
export const defaultLocale: Locale = 'en';
export const localeStorageKey = 'aiTextEnhancerLocale';
export const dictionaries: Record<Locale, Dictionary> = { en, uk, 'pt-PT': ptPT };

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && Object.hasOwn(localeNames, value);
}

export function formatMessage(message: string, values: Record<string, string>): string {
  return message.replace(/\{(\w+)\}/g, (token, key: string) => values[key] ?? token);
}

export function workflowLabel(dictionary: Dictionary, name: string): string {
  const labels: Readonly<Partial<Record<string, string>>> = dictionary.workflows;
  return Object.hasOwn(labels, name) ? labels[name]! : name;
}

export function outputLanguageLabel(dictionary: Dictionary, language: { code: string; name: string }): string {
  const labels: Readonly<Partial<Record<string, string>>> = dictionary.languages;
  return Object.hasOwn(labels, language.code) ? labels[language.code]! : language.name;
}
