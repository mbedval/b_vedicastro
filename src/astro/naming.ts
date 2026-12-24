import type { GrahaId } from './types';

export type DisplayLang = 'en' | 'hi';

export const PLANET_HI_NAMES: Record<GrahaId, string> = {
  Sun: 'Surya',
  Moon: 'Chandra',
  Mars: 'Mangal',
  Mercury: 'Budh',
  Jupiter: 'Guru',
  Venus: 'Shukra',
  Saturn: 'Shani',
  Rahu: 'Rahu',
  Ketu: 'Ketu',
};

export const PLANET_HI_ABBR: Record<GrahaId, string> = {
  Sun: 'Su',
  Moon: 'Ch',
  Mars: 'Ma',
  Mercury: 'Bu',
  Jupiter: 'Gu',
  Venus: 'Sk',
  Saturn: 'Sh',
  Rahu: 'Ra',
  Ketu: 'Ke',
};

export const PLANET_EN_ABBR: Record<GrahaId, string> = {
  Sun: 'Su',
  Moon: 'Mo',
  Mars: 'Ma',
  Mercury: 'Me',
  Jupiter: 'Ju',
  Venus: 'Ve',
  Saturn: 'Sa',
  Rahu: 'Ra',
  Ketu: 'Ke',
};

export const SIGN_EN_NAMES = [
  'Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo',
  'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces',
] as const;

export const SIGN_HI_NAMES = [
  'Mesh', 'Vrishabh', 'Mithun', 'Kark', 'Singh', 'Kanya',
  'Tula', 'Vrishchik', 'Dhanu', 'Makar', 'Kumbh', 'Meen',
] as const;

export const SIGN_HI_ABBR = [
  'Mes', 'Vri', 'Mit', 'Kar', 'Sin', 'Kan',
  'Tul', 'Vrs', 'Dha', 'Mak', 'Kum', 'Mee',
] as const;

export const SIGN_EN_ABBR = [
  'Ari', 'Tau', 'Gem', 'Can', 'Leo', 'Vir',
  'Lib', 'Sco', 'Sag', 'Cap', 'Aqu', 'Pis',
] as const;

const SIGN_NAME_TO_INDEX: Record<string, number> = Object.fromEntries(
  SIGN_EN_NAMES.map((name, idx) => [name.toLowerCase(), idx])
);

const PLANET_NAME_TO_ID: Record<string, GrahaId> = {
  sun: 'Sun',
  moon: 'Moon',
  mars: 'Mars',
  mercury: 'Mercury',
  jupiter: 'Jupiter',
  venus: 'Venus',
  saturn: 'Saturn',
  rahu: 'Rahu',
  ketu: 'Ketu',
};

export function formatPlanetName(id: GrahaId | string, lang: DisplayLang): string {
  const mapped = PLANET_NAME_TO_ID[id.toLowerCase()];
  if (!mapped) return id;
  return lang === 'hi' ? PLANET_HI_NAMES[mapped] : mapped;
}

export function formatPlanetSubName(id: GrahaId, lang: DisplayLang): string {
  return lang === 'hi' ? id : PLANET_HI_NAMES[id];
}

export function formatPlanetAbbr(id: GrahaId, lang: DisplayLang): string {
  return lang === 'hi' ? PLANET_HI_ABBR[id] : PLANET_EN_ABBR[id];
}

export function formatSignName(signOrIndex: number | string, lang: DisplayLang): string {
  const idx =
    typeof signOrIndex === 'number'
      ? ((signOrIndex % 12) + 12) % 12
      : SIGN_NAME_TO_INDEX[signOrIndex.toLowerCase()];
  if (idx === undefined) return String(signOrIndex);
  return lang === 'hi' ? SIGN_HI_NAMES[idx] : SIGN_EN_NAMES[idx];
}

/**
 * Converts a person/profile name into clean Name Case (e.g. "mukesh" -> "Mukesh",
 * "aarav sharma" -> "Aarav Sharma", "m.k. jain" -> "M.K. Jain") while preserving
 * internal hyphens and apostrophes.
 */
export function formatProfileName(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ');
  if (!cleaned) return '';
  return cleaned
    .split(' ')
    .map((word) =>
      word.replace(/(^|[.'’"-])([a-z])/g, (_, sep: string, ch: string) => `${sep}${ch.toUpperCase()}`)
    )
    .join(' ');
}

export function formatSignSubName(signIndex: number, lang: DisplayLang): string {
  const idx = ((signIndex % 12) + 12) % 12;
  return lang === 'hi' ? SIGN_EN_NAMES[idx] : SIGN_HI_NAMES[idx];
}

export function formatSignAbbr(signIndex: number, lang: DisplayLang): string {
  const idx = ((signIndex % 12) + 12) % 12;
  return lang === 'hi' ? SIGN_HI_ABBR[idx] : SIGN_EN_ABBR[idx];
}

/**
 * Formats a hyphenated dasha key like "Saturn-Rahu" -> "Shani–Rahu" when in Hindi mode.
 */
export function formatDashaPair(mdLord: GrahaId, adLord: GrahaId, lang: DisplayLang): string {
  return `${formatPlanetName(mdLord, lang)}–${formatPlanetName(adLord, lang)}`;
}
