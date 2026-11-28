'use client';

import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import {
  defaultLocale, dictionaries, formatMessage, isLocale, localeStorageKey, type Locale,
} from '@/lib/i18n';
import type { PluralMessages } from '@/lib/i18n/dictionary';

function getLocaleFormatters(locale: Locale) {
  const number = new Intl.NumberFormat(locale);
  const percent = new Intl.NumberFormat(locale, { style: 'percent' });
  const plural = new Intl.PluralRules(locale);

  return {
    number: number.format,
    percent: percent.format,
    count(messages: PluralMessages, value: number) {
      return formatMessage(messages[plural.select(value)] ?? messages.other, { count: number.format(value) });
    },
  };
}

const LocaleContext = createContext({
  locale: defaultLocale,
  setLocale: (_locale: Locale) => {},
  messages: dictionaries.en,
  ...getLocaleFormatters(defaultLocale),
});

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [savedLocale, setLocale] = useLocalStorage<Locale>(localeStorageKey, defaultLocale);
  const locale = isLocale(savedLocale) ? savedLocale : defaultLocale;

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const value = useMemo(() => ({
    locale,
    setLocale,
    messages: dictionaries[locale],
    ...getLocaleFormatters(locale),
  }), [locale, setLocale]);

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale() {
  return useContext(LocaleContext);
}
