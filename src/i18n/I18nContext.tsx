import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { pickLocaleText, translateKey, type Locale } from './translations';

interface I18nContextValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  toggleLocale: () => void;
  t: (key: string, fallback?: string) => string;
  bi: (vi: string, en: string) => string;
}

const STORAGE_KEY = 'ronsho_cc_locale';

const I18nContext = createContext<I18nContextValue | null>(null);

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [locale, setLocaleState] = useState<Locale>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === 'en' || saved === 'vi') return saved;
    } catch {
      // ignore
    }
    return 'vi';
  });

  useEffect(() => {
    document.documentElement.lang = locale;
    try {
      window.localStorage.setItem(STORAGE_KEY, locale);
    } catch {
      // ignore
    }
  }, [locale]);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
  }, []);

  const toggleLocale = useCallback(() => {
    setLocaleState((prev) => (prev === 'vi' ? 'en' : 'vi'));
  }, []);

  const t = useCallback((key: string, fallback?: string) => translateKey(locale, key, fallback), [locale]);
  const bi = useCallback((vi: string, en: string) => pickLocaleText(locale, vi, en), [locale]);

  const value = useMemo(
    () => ({ locale, setLocale, toggleLocale, t, bi }),
    [locale, setLocale, toggleLocale, t, bi]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used inside I18nProvider');
  }
  return ctx;
}
