"use client";

import { useEffect, useState } from "react";
import type { Lang } from "./i18n";

const STORAGE_KEY = "pharma_fsda_lang";

export function usePortalLang(defaultLang: Lang = "en"): [Lang, (next: Lang) => void] {
  const [lang, setLangState] = useState<Lang>(defaultLang);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === "en" || saved === "hi") {
        setLangState(saved);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  function setLang(next: Lang) {
    setLangState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage errors
    }
  }

  return [lang, setLang];
}
