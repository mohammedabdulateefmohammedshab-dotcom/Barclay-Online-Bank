import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import {
  SupportedLanguage,
  TranslationKey,
  LANGUAGES,
  LanguageOption,
  getInitialLanguage,
  getLanguageDirection,
  setStoredLanguage,
  translate,
  translateStatus as translateStatusFn,
  translatePaymentMethod as translatePaymentMethodFn,
} from './languages';

export interface I18nContextValue {
  currentLang: SupportedLanguage;
  currentLangObj: LanguageOption;
  dir: 'ltr' | 'rtl';
  setLanguage: (lang: SupportedLanguage, options?: { skipPersist?: boolean }) => void;
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
  tStatus: (status: string | undefined) => string;
  tMethod: (method: string | undefined) => string;
}

const defaultLang: SupportedLanguage = getInitialLanguage();

const defaultContextValue: I18nContextValue = {
  currentLang: defaultLang,
  currentLangObj: LANGUAGES.find((l) => l.code === defaultLang) || LANGUAGES[0],
  dir: getLanguageDirection(defaultLang),
  setLanguage: (lang) => setStoredLanguage(lang),
  t: (key, vars) => translate(getInitialLanguage(), key, vars),
  tStatus: (status) => translateStatusFn(status, getInitialLanguage()),
  tMethod: (method) => translatePaymentMethodFn(method, getInitialLanguage()),
};

const I18nContext = createContext<I18nContextValue>(defaultContextValue);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentLang, setCurrentLangState] = useState<SupportedLanguage>(() => getInitialLanguage());

  const dir = getLanguageDirection(currentLang);
  const currentLangObj = useMemo(
    () => LANGUAGES.find((l) => l.code === currentLang) || LANGUAGES[0],
    [currentLang]
  );

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = currentLang;
      document.documentElement.dir = dir;
    }
  }, [currentLang, dir]);

  const setLanguage = useCallback(
    (lang: SupportedLanguage, options?: { skipPersist?: boolean }) => {
      setCurrentLangState(lang);
      if (!options?.skipPersist) {
        setStoredLanguage(lang);
      }
      if (typeof document !== 'undefined') {
        document.documentElement.lang = lang;
        document.documentElement.dir = getLanguageDirection(lang);
      }
    },
    []
  );

  const t = useCallback(
    (key: TranslationKey, vars?: Record<string, string | number>) => translate(currentLang, key, vars),
    [currentLang]
  );

  const tStatus = useCallback(
    (status: string | undefined) => translateStatusFn(status, currentLang),
    [currentLang]
  );

  const tMethod = useCallback(
    (method: string | undefined) => translatePaymentMethodFn(method, currentLang),
    [currentLang]
  );

  const value = useMemo<I18nContextValue>(
    () => ({
      currentLang,
      currentLangObj,
      dir,
      setLanguage,
      t,
      tStatus,
      tMethod,
    }),
    [currentLang, currentLangObj, dir, setLanguage, t, tStatus, tMethod]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
