export type AyanamshaType = 'lahiri' | 'raman' | 'kp';

export type NodeType = 'mean' | 'true';

export type ChartStyle = 'north' | 'south';

export type GrahaId =
  | 'Sun'
  | 'Moon'
  | 'Mars'
  | 'Mercury'
  | 'Jupiter'
  | 'Venus'
  | 'Saturn'
  | 'Rahu'
  | 'Ketu';

export type Dignity =
  | 'Exalted'
  | 'Own Sign'
  | 'Moolatrikona'
  | 'Debilitated'
  | 'Neutral';

export interface CityResult {
  name: string;
  admin1?: string;
  country: string;
  latitude: number;
  longitude: number;
  timezone: string;
  label: string;
}

export interface BirthInput {
  name: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM or HH:MM:SS (24-hour local time)
  placeLabel: string;
  latitude: number; // degrees, +North / -South
  longitude: number; // degrees, +East / -West
  timezone: string; // IANA timezone, e.g. Asia/Kolkata
  ayanamsha: AyanamshaType;
  nodeType: NodeType;
}

export interface DmsValue {
  degrees: number;
  minutes: number;
  seconds: number;
  formatted: string; // e.g. 14° 23′ 09″
  short: string; // e.g. 14°23′
}

export interface GrahaPosition {
  id: GrahaId;
  sanskritName: string;
  abbr: string; // 2-letter chart label (Su, Mo, Ma, Me, Ju, Ve, Sa, Ra, Ke)
  symbol: string;
  color: string;
  tropicalLongitude: number; // 0..360
  siderealLongitude: number; // 0..360
  speedDegPerDay: number; // < 0 means retrograde
  isRetrograde: boolean;
  isCombust: boolean;
  signIndex: number; // 0=Aries .. 11=Pisces
  signName: string;
  signSanskrit: string;
  signLord: GrahaId;
  degreeInSign: number; // 0..30
  dmsInSign: DmsValue;
  house: number; // 1..12 (Whole Sign house from Lagna)
  nakshatraIndex: number; // 0..26
  nakshatraName: string;
  nakshatraLord: GrahaId;
  pada: number; // 1..4
  dignity: Dignity;
}

export interface LagnaInfo {
  tropicalLongitude: number;
  siderealLongitude: number;
  signIndex: number;
  signName: string;
  signSanskrit: string;
  signLord: GrahaId;
  degreeInSign: number;
  dmsInSign: DmsValue;
  nakshatraIndex: number;
  nakshatraName: string;
  nakshatraLord: GrahaId;
  pada: number;
}

export interface KundaliChart {
  input: BirthInput;
  utcDate: Date;
  julianDayUT: number;
  utcOffsetLabel: string; // e.g. UTC+05:30
  utcOffsetMinutes: number;
  localSiderealTimeDeg: number;
  ayanamshaValue: number;
  ayanamshaDms: DmsValue;
  ayanamshaLabel: string;
  obliquityDeg: number;
  lagna: LagnaInfo;
  planets: GrahaPosition[];
  /** Whole-sign houses indexed 1..12: signIndex (0..11) and planets placed inside */
  houses: {
    house: number;
    signIndex: number;
    signNumber: number; // 1..12
    signName: string;
    signSanskrit: string;
    signLord: GrahaId;
    planets: GrahaPosition[];
  }[];
  /** Rashi buckets indexed 0..11 (Aries..Pisces) for South Indian chart */
  rashis: {
    signIndex: number;
    signNumber: number; // 1..12
    signName: string;
    signSanskrit: string;
    isLagna: boolean;
    planets: GrahaPosition[];
  }[];
}
