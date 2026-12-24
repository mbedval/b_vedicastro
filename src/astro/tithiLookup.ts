import * as Astronomy from 'astronomy-engine';
import { computeAyanamsha, normalizeDeg } from './ayanamsha';
import { NAKSHATRAS, RASHIS } from './constants';
import { formatProfileName } from './naming';
import { addDaysToDateStr, NAVATARA_META, VARA_LORDS, VARA_NAMES } from './nakshatraTiming';
import type { TaraMeta } from './nakshatraTiming';
import { getTimeZoneOffsetMinutes, localDateTimeToUtc } from './timezone';
import type { AyanamshaType, GrahaId, KundaliChart } from './types';

export type TithiCategory = 'Nanda' | 'Bhadra' | 'Jaya' | 'Rikta' | 'Purna';

export interface TithiLookupLocation {
  placeLabel: string;
  latitude: number;
  longitude: number;
  timezone: string;
  ayanamsha: AyanamshaType;
}

export interface NearbyKeyTithi {
  dateStr: string;
  label: string;
  paksha: 'Shukla' | 'Krishna';
  tithiName: string;
  daysFromSelected: number; // negative = past, positive = future
}

export interface TithiLookupReport {
  dateStr: string;
  weekdayName: string;
  weekdayLord: GrahaId;
  locationLabel: string;
  timezone: string;
  dateRelation: 'past' | 'today' | 'upcoming';
  paksha: 'Shukla' | 'Krishna';
  tithiNumber: number; // 1..30 (evaluated at local sunrise = Udaya Tithi)
  tithiInPaksha: number; // 1..15
  tithiName: string;
  sanskritName: string;
  deity: string;
  category: TithiCategory;
  categoryMeaning: string;
  tithiStartLocal: string; // e.g. "2026-12-03 19:42"
  tithiEndLocal: string; // e.g. "2026-12-04 18:15"
  noonTithiDiffers: boolean;
  noonTithiLabel: string;
  sunSignName: string;
  moonSignIndex: number;
  moonSignName: string;
  moonNakshatraIndex: number;
  moonNakshatraName: string;
  moonNakshatraLord: GrahaId;
  moonPada: number;
  nityaYogaName: string;
  nityaYogaIndex: number; // 0..26
  karanaName: string;
  isVishtiBhadra: boolean;
  sunriseLocal: string;
  sunsetLocal: string;
  abhijitWindow: string;
  rahuKaalWindow: string;
  yamagandaWindow: string;
  gulikaWindow: string;
  observances: string[];
  significance: string;
  bestFor: string[];
  avoidFor: string[];
  // Optional personal overlay when an active Kundali chart is provided
  personalOverlay: {
    personName: string;
    tara: TaraMeta;
    chandraBalaHouse: number;
    isChandraAshtama: boolean;
    isJanmaStarReturn: boolean;
  } | null;
  nearbyKeyTithis: NearbyKeyTithi[];
}

const TITHI_NAMES = [
  'Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami',
  'Shashthi', 'Saptami', 'Ashtami', 'Navami', 'Dashami',
  'Ekadashi', 'Dwadashi', 'Trayodashi', 'Chaturdashi', 'Purnima',
  'Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami',
  'Shashthi', 'Saptami', 'Ashtami', 'Navami', 'Dashami',
  'Ekadashi', 'Dwadashi', 'Trayodashi', 'Chaturdashi', 'Amavasya',
] as const;

const TITHI_SANSKRIT = [
  'प्रतिपदा', 'द्वितीया', 'तृतीया', 'चतुर्थी', 'पञ्चमी',
  'षष्ठी', 'सप्तमी', 'अष्टमी', 'नवमी', 'दशमी',
  'एकादशी', 'द्वादशी', 'त्रयोदशी', 'चतुर्दशी', 'पूर्णिमा',
  'प्रतिपदा', 'द्वितीया', 'तृतीया', 'चतुर्थी', 'पञ्चमी',
  'षष्ठी', 'सप्तमी', 'अष्टमी', 'नवमी', 'दशमी',
  'एकादशी', 'द्वादशी', 'त्रयोदशी', 'चतुर्दशी', 'अमावस्या',
] as const;

// Classical ruling deities per Muhurta Chintamani / Dharma Sindhu (tithiInPaksha 1..15)
const TITHI_DEITY: readonly string[] = [
  'Agni (Fire)',          // 1 Pratipada
  'Brahma',               // 2 Dwitiya
  'Gauri (Parvati)',      // 3 Tritiya
  'Ganesha / Yama',       // 4 Chaturthi
  'Nagas / Serpent',      // 5 Panchami
  'Kartikeya (Skanda)',   // 6 Shashthi
  'Surya (Sun)',          // 7 Saptami
  'Shiva / Rudra',        // 8 Ashtami
  'Durga',                // 9 Navami
  'Yama / Dharmaraja',    // 10 Dashami
  'Vishnu / Vishwadevas', // 11 Ekadashi
  'Vishnu (Vamana)',      // 12 Dwadashi
  'Kamadeva / Shiva',     // 13 Trayodashi
  'Shiva / Kali',         // 14 Chaturdashi
  'Chandra / Pitris',     // 15 Purnima (override for Amavasya below)
];

const NITYA_YOGAS: readonly string[] = [
  'Vishkambha', 'Priti', 'Ayushman', 'Saubhagya', 'Shobhana', 'Atiganda',
  'Sukarma', 'Dhriti', 'Shoola', 'Ganda', 'Vriddhi', 'Dhruva',
  'Vyaghata', 'Harshana', 'Vajra', 'Siddhi', 'Vyatipata', 'Variyana',
  'Parigha', 'Shiva', 'Siddha', 'Sadhya', 'Shubha', 'Shukla',
  'Brahma', 'Indra', 'Vaidhriti',
];

const MOVABLE_KARANAS: readonly string[] = [
  'Bava', 'Balava', 'Kaulava', 'Taitila', 'Garaja', 'Vanija', 'Vishti (Bhadra)',
];

const RAHU_KAAL_SLOT: readonly number[] = [8, 2, 7, 5, 6, 4, 3];
const YAMAGANDA_SLOT: readonly number[] = [5, 4, 3, 2, 1, 7, 6];
const GULIKA_SLOT: readonly number[] = [7, 6, 5, 4, 3, 2, 1];

const NAK_SPAN = 360 / 27;

function tithiCategory(tithiInPaksha: number): { category: TithiCategory; meaning: string } {
  if ([1, 6, 11].includes(tithiInPaksha)) {
    return { category: 'Nanda', meaning: 'Joy, beginnings, devotion & upliftment' };
  }
  if ([2, 7, 12].includes(tithiInPaksha)) {
    return { category: 'Bhadra', meaning: 'Auspicious stability, wealth & constructive work' };
  }
  if ([3, 8, 13].includes(tithiInPaksha)) {
    return { category: 'Jaya', meaning: 'Victory, courage, overcoming obstacles & discipline' };
  }
  if ([4, 9, 14].includes(tithiInPaksha)) {
    return { category: 'Rikta', meaning: 'Empty — avoided for fresh worldly/financial starts' };
  }
  return { category: 'Purna', meaning: 'Fullness, completion, reflection & sacred closure' };
}

/**
 * Exact classical Karana (0..59 half-tithi index).
 * 0 = Kimstughna; 1..56 cycle through 7 movable Karanas; 57 = Shakuni; 58 = Chatushpada; 59 = Naga.
 */
function getKarana(halfTithiIndex: number): { name: string; isVishtiBhadra: boolean } {
  const idx = ((halfTithiIndex % 60) + 60) % 60;
  if (idx === 0) return { name: 'Kimstughna', isVishtiBhadra: false };
  if (idx === 57) return { name: 'Shakuni', isVishtiBhadra: false };
  if (idx === 58) return { name: 'Chatushpada', isVishtiBhadra: false };
  if (idx === 59) return { name: 'Naga', isVishtiBhadra: false };
  const name = MOVABLE_KARANAS[(idx - 1) % 7];
  return { name, isVishtiBhadra: name.startsWith('Vishti') };
}

function getElongationDeg(utcDate: Date): number {
  const t = Astronomy.MakeTime(utcDate);
  const sunTrop = normalizeDeg(Astronomy.Ecliptic(Astronomy.GeoVector(Astronomy.Body.Sun, t, true)).elon);
  const moonTrop = normalizeDeg(Astronomy.Ecliptic(Astronomy.GeoVector(Astronomy.Body.Moon, t, true)).elon);
  return normalizeDeg(moonTrop - sunTrop);
}

function getSkySnapshot(utcDate: Date, ayanamsha: AyanamshaType) {
  const t = Astronomy.MakeTime(utcDate);
  const ayan = computeAyanamsha(t, ayanamsha);
  const sunTrop = normalizeDeg(Astronomy.Ecliptic(Astronomy.GeoVector(Astronomy.Body.Sun, t, true)).elon);
  const moonTrop = normalizeDeg(Astronomy.Ecliptic(Astronomy.GeoVector(Astronomy.Body.Moon, t, true)).elon);
  const sunSid = normalizeDeg(sunTrop - ayan);
  const moonSid = normalizeDeg(moonTrop - ayan);
  const elongation = normalizeDeg(moonTrop - sunTrop);
  const tithiIndex0 = Math.min(29, Math.floor(elongation / 12)); // 0..29
  const halfTithiIndex = Math.min(59, Math.floor(elongation / 6)); // 0..59
  const nityaYogaIndex = Math.min(26, Math.floor(normalizeDeg(sunSid + moonSid) / NAK_SPAN));
  const moonSignIndex = Math.floor(moonSid / 30);
  const sunSignIndex = Math.floor(sunSid / 30);
  const moonNakshatraIndex = Math.min(26, Math.floor(moonSid / NAK_SPAN));
  const moonPada = Math.min(4, Math.floor((moonSid - moonNakshatraIndex * NAK_SPAN) / (NAK_SPAN / 4)) + 1);
  return {
    elongation,
    tithiIndex0,
    tithiNumber: tithiIndex0 + 1,
    halfTithiIndex,
    nityaYogaIndex,
    moonSignIndex,
    sunSignIndex,
    moonNakshatraIndex,
    moonPada,
  };
}

/**
 * Finds the exact UTC instant when lunar elongation crosses `targetDeg` (multiple of 12°)
 * searching in direction `dir` (-1 backward, +1 forward) from `refUtc`.
 */
function findElongationCrossing(refUtc: Date, targetDeg: number, dir: -1 | 1): Date {
  const target = normalizeDeg(targetDeg);
  const signedDiff = (deg: number) => {
    let d = deg - target;
    while (d > 180) d -= 360;
    while (d < -180) d += 360;
    return d;
  };

  const stepMs = 3600 * 1000; // 1 hour step
  let prevMs = refUtc.getTime();
  let prevDiff = signedDiff(getElongationDeg(new Date(prevMs)));

  for (let i = 1; i <= 40; i++) {
    const curMs = refUtc.getTime() + dir * i * stepMs;
    const curDiff = signedDiff(getElongationDeg(new Date(curMs)));
    if ((prevDiff <= 0 && curDiff >= 0) || (prevDiff >= 0 && curDiff <= 0)) {
      let lo = Math.min(prevMs, curMs);
      let hi = Math.max(prevMs, curMs);
      let loDiff = signedDiff(getElongationDeg(new Date(lo)));
      for (let b = 0; b < 18; b++) {
        const mid = Math.floor((lo + hi) / 2);
        const midDiff = signedDiff(getElongationDeg(new Date(mid)));
        if ((loDiff <= 0 && midDiff >= 0) || (loDiff >= 0 && midDiff <= 0)) {
          hi = mid;
        } else {
          lo = mid;
          loDiff = midDiff;
        }
      }
      return new Date(hi);
    }
    prevMs = curMs;
    prevDiff = curDiff;
  }
  return refUtc;
}

function fmtLocalDateTime(utcDate: Date, timeZone: string): string {
  const offMin = getTimeZoneOffsetMinutes(utcDate, timeZone);
  const d = new Date(utcDate.getTime() + offMin * 60000);
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mi = String(d.getUTCMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${mi}`;
}

function fmtLocalHHMM(utcDate: Date, timeZone: string): string {
  return fmtLocalDateTime(utcDate, timeZone).slice(11);
}

function windowStr(
  sunriseUtc: Date,
  sunsetUtc: Date,
  startFrac: number,
  endFrac: number,
  tz: string
): string {
  const span = sunsetUtc.getTime() - sunriseUtc.getTime();
  return `${fmtLocalHHMM(new Date(sunriseUtc.getTime() + span * startFrac), tz)}–${fmtLocalHHMM(
    new Date(sunriseUtc.getTime() + span * endFrac),
    tz
  )}`;
}

function getSunRiseSet(dateStr: string, lat: number, lon: number, tz: string) {
  const startOfDay = localDateTimeToUtc(dateStr, '00:05:00', tz).utcDate;
  const observer = new Astronomy.Observer(lat, lon, 0);
  let rise: Date | null = null;
  let set: Date | null = null;
  try {
    const r = Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, +1, startOfDay, 1);
    const s = Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, -1, r ? r.date : startOfDay, 1);
    rise = r?.date ?? null;
    set = s?.date ?? null;
  } catch {
    // Polar fallback below
  }
  if (!rise || !set || set.getTime() <= rise.getTime()) {
    rise = localDateTimeToUtc(dateStr, '06:00:00', tz).utcDate;
    set = localDateTimeToUtc(dateStr, '18:00:00', tz).utcDate;
  }
  return { sunriseUtc: rise, sunsetUtc: set };
}

function buildObservances(tithiNumber: number, tithiInPaksha: number, paksha: 'Shukla' | 'Krishna', isVishti: boolean) {
  const obs: string[] = [];
  if (tithiNumber === 30) obs.push('Amavasya');
  if (tithiNumber === 15) obs.push('Purnima');
  if (tithiNumber === 11 || tithiNumber === 26) obs.push(`${paksha} Ekadashi`);
  if (tithiNumber === 13 || tithiNumber === 28) obs.push(`${paksha} Pradosh Vrat`);
  if (tithiNumber === 29) obs.push('Masik Shivaratri');
  if (tithiNumber === 4) obs.push('Vinayaka Chaturthi');
  if (tithiNumber === 19) obs.push('Sankashti Chaturthi');
  if ([4, 9, 14].includes(tithiInPaksha)) obs.push('Rikta Tithi');
  if (isVishti) obs.push('Bhadra (Vishti Karana)');
  return obs;
}

function buildGuidance(
  tithiNumber: number,
  tithiInPaksha: number,
  paksha: 'Shukla' | 'Krishna',
  category: TithiCategory,
  isVishti: boolean
): { significance: string; bestFor: string[]; avoidFor: string[] } {
  const bestFor: string[] = [];
  const avoidFor: string[] = [];
  let significance = '';

  if (tithiNumber === 30) {
    significance = 'Amavasya (New Moon) concludes Krishna Paksha — traditionally revered for Pitru Tarpan (ancestral remembrance), quiet meditation, and charity.';
    bestFor.push('Pitru Tarpan, ancestral remembrance, and Annadaan (food charity).');
    bestFor.push('Deep rest, decluttering, quiet dhyana, and internal reset.');
    avoidFor.push('Launching brand-new business, marriage, or speculative financial ventures.');
  } else if (tithiNumber === 15) {
    significance = 'Purnima (Full Moon) peaks Shukla Paksha — luminous clarity ideal for gratitude, Satyanarayan puja, spiritual study, and completion.';
    bestFor.push('Meditation, gratitude practices, charity, and community gatherings.');
    bestFor.push('Completing creative or spiritual cycles and calm family rituals.');
    avoidFor.push('Impulsive emotional arguments — lunar sensitivity peaks today.');
  } else if (tithiNumber === 11 || tithiNumber === 26) {
    significance = `${paksha} Ekadashi is dedicated to Lord Vishnu — one of the most honored days for sattvic fasting, japa, and mental discipline.`;
    bestFor.push('Ekadashi vrat / light sattvic eating, Vishnu Sahasranama, and mantra japa.');
    bestFor.push('Clear-minded planning, self-restraint, and charitable service.');
    avoidFor.push('Heavy indulgence, conflict, or unnecessary sensory overload.');
  } else if (tithiNumber === 13 || tithiNumber === 28) {
    significance = `${paksha} Pradosh Vrat (Trayodashi) honors Lord Shiva at dusk — classically practiced to release lingering obstacles and restore calm.`;
    bestFor.push('Evening dusk prayers (Pradosh Kaal) and chanting Om Namah Shivaya.');
    bestFor.push('Reconciliation, steady agreements, and healing intentions.');
    avoidFor.push('Harsh words or neglecting evening wind-down.');
  } else if (category === 'Rikta') {
    significance = `${paksha} ${TITHI_NAMES[tithiNumber - 1]} is a Rikta ("empty") tithi — avoided for fresh worldly starts, though ${tithiInPaksha === 4 ? 'Ganesha worship' : tithiInPaksha === 9 ? 'Durga/strength practice' : 'Shiva/detachment sadhana'} suits it well.`;
    bestFor.push('Closing old tasks, audits, cleaning, and protective deity prayers.');
    avoidFor.push('Fresh major investments, contracts, weddings, or housewarmings.');
  } else if (category === 'Bhadra' || category === 'Nanda') {
    significance = `${paksha} ${TITHI_NAMES[tithiNumber - 1]} falls in the auspicious ${category} group — supportive for constructive starts and measured growth.`;
    bestFor.push('Starting healthy routines, planning, learning, and constructive meetings.');
    bestFor.push('Financial discipline, creative work, and family warmth.');
    if (paksha === 'Krishna') avoidFor.push('Over-extending energy late in the waning fortnight.');
  } else {
    significance = `${paksha} ${TITHI_NAMES[tithiNumber - 1]} is a Jaya ("victory") tithi — favorable for disciplined execution, courage, and overcoming pending hurdles.`;
    bestFor.push('Addressing tough pending work, physical training, and decisive follow-through.');
    avoidFor.push('Hasty conflict — channel determination constructively.');
  }

  if (isVishti) {
    avoidFor.push('Vishti (Bhadra) Karana is active at sunrise — pause auspicious ceremonies until it passes.');
  }

  return { significance, bestFor, avoidFor };
}

/**
 * Computes complete authentic Panchang & Tithi details (historical, present, or future)
 * for any local calendar date and location, with exact Tithi start/end local times
 * and optional Navatara / Chandra Bala overlay for an active Kundali chart.
 */
export function lookupTithiByDate(
  dateStr: string,
  location: TithiLookupLocation,
  options?: { activeChart?: KundaliChart | null; todayRefStr?: string }
): TithiLookupReport {
  const { placeLabel, latitude, longitude, timezone, ayanamsha } = location;
  const todayStr =
    options?.todayRefStr ??
    (() => {
      const n = new Date();
      return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`;
    })();
  const dateRelation: 'past' | 'today' | 'upcoming' =
    dateStr < todayStr ? 'past' : dateStr === todayStr ? 'today' : 'upcoming';

  const { sunriseUtc, sunsetUtc } = getSunRiseSet(dateStr, latitude, longitude, timezone);
  const noonUtc = localDateTimeToUtc(dateStr, '12:00:00', timezone).utcDate;

  // Traditional Indian calendar uses Udaya Tithi (Tithi prevailing at local sunrise)
  const riseSky = getSkySnapshot(sunriseUtc, ayanamsha);
  const noonSky = getSkySnapshot(noonUtc, ayanamsha);

  const tithiIndex0 = riseSky.tithiIndex0;
  const tithiNumber = riseSky.tithiNumber;
  const paksha: 'Shukla' | 'Krishna' = tithiNumber <= 15 ? 'Shukla' : 'Krishna';
  const tithiInPaksha = tithiNumber <= 15 ? tithiNumber : tithiNumber - 15;
  const tithiName = TITHI_NAMES[tithiIndex0];
  const sanskritName = TITHI_SANSKRIT[tithiIndex0];
  const deity = tithiNumber === 30 ? 'Pitris (Ancestors)' : TITHI_DEITY[tithiInPaksha - 1];
  const { category, meaning: categoryMeaning } = tithiCategory(tithiInPaksha);

  // Exact Tithi start & end boundaries (elongation crossing multiple of 12°)
  const tithiStartUtc = findElongationCrossing(sunriseUtc, tithiIndex0 * 12, -1);
  const tithiEndUtc = findElongationCrossing(sunriseUtc, ((tithiIndex0 + 1) % 30) * 12, +1);

  const noonPaksha = noonSky.tithiNumber <= 15 ? 'Shukla' : 'Krishna';
  const noonTithiDiffers = noonSky.tithiNumber !== tithiNumber;
  const noonTithiLabel = `${noonPaksha} ${TITHI_NAMES[noonSky.tithiIndex0]}`;

  const [yy, mm, dd] = dateStr.split('-').map(Number);
  const weekdayIdx = new Date(Date.UTC(yy, mm - 1, dd)).getUTCDay();
  const weekdayName = VARA_NAMES[weekdayIdx];
  const weekdayLord = VARA_LORDS[weekdayIdx];

  const moonNakMeta = NAKSHATRAS[riseSky.moonNakshatraIndex];
  const karana = getKarana(riseSky.halfTithiIndex);
  const observances = buildObservances(tithiNumber, tithiInPaksha, paksha, karana.isVishtiBhadra);
  const { significance, bestFor, avoidFor } = buildGuidance(
    tithiNumber,
    tithiInPaksha,
    paksha,
    category,
    karana.isVishtiBhadra
  );

  // Optional personal overlay from active Kundali
  let personalOverlay: TithiLookupReport['personalOverlay'] = null;
  if (options?.activeChart) {
    const natalMoon = options.activeChart.planets.find((p) => p.id === 'Moon')!;
    const taraIdx = ((riseSky.moonNakshatraIndex - natalMoon.nakshatraIndex + 27) % 27) % 9;
    const chandraBalaHouse = ((riseSky.moonSignIndex - natalMoon.signIndex + 12) % 12) + 1;
    personalOverlay = {
      personName: formatProfileName(options.activeChart.input.name) || 'Active Chart',
      tara: NAVATARA_META[taraIdx],
      chandraBalaHouse,
      isChandraAshtama: chandraBalaHouse === 8,
      isJanmaStarReturn: riseSky.moonNakshatraIndex === natalMoon.nakshatraIndex,
    };
  }

  // Scan ±18 days for nearby key sacred tithis (Ekadashi, Purnima, Amavasya, Pradosh)
  const nearbyKeyTithis: NearbyKeyTithi[] = [];
  for (let delta = -18; delta <= 18; delta++) {
    if (delta === 0) continue;
    const dStr = addDaysToDateStr(dateStr, delta);
    const dNoon = localDateTimeToUtc(dStr, '12:00:00', timezone).utcDate;
    const dSky = getSkySnapshot(dNoon, ayanamsha);
    let label: string | null = null;
    if (dSky.tithiNumber === 30) label = 'Amavasya';
    else if (dSky.tithiNumber === 15) label = 'Purnima';
    else if (dSky.tithiNumber === 11 || dSky.tithiNumber === 26) label = 'Ekadashi';
    else if (dSky.tithiNumber === 13 || dSky.tithiNumber === 28) label = 'Pradosh';
    if (label) {
      const p: 'Shukla' | 'Krishna' = dSky.tithiNumber <= 15 ? 'Shukla' : 'Krishna';
      nearbyKeyTithis.push({
        dateStr: dStr,
        label,
        paksha: p,
        tithiName: TITHI_NAMES[dSky.tithiIndex0],
        daysFromSelected: delta,
      });
    }
  }

  return {
    dateStr,
    weekdayName,
    weekdayLord,
    locationLabel: placeLabel,
    timezone,
    dateRelation,
    paksha,
    tithiNumber,
    tithiInPaksha,
    tithiName,
    sanskritName,
    deity,
    category,
    categoryMeaning,
    tithiStartLocal: fmtLocalDateTime(tithiStartUtc, timezone),
    tithiEndLocal: fmtLocalDateTime(tithiEndUtc, timezone),
    noonTithiDiffers,
    noonTithiLabel,
    sunSignName: RASHIS[riseSky.sunSignIndex].name,
    moonSignIndex: riseSky.moonSignIndex,
    moonSignName: RASHIS[riseSky.moonSignIndex].name,
    moonNakshatraIndex: riseSky.moonNakshatraIndex,
    moonNakshatraName: moonNakMeta.name,
    moonNakshatraLord: moonNakMeta.lord,
    moonPada: riseSky.moonPada,
    nityaYogaName: NITYA_YOGAS[riseSky.nityaYogaIndex],
    nityaYogaIndex: riseSky.nityaYogaIndex,
    karanaName: karana.name,
    isVishtiBhadra: karana.isVishtiBhadra,
    sunriseLocal: fmtLocalHHMM(sunriseUtc, timezone),
    sunsetLocal: fmtLocalHHMM(sunsetUtc, timezone),
    abhijitWindow: windowStr(sunriseUtc, sunsetUtc, 7 / 15, 8 / 15, timezone),
    rahuKaalWindow: windowStr(sunriseUtc, sunsetUtc, (RAHU_KAAL_SLOT[weekdayIdx] - 1) / 8, RAHU_KAAL_SLOT[weekdayIdx] / 8, timezone),
    yamagandaWindow: windowStr(sunriseUtc, sunsetUtc, (YAMAGANDA_SLOT[weekdayIdx] - 1) / 8, YAMAGANDA_SLOT[weekdayIdx] / 8, timezone),
    gulikaWindow: windowStr(sunriseUtc, sunsetUtc, (GULIKA_SLOT[weekdayIdx] - 1) / 8, GULIKA_SLOT[weekdayIdx] / 8, timezone),
    observances,
    significance,
    bestFor,
    avoidFor,
    personalOverlay,
    nearbyKeyTithis,
  };
}
