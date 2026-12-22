import { createContext, useContext, useState } from 'react';
import {
  formatDashaPair,
  formatPlanetAbbr,
  formatPlanetName,
  formatPlanetSubName,
  formatSignAbbr,
  formatSignName,
  formatSignSubName,
} from '../astro/naming';
import type { DisplayLang } from '../astro/naming';
import type { GrahaId } from '../astro/types';

const STORAGE_KEY = 'vedicastro.displayLang.v1';

function readInitialLang(): DisplayLang {
  try {
    if (typeof window === 'undefined') return 'en';
    const val = window.localStorage.getItem(STORAGE_KEY);
    return val === 'hi' ? 'hi' : 'en';
  } catch {
    return 'en';
  }
}

interface DisplayLangContextValue {
  lang: DisplayLang;
  setLang: (next: DisplayLang) => void;
  planet: (id: GrahaId | string) => string;
  planetSub: (id: GrahaId) => string;
  planetAbbr: (id: GrahaId) => string;
  sign: (signOrIndex: number | string) => string;
  signSub: (signIndex: number) => string;
  signAbbr: (signIndex: number) => string;
  dashaPair: (md: GrahaId, ad: GrahaId) => string;
}

const DisplayLangContext = createContext<DisplayLangContextValue | null>(null);

export function DisplayLangProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<DisplayLang>(readInitialLang);

  function setLang(next: DisplayLang) {
    setLangState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage failures
    }
  }

  const value: DisplayLangContextValue = {
    lang,
    setLang,
    planet: (id) => formatPlanetName(id, lang),
    planetSub: (id) => formatPlanetSubName(id, lang),
    planetAbbr: (id) => formatPlanetAbbr(id, lang),
    sign: (s) => formatSignName(s, lang),
    signSub: (i) => formatSignSubName(i, lang),
    signAbbr: (i) => formatSignAbbr(i, lang),
    dashaPair: (md, ad) => formatDashaPair(md, ad, lang),
  };

  return (
    <DisplayLangContext.Provider value={value}>
      {children}
    </DisplayLangContext.Provider>
  );
}

export function useDisplayLang(): DisplayLangContextValue {
  const ctx = useContext(DisplayLangContext);
  if (!ctx) {
    throw new Error('useDisplayLang must be used inside DisplayLangProvider');
  }
  return ctx;
}
