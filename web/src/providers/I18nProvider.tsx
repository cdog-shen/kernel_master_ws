import dayjs from 'dayjs';
import 'dayjs/locale/zh-cn';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from 'react';
import { appConfig, storageKey } from '@/app.config';
import { createTranslator, isLocale, type Locale } from '@/i18n';
import { I18nContext } from '@/i18n/context';

const LOCALE_STORAGE_KEY = storageKey('locale');

function readLocale(): Locale {
  try {
    const stored = localStorage.getItem(LOCALE_STORAGE_KEY);
    if (isLocale(stored)) return stored;
  } catch {
    // Language stays usable when browser storage is unavailable.
  }
  return appConfig.i18n.defaultLocale;
}

export function I18nProvider({ children }: PropsWithChildren) {
  const [locale, setActiveLocale] = useState(readLocale);
  const setLocale = useCallback((next: Locale) => {
    setActiveLocale(next);
    try {
      localStorage.setItem(LOCALE_STORAGE_KEY, next);
    } catch {
      // Keep the current tab's selection for this session.
    }
  }, []);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === LOCALE_STORAGE_KEY) setActiveLocale(readLocale());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useLayoutEffect(() => {
    document.documentElement.lang = locale;
    dayjs.locale(locale === 'zh-CN' ? 'zh-cn' : 'en');
  }, [locale]);

  const value = useMemo(
    () => ({ locale, setLocale, t: createTranslator(locale) }),
    [locale, setLocale],
  );
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}
