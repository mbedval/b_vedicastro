import type { AyanamshaType, Dignity, GrahaId } from './types';

export interface RashiMeta {
  index: number;
  number: number; // 1..12
  name: string;
  sanskrit: string;
  abbr: string;
  symbol: string;
  lord: GrahaId;
  element: 'Fire' | 'Earth' | 'Air' | 'Water';
}

export const RASHIS: readonly RashiMeta[] = [
  { index: 0, number: 1, name: 'Aries', sanskrit: 'Mesha', abbr: 'Ari', symbol: '♈', lord: 'Mars', element: 'Fire' },
  { index: 1, number: 2, name: 'Taurus', sanskrit: 'Vrishabha', abbr: 'Tau', symbol: '♉', lord: 'Venus', element: 'Earth' },
  { index: 2, number: 3, name: 'Gemini', sanskrit: 'Mithuna', abbr: 'Gem', symbol: '♊', lord: 'Mercury', element: 'Air' },
  { index: 3, number: 4, name: 'Cancer', sanskrit: 'Karka', abbr: 'Can', symbol: '♋', lord: 'Moon', element: 'Water' },
  { index: 4, number: 5, name: 'Leo', sanskrit: 'Simha', abbr: 'Leo', symbol: '♌', lord: 'Sun', element: 'Fire' },
  { index: 5, number: 6, name: 'Virgo', sanskrit: 'Kanya', abbr: 'Vir', symbol: '♍', lord: 'Mercury', element: 'Earth' },
  { index: 6, number: 7, name: 'Libra', sanskrit: 'Tula', abbr: 'Lib', symbol: '♎', lord: 'Venus', element: 'Air' },
  { index: 7, number: 8, name: 'Scorpio', sanskrit: 'Vrishchika', abbr: 'Sco', symbol: '♏', lord: 'Mars', element: 'Water' },
  { index: 8, number: 9, name: 'Sagittarius', sanskrit: 'Dhanu', abbr: 'Sag', symbol: '♐', lord: 'Jupiter', element: 'Fire' },
  { index: 9, number: 10, name: 'Capricorn', sanskrit: 'Makara', abbr: 'Cap', symbol: '♑', lord: 'Saturn', element: 'Earth' },
  { index: 10, number: 11, name: 'Aquarius', sanskrit: 'Kumbha', abbr: 'Aqu', symbol: '♒', lord: 'Saturn', element: 'Air' },
  { index: 11, number: 12, name: 'Pisces', sanskrit: 'Meena', abbr: 'Pis', symbol: '♓', lord: 'Jupiter', element: 'Water' },
] as const;

export interface NakshatraMeta {
  index: number;
  name: string;
  lord: GrahaId;
}

// Vimshottari lord cycle repeats every 9 nakshatras: Ke, Ve, Su, Mo, Ma, Ra, Ju, Sa, Me
export const NAKSHATRAS: readonly NakshatraMeta[] = [
  { index: 0, name: 'Ashwini', lord: 'Ketu' },
  { index: 1, name: 'Bharani', lord: 'Venus' },
  { index: 2, name: 'Krittika', lord: 'Sun' },
  { index: 3, name: 'Rohini', lord: 'Moon' },
  { index: 4, name: 'Mrigashira', lord: 'Mars' },
  { index: 5, name: 'Ardra', lord: 'Rahu' },
  { index: 6, name: 'Punarvasu', lord: 'Jupiter' },
  { index: 7, name: 'Pushya', lord: 'Saturn' },
  { index: 8, name: 'Ashlesha', lord: 'Mercury' },
  { index: 9, name: 'Magha', lord: 'Ketu' },
  { index: 10, name: 'Purva Phalguni', lord: 'Venus' },
  { index: 11, name: 'Uttara Phalguni', lord: 'Sun' },
  { index: 12, name: 'Hasta', lord: 'Moon' },
  { index: 13, name: 'Chitra', lord: 'Mars' },
  { index: 14, name: 'Swati', lord: 'Rahu' },
  { index: 15, name: 'Vishakha', lord: 'Jupiter' },
  { index: 16, name: 'Anuradha', lord: 'Saturn' },
  { index: 17, name: 'Jyeshtha', lord: 'Mercury' },
  { index: 18, name: 'Mula', lord: 'Ketu' },
  { index: 19, name: 'Purva Ashadha', lord: 'Venus' },
  { index: 20, name: 'Uttara Ashadha', lord: 'Sun' },
  { index: 21, name: 'Shravana', lord: 'Moon' },
  { index: 22, name: 'Dhanishta', lord: 'Mars' },
  { index: 23, name: 'Shatabhisha', lord: 'Rahu' },
  { index: 24, name: 'Purva Bhadrapada', lord: 'Jupiter' },
  { index: 25, name: 'Uttara Bhadrapada', lord: 'Saturn' },
  { index: 26, name: 'Revati', lord: 'Mercury' },
] as const;

export interface GrahaMeta {
  id: GrahaId;
  sanskritName: string;
  abbr: string;
  symbol: string;
  color: string;
  exaltationSign?: number;
  debilitationSign?: number;
  ownSigns: number[];
  moolatrikona?: { sign: number; startDeg: number; endDeg: number };
  /** Classical combustion orb in degrees (Surya Siddhanta) */
  combustOrb?: { direct: number; retrograde?: number };
}

export const GRAHA_META: Record<GrahaId, GrahaMeta> = {
  Sun: {
    id: 'Sun',
    sanskritName: 'Surya',
    abbr: 'Su',
    symbol: '☉',
    color: '#c2590a',
    exaltationSign: 0, // Aries
    debilitationSign: 6, // Libra
    ownSigns: [4], // Leo
    moolatrikona: { sign: 4, startDeg: 0, endDeg: 20 },
  },
  Moon: {
    id: 'Moon',
    sanskritName: 'Chandra',
    abbr: 'Mo',
    symbol: '☽',
    color: '#2563a6',
    exaltationSign: 1, // Taurus
    debilitationSign: 7, // Scorpio
    ownSigns: [3], // Cancer
    moolatrikona: { sign: 1, startDeg: 3, endDeg: 30 },
    combustOrb: { direct: 12 },
  },
  Mars: {
    id: 'Mars',
    sanskritName: 'Mangala',
    abbr: 'Ma',
    symbol: '♂',
    color: '#b83227',
    exaltationSign: 9, // Capricorn
    debilitationSign: 3, // Cancer
    ownSigns: [0, 7], // Aries, Scorpio
    moolatrikona: { sign: 0, startDeg: 0, endDeg: 12 },
    combustOrb: { direct: 17 },
  },
  Mercury: {
    id: 'Mercury',
    sanskritName: 'Budha',
    abbr: 'Me',
    symbol: '☿',
    color: '#1b7f4c',
    exaltationSign: 5, // Virgo
    debilitationSign: 11, // Pisces
    ownSigns: [2, 5], // Gemini, Virgo
    moolatrikona: { sign: 5, startDeg: 15, endDeg: 20 },
    combustOrb: { direct: 14, retrograde: 12 },
  },
  Jupiter: {
    id: 'Jupiter',
    sanskritName: 'Guru',
    abbr: 'Ju',
    symbol: '♃',
    color: '#a16207',
    exaltationSign: 3, // Cancer
    debilitationSign: 9, // Capricorn
    ownSigns: [8, 11], // Sagittarius, Pisces
    moolatrikona: { sign: 8, startDeg: 0, endDeg: 10 },
    combustOrb: { direct: 11 },
  },
  Venus: {
    id: 'Venus',
    sanskritName: 'Shukra',
    abbr: 'Ve',
    symbol: '♀',
    color: '#9d174d',
    exaltationSign: 11, // Pisces
    debilitationSign: 5, // Virgo
    ownSigns: [1, 6], // Taurus, Libra
    moolatrikona: { sign: 6, startDeg: 0, endDeg: 15 },
    combustOrb: { direct: 10, retrograde: 8 },
  },
  Saturn: {
    id: 'Saturn',
    sanskritName: 'Shani',
    abbr: 'Sa',
    symbol: '♄',
    color: '#3730a3',
    exaltationSign: 6, // Libra
    debilitationSign: 0, // Aries
    ownSigns: [9, 10], // Capricorn, Aquarius
    moolatrikona: { sign: 10, startDeg: 0, endDeg: 20 },
    combustOrb: { direct: 15 },
  },
  Rahu: {
    id: 'Rahu',
    sanskritName: 'Rahu',
    abbr: 'Ra',
    symbol: '☊',
    color: '#475569',
    ownSigns: [],
  },
  Ketu: {
    id: 'Ketu',
    sanskritName: 'Ketu',
    abbr: 'Ke',
    symbol: '☋',
    color: '#6b4f3a',
    ownSigns: [],
  },
};

export const GRAHA_ORDER: readonly GrahaId[] = [
  'Sun',
  'Moon',
  'Mars',
  'Mercury',
  'Jupiter',
  'Venus',
  'Saturn',
  'Rahu',
  'Ketu',
] as const;

export const AYANAMSHA_OPTIONS: readonly {
  id: AyanamshaType;
  label: string;
  shortLabel: string;
  description: string;
}[] = [
  {
    id: 'lahiri',
    label: 'Lahiri (Chitrapaksha)',
    shortLabel: 'Lahiri',
    description: 'Official Indian Astronomical Ephemeris standard',
  },
  {
    id: 'kp',
    label: 'KP (Krishnamurti)',
    shortLabel: 'KP',
    description: 'Krishnamurti Paddhati system',
  },
  {
    id: 'raman',
    label: 'B.V. Raman',
    shortLabel: 'Raman',
    description: 'Traditional ayanamsha by Dr. B.V. Raman',
  },
];

export function computeDignity(
  grahaId: GrahaId,
  signIndex: number,
  degreeInSign: number
): Dignity {
  const meta = GRAHA_META[grahaId];
  if (meta.exaltationSign === signIndex) return 'Exalted';
  if (meta.debilitationSign === signIndex) return 'Debilitated';
  if (
    meta.moolatrikona &&
    meta.moolatrikona.sign === signIndex &&
    degreeInSign >= meta.moolatrikona.startDeg &&
    degreeInSign < meta.moolatrikona.endDeg
  ) {
    return 'Moolatrikona';
  }
  if (meta.ownSigns.includes(signIndex)) return 'Own Sign';
  return 'Neutral';
}
