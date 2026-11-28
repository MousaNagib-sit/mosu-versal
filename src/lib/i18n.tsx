import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Bi, Lang } from "@/data/archive";

type I18nValue = {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: (copy: Bi) => string;
  tx: (ar: string, en: string) => string;
};

const I18nContext = createContext<I18nValue | null>(null);
const KEY = "mnm-lang";

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("ar");

  useEffect(() => {
    const saved = localStorage.getItem(KEY);
    if (saved === "en" || saved === "ar") setLangState(saved);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
    localStorage.setItem(KEY, lang);
  }, [lang]);

  const value = useMemo<I18nValue>(
    () => ({
      lang,
      setLang: setLangState,
      t: (copy) => copy[lang],
      tx: (ar, en) => (lang === "ar" ? ar : en),
    }),
    [lang],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n outside provider");
  return ctx;
}
