import * as Astronomy from 'astronomy-engine';
import { computeAyanamsha, normalizeDeg } from './ayanamsha';
import { GRAHA_META, GRAHA_ORDER, NAKSHATRAS, RASHIS } from './constants';
import { computeVimshottariDasha } from './dasha';
import type { VimshottariTimeline } from './dasha';
import { getNaturalRelation } from './matchmaking';
import type { FriendshipRelation } from './matchmaking';
import { getTimeZoneOffsetMinutes, localDateTimeToUtc } from './timezone';
import type { GrahaId, KundaliChart } from './types';

export type FocusDomain = 'overall' | 'financial' | 'professional' | 'health';
export type ActionZone = 'peak' | 'supportive' | 'neutral' | 'hibernation';
export type CalendarMode = 'gregorian' | 'hindu';

export interface TaraMeta {
  index: number; // 0..8
  name: string;
  sanskrit: string;
  meaning: string;
  quality: 'auspicious' | 'mixed' | 'caution';
  baseScore: number;
  guidance: string;
  financialTip: string;
  careerTip: string;
  healthTip: string;
}

export const NAVATARA_META: readonly TaraMeta[] = [
  {
    index: 0,
    name: 'Janma',
    sanskrit: 'जन्म तारा',
    meaning: 'Birth Star (Self & Identity)',
    quality: 'mixed',
    baseScore: 52,
    guidance: 'Self-focus & reflection; avoid big risky bets.',
    financialTip: 'Review budgets & holdings; avoid impulsive speculation.',
    careerTip: 'Focus on personal planning and inner clarity.',
    healthTip: 'Protect sleep and watch sensitivity to stress.',
  },
  {
    index: 1,
    name: 'Sampat',
    sanskrit: 'सम्पत् तारा',
    meaning: 'Wealth & Prosperity',
    quality: 'auspicious',
    baseScore: 92,
    guidance: 'Strong for wealth, financial planning & constructive starts.',
    financialTip: 'Favorable for long-term investments, savings & invoicing.',
    careerTip: 'Strong for revenue discussions, pitches & growth.',
    healthTip: 'Vitality feels steady and restorative.',
  },
  {
    index: 2,
    name: 'Vipat',
    sanskrit: 'विपत् तारा',
    meaning: 'Danger / Sudden Obstacles',
    quality: 'caution',
    baseScore: 22,
    guidance: 'Obstacle-prone; pause major investments or confrontations.',
    financialTip: 'Avoid fresh high-risk trades or unverified deals.',
    careerTip: 'Double-check details; delay irreversible launches.',
    healthTip: 'Avoid rushing, physical strain, or risky travel.',
  },
  {
    index: 3,
    name: 'Kshema',
    sanskrit: 'क्षेम तारा',
    meaning: 'Well-Being & Protection',
    quality: 'auspicious',
    baseScore: 84,
    guidance: 'Protective & steady; good for health, stability & family.',
    financialTip: 'Good for conservative assets, insurance & consolidation.',
    careerTip: 'Steady progress, team trust & system building.',
    healthTip: 'Ideal for check-ups, recovery & healthy routines.',
  },
  {
    index: 4,
    name: 'Pratyari',
    sanskrit: 'प्रत्यरि तारा',
    meaning: 'Opposition & Friction',
    quality: 'caution',
    baseScore: 28,
    guidance: 'Friction/resistance; avoid negotiations or rushed commitments.',
    financialTip: 'Hold back from emotional buying or heated disputes.',
    careerTip: 'Expect pushback; listen carefully before reacting.',
    healthTip: 'De-escalate tension; light grounding exercise helps.',
  },
  {
    index: 5,
    name: 'Sadhaka',
    sanskrit: 'साधक तारा',
    meaning: 'Achievement & Mastery',
    quality: 'auspicious',
    baseScore: 90,
    guidance: 'High achievement; ideal for career milestones & execution.',
    financialTip: 'Supportive for goal-driven financial steps & approvals.',
    careerTip: 'Peak day for hard tasks, interviews & launches.',
    healthTip: 'Strong stamina for disciplined training.',
  },
  {
    index: 6,
    name: 'Naidhana',
    sanskrit: 'नैधन (वध) तारा',
    meaning: 'Depletion / Hibernation',
    quality: 'caution',
    baseScore: 12,
    guidance: 'Lowest energy; prioritize rest, preservation & hibernation.',
    financialTip: 'Pause fresh capital risk; focus strictly on preservation.',
    careerTip: 'Keep schedule light; handle routine audits & cleanup.',
    healthTip: 'Rest early, hydrate well & avoid over-exertion.',
  },
  {
    index: 7,
    name: 'Mitra',
    sanskrit: 'मित्र तारा',
    meaning: 'Friendly Support',
    quality: 'auspicious',
    baseScore: 78,
    guidance: 'Friendly & cooperative; strong for teamwork & partnerships.',
    financialTip: 'Good for advisor reviews & joint financial planning.',
    careerTip: 'Ideal for networking, mentoring & collaboration.',
    healthTip: 'Balanced mood; social walks & light activity lift energy.',
  },
  {
    index: 8,
    name: 'Parama Mitra',
    sanskrit: 'परम मित्र तारा',
    meaning: 'Best Friend / Peak Grace',
    quality: 'auspicious',
    baseScore: 95,
    guidance: 'Peak support; favorable for key decisions & long-term growth.',
    financialTip: 'Prime window for thoughtful, well-researched commitments.',
    careerTip: 'Excellent for major presentations, partnerships & starts.',
    healthTip: 'Uplifting vitality & restorative calm.',
  },
] as const;

export interface PersonalNavataraRow {
  tara: TaraMeta;
  nakshatras: string[]; // the 3 personal nakshatras belonging to this Tara
}

/**
 * Maps all 27 Nakshatras into the user's personal 9-Tara Navatara Chakra
 * starting from their Janma (birth) Nakshatra.
 */
export function buildPersonalNavatara(birthNakIndex: number): PersonalNavataraRow[] {
  return NAVATARA_META.map((tara) => ({
    tara,
    nakshatras: [0, 9, 18].map(
      (offset) => NAKSHATRAS[(birthNakIndex + tara.index + offset) % 27].name
    ),
  }));
}

const VARA_LORDS: readonly GrahaId[] = [
  'Sun',     // Sunday
  'Moon',    // Monday
  'Mars',    // Tuesday
  'Mercury', // Wednesday
  'Jupiter', // Thursday
  'Venus',   // Friday
  'Saturn',  // Saturday
];
const VARA_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
// Chaldean planetary hour sequence (slowest to fastest)
const HORA_SEQUENCE: readonly GrahaId[] = [
  'Saturn', 'Jupiter', 'Mars', 'Sun', 'Venus', 'Mercury', 'Moon',
];

// Rahu Kaal, Yamaganda, and Gulika Kaal 1-indexed segments out of 8 daytime divisions (Sun=0 .. Sat=6)
const RAHU_KAAL_SLOT: readonly number[] = [8, 2, 7, 5, 6, 4, 3];
const YAMAGANDA_SLOT: readonly number[] = [5, 4, 3, 2, 1, 7, 6];
const GULIKA_SLOT: readonly number[] = [7, 6, 5, 4, 3, 2, 1];

const TITHI_NAMES = [
  'Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami',
  'Shashthi', 'Saptami', 'Ashtami', 'Navami', 'Dashami',
  'Ekadashi', 'Dwadashi', 'Trayodashi', 'Chaturdashi', 'Purnima',
  'Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami',
  'Shashthi', 'Saptami', 'Ashtami', 'Navami', 'Dashami',
  'Ekadashi', 'Dwadashi', 'Trayodashi', 'Chaturdashi', 'Amavasya',
];
// Rikta (empty) tithis traditionally avoided for new financial starts: 4, 9, 14 in each paksha
const RIKTA_TITHIS = new Set([4, 9, 14, 19, 24, 29]);

export interface DomainScores {
  overall: number;
  financial: number;
  professional: number;
  health: number;
}

export interface TimeWindow {
  label: string;
  startLocal: string; // HH:MM
  endLocal: string; // HH:MM
  startMinutes: number;
  endMinutes: number;
  tone: 'benefic' | 'malefic' | 'caution';
}

export interface HoraSlot {
  hourIndex: number; // 0..23
  startLocal: string;
  endLocal: string;
  lord: GrahaId;
  relationToJanma: FriendshipRelation;
  inRahuKaal: boolean;
  inAbhijit: boolean;
  inYamaganda: boolean;
  scores: DomainScores;
  zone: ActionZone;
}

export interface DailyTimingReport {
  dateStr: string; // YYYY-MM-DD
  weekdayName: string;
  weekdayLord: GrahaId;
  paksha: 'Shukla' | 'Krishna';
  tithiNumber: number; // 1..30
  tithiInPaksha: number; // 1..15
  tithiName: string;
  isRiktaTithi: boolean;
  moonSignIndex: number;
  moonSignName: string;
  moonNakshatraIndex: number;
  moonNakshatraName: string;
  moonNakshatraLord: GrahaId;
  moonPada: number;
  tara: TaraMeta;
  chandraBalaHouse: number; // 1..12 from natal Moon
  isChandraAshtama: boolean;
  varaRelation: FriendshipRelation;
  nakLordRelation: FriendshipRelation;
  dashaAlignmentLabel: string;
  sunriseLocal: string;
  sunsetLocal: string;
  abhijit: TimeWindow;
  rahuKaal: TimeWindow;
  yamaganda: TimeWindow;
  gulikaKaal: TimeWindow;
  scores: DomainScores;
  zone: ActionZone;
  zoneLabel: string;
  bestFor: string[];
  avoidFor: string[];
  hourlyPulse: HoraSlot[];
  headline: string;
}

export interface NakshatraPlanetCompat {
  planet: GrahaId;
  sanskritName: string;
  symbol: string;
  color: string;
  relationToJanmaLord: FriendshipRelation;
  relationLabel: string;
  inCurrentDasha: 'MD' | 'AD' | 'PD' | null;
  todayRole: string | null;
  financialHint: string;
  healthHint: string;
}

export interface HinduCycleInfo {
  label: string;
  startDateStr: string;
  endDateStr: string;
  days: DailyTimingReport[];
}

function clamp(v: number, min = 5, max = 98): number {
  return Math.max(min, Math.min(max, Math.round(v)));
}

export function scoreToZone(score: number): { zone: ActionZone; label: string } {
  if (score >= 78) return { zone: 'peak', label: 'Peak Active' };
  if (score >= 60) return { zone: 'supportive', label: 'Supportive' };
  if (score >= 42) return { zone: 'neutral', label: 'Steady / Pause' };
  return { zone: 'hibernation', label: 'Hibernation / Caution' };
}

function relationBoost(rel: FriendshipRelation, scale: number): number {
  if (rel === 'friend') return scale;
  if (rel === 'enemy') return -scale;
  return 0;
}

function formatLocalHHMM(utcDate: Date, timeZone: string): { hhmm: string; minutes: number } {
  const offsetMin = getTimeZoneOffsetMinutes(utcDate, timeZone);
  const localMs = utcDate.getTime() + offsetMin * 60000;
  const d = new Date(localMs);
  const hh = d.getUTCHours();
  const mm = d.getUTCMinutes();
  return {
    hhmm: `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`,
    minutes: hh * 60 + mm,
  };
}

function formatDateStr(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function addDaysToDateStr(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return formatDateStr(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

function makeWindowFromFraction(
  label: string,
  sunriseUtc: Date,
  sunsetUtc: Date,
  startFrac: number,
  endFrac: number,
  timeZone: string,
  tone: TimeWindow['tone']
): TimeWindow {
  const spanMs = sunsetUtc.getTime() - sunriseUtc.getTime();
  const sDate = new Date(sunriseUtc.getTime() + spanMs * startFrac);
  const eDate = new Date(sunriseUtc.getTime() + spanMs * endFrac);
  const s = formatLocalHHMM(sDate, timeZone);
  const e = formatLocalHHMM(eDate, timeZone);
  return {
    label,
    startLocal: s.hhmm,
    endLocal: e.hhmm,
    startMinutes: s.minutes,
    endMinutes: e.minutes,
    tone,
  };
}

function getLocalSunEvents(
  dateStr: string,
  latitude: number,
  longitude: number,
  timeZone: string
): { sunriseUtc: Date; sunsetUtc: Date } {
  const startOfDay = localDateTimeToUtc(dateStr, '00:05:00', timeZone).utcDate;
  const observer = new Astronomy.Observer(latitude, longitude, 0);

  let sunriseUtc: Date | null = null;
  let sunsetUtc: Date | null = null;

  try {
    const rise = Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, +1, startOfDay, 1);
    const set = Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, -1, rise ? rise.date : startOfDay, 1);
    sunriseUtc = rise?.date ?? null;
    sunsetUtc = set?.date ?? null;
  } catch {
    // Polar fallback below
  }

  if (!sunriseUtc || !sunsetUtc || sunsetUtc.getTime() <= sunriseUtc.getTime()) {
    sunriseUtc = localDateTimeToUtc(dateStr, '06:00:00', timeZone).utcDate;
    sunsetUtc = localDateTimeToUtc(dateStr, '18:00:00', timeZone).utcDate;
  }

  return { sunriseUtc, sunsetUtc };
}

function getTransitMoonAndSun(utcDate: Date, ayanamshaType: KundaliChart['input']['ayanamsha']) {
  const t = Astronomy.MakeTime(utcDate);
  const ayan = computeAyanamsha(t, ayanamshaType);
  const sunTrop = normalizeDeg(Astronomy.Ecliptic(Astronomy.GeoVector(Astronomy.Body.Sun, t, true)).elon);
  const moonTrop = normalizeDeg(Astronomy.Ecliptic(Astronomy.GeoVector(Astronomy.Body.Moon, t, true)).elon);

  const sunSid = normalizeDeg(sunTrop - ayan);
  const moonSid = normalizeDeg(moonTrop - ayan);

  const elongation = normalizeDeg(moonTrop - sunTrop);
  const tithiNumber = Math.min(30, Math.floor(elongation / 12) + 1); // 1..30
  const paksha: 'Shukla' | 'Krishna' = tithiNumber <= 15 ? 'Shukla' : 'Krishna';
  const tithiInPaksha = tithiNumber <= 15 ? tithiNumber : tithiNumber - 15;
  const tithiName = TITHI_NAMES[tithiNumber - 1];

  const moonSignIndex = Math.floor(moonSid / 30);
  const nakSpan = 360 / 27;
  const moonNakshatraIndex = Math.min(26, Math.floor(moonSid / nakSpan));
  const moonPada = Math.min(4, Math.floor((moonSid - moonNakshatraIndex * nakSpan) / (nakSpan / 4)) + 1);

  return {
    sunSid,
    moonSid,
    tithiNumber,
    tithiInPaksha,
    paksha,
    tithiName,
    moonSignIndex,
    moonNakshatraIndex,
    moonPada,
  };
}

function rangesOverlap(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && bStart < aEnd;
}

const PLANET_FINANCIAL_HINTS: Record<GrahaId, string> = {
  Sun: 'Authority, government & leadership investments',
  Moon: 'Short-term sentiment, liquids & consumer demand',
  Mars: 'High-conviction action; avoid impulsive speculation',
  Mercury: 'Analytics, trading plans, contracts & communication',
  Jupiter: 'Long-term wealth, compounding, education & ethics',
  Venus: 'Luxury, design, partnerships & balanced valuation',
  Saturn: 'Patience, defensive assets, discipline & slow build',
  Rahu: 'Innovation/volatility; strict risk caps required',
  Ketu: 'Detachment & audit; prune underperforming habits',
};

const PLANET_HEALTH_HINTS: Record<GrahaId, string> = {
  Sun: 'Vitality, heart, spine & morning sunlight',
  Moon: 'Hydration, sleep rhythm & emotional balance',
  Mars: 'Energy, stamina, blood pressure & avoiding haste',
  Mercury: 'Nervous system, breathwork & mental rest',
  Jupiter: 'Immunity, liver care & optimistic routines',
  Venus: 'Restorative comfort, hormonal & kidney balance',
  Saturn: 'Joints, posture, recovery & consistent schedule',
  Rahu: 'Irregular sleep/screen fatigue; grounding helps',
  Ketu: 'Quiet meditation, gut care & gentle pacing',
};

/**
 * Computes the complete Vedic Guru daily timing report for one local calendar date.
 */
export function computeDailyTiming(
  chart: KundaliChart,
  dateStr: string,
  dashaTimeline?: VimshottariTimeline
): DailyTimingReport {
  const { latitude, longitude, timezone, ayanamsha } = chart.input;
  const natalMoon = chart.planets.find((p) => p.id === 'Moon')!;
  const janmaLord = natalMoon.nakshatraLord;
  const dasha = dashaTimeline ?? computeVimshottariDasha(chart, { asOfDate: new Date(`${dateStr}T12:00:00Z`) });

  // Evaluate Moon/Tithi at local solar noon for stable daily panchang reading
  const noonUtc = localDateTimeToUtc(dateStr, '12:00:00', timezone).utcDate;
  const sky = getTransitMoonAndSun(noonUtc, ayanamsha);
  const { sunriseUtc, sunsetUtc } = getLocalSunEvents(dateStr, latitude, longitude, timezone);

  // Weekday based on local calendar date (not UTC shift)
  const [yy, mm, dd] = dateStr.split('-').map(Number);
  const weekdayIdx = new Date(Date.UTC(yy, mm - 1, dd)).getUTCDay();
  const weekdayName = VARA_NAMES[weekdayIdx];
  const weekdayLord = VARA_LORDS[weekdayIdx];

  // Navatara index from Janma Nakshatra (0=Janma .. 8=Parama Mitra)
  const taraIdx = ((sky.moonNakshatraIndex - natalMoon.nakshatraIndex + 27) % 27) % 9;
  const tara = NAVATARA_META[taraIdx];

  const chandraBalaHouse = ((sky.moonSignIndex - natalMoon.signIndex + 12) % 12) + 1;
  const isChandraAshtama = chandraBalaHouse === 8;

  const moonNakMeta = NAKSHATRAS[sky.moonNakshatraIndex];
  const varaRelation = getNaturalRelation(janmaLord, weekdayLord);
  const nakLordRelation = getNaturalRelation(janmaLord, moonNakMeta.lord);

  // Running Dasha alignment with Janma Nakshatra Lord
  const mdLord = dasha.currentMahadasha?.lord;
  const adLord = dasha.currentAntardasha?.lord;
  const pdLord = dasha.currentPratyantardasha?.lord;
  const mdBoost = mdLord ? relationBoost(getNaturalRelation(janmaLord, mdLord), 6) : 0;
  const adBoost = adLord ? relationBoost(getNaturalRelation(janmaLord, adLord), 5) : 0;
  const dashaBoost = mdBoost + adBoost;

  const dashaAlignmentLabel =
    dashaBoost >= 6
      ? `Supportive (${mdLord ?? '—'}–${adLord ?? '—'})`
      : dashaBoost <= -6
      ? `Demanding (${mdLord ?? '—'}–${adLord ?? '—'})`
      : `Balanced (${mdLord ?? '—'}–${adLord ?? '—'})`;

  // Muhurta windows from actual local sunrise & sunset
  const rahuSlot = RAHU_KAAL_SLOT[weekdayIdx];
  const yamaSlot = YAMAGANDA_SLOT[weekdayIdx];
  const gulikaSlot = GULIKA_SLOT[weekdayIdx];

  const rahuKaal = makeWindowFromFraction('Rahu Kaal', sunriseUtc, sunsetUtc, (rahuSlot - 1) / 8, rahuSlot / 8, timezone, 'malefic');
  const yamaganda = makeWindowFromFraction('Yamaganda', sunriseUtc, sunsetUtc, (yamaSlot - 1) / 8, yamaSlot / 8, timezone, 'caution');
  const gulikaKaal = makeWindowFromFraction('Gulika Kaal', sunriseUtc, sunsetUtc, (gulikaSlot - 1) / 8, gulikaSlot / 8, timezone, 'caution');
  // Abhijit Muhurta = 8th of 15 daytime Muhurtas (centered on local solar noon)
  const abhijit = makeWindowFromFraction('Abhijit Muhurta', sunriseUtc, sunsetUtc, 7 / 15, 8 / 15, timezone, 'benefic');

  const sunriseLocal = formatLocalHHMM(sunriseUtc, timezone).hhmm;
  const sunsetLocal = formatLocalHHMM(sunsetUtc, timezone).hhmm;

  // Domain scoring
  const isRiktaTithi = RIKTA_TITHIS.has(sky.tithiNumber);
  const pakshaFin = sky.paksha === 'Shukla' ? 6 : -4;
  const pakshaHealth = sky.paksha === 'Shukla' ? 7 : -3;
  const chandraAdj =
    chandraBalaHouse === 8
      ? -24
      : chandraBalaHouse === 4 || chandraBalaHouse === 12
      ? -10
      : chandraBalaHouse === 11 || chandraBalaHouse === 3 || chandraBalaHouse === 10
      ? 9
      : chandraBalaHouse === 1 || chandraBalaHouse === 6 || chandraBalaHouse === 7
      ? 5
      : 0;
  const riktaAdj = isRiktaTithi ? -10 : 0;

  // Financial leans heavily on Tara (Sampat/Parama Mitra), Shukla Paksha, Rikta, Chandra Ashtama, Jupiter/Venus/Mercury vara
  const finVaraBonus = ['Jupiter', 'Venus', 'Mercury'].includes(weekdayLord) ? 5 : weekdayLord === 'Saturn' ? -2 : 0;
  const financial = clamp(
    tara.baseScore +
      relationBoost(varaRelation, 7) +
      relationBoost(nakLordRelation, 6) +
      chandraAdj +
      pakshaFin +
      riktaAdj +
      finVaraBonus +
      dashaBoost * 0.65
  );

  // Professional leans on Sadhaka/Mitra, Sun/Mars/Saturn/Mercury, Chandra H3/H6/H10/H11
  const profBonus =
    (tara.name === 'Sadhaka' ? 8 : 0) +
    (['Sun', 'Mercury', 'Jupiter', 'Mars'].includes(weekdayLord) ? 4 : 0) +
    ([3, 6, 10, 11].includes(chandraBalaHouse) ? 5 : 0);
  const professional = clamp(
    tara.baseScore +
      relationBoost(varaRelation, 8) +
      relationBoost(nakLordRelation, 5) +
      chandraAdj * 0.75 +
      profBonus +
      dashaBoost * 0.7
  );

  // Health leans on Kshema, Shukla Paksha, Chandra Bala (avoiding 8th/12th/Amavasya), Moon/Sun/Jupiter harmony
  const healthBonus =
    (tara.name === 'Kshema' ? 8 : 0) +
    (sky.tithiNumber === 30 ? -10 : sky.tithiNumber === 15 ? 4 : 0) +
    (chandraBalaHouse === 8 || chandraBalaHouse === 12 ? -6 : 0);
  const health = clamp(
    tara.baseScore +
      relationBoost(varaRelation, 6) +
      relationBoost(nakLordRelation, 5) +
      chandraAdj * 0.8 +
      pakshaHealth +
      healthBonus +
      dashaBoost * 0.5
  );

  const overall = clamp(financial * 0.36 + professional * 0.34 + health * 0.30);
  const { zone, label: zoneLabel } = scoreToZone(overall);

  // Hourly 24-hour Planetary Hora Pulse starting from local sunrise
  const horaStartIdx = HORA_SEQUENCE.indexOf(weekdayLord);
  const sunriseMin = formatLocalHHMM(sunriseUtc, timezone).minutes;
  const hourlyPulse: HoraSlot[] = Array.from({ length: 24 }, (_, h) => {
    const startMin = (sunriseMin + h * 60) % 1440;
    const endMin = (startMin + 60) % 1440;
    const fmt = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    const lord = HORA_SEQUENCE[(horaStartIdx + h) % 7];
    const rel = getNaturalRelation(janmaLord, lord);
    const inRahuKaal = h < 12 && rangesOverlap(startMin, startMin + 60, rahuKaal.startMinutes, rahuKaal.endMinutes);
    const inYamaganda = h < 12 && rangesOverlap(startMin, startMin + 60, yamaganda.startMinutes, yamaganda.endMinutes);
    const inAbhijit = h < 12 && rangesOverlap(startMin, startMin + 60, abhijit.startMinutes, abhijit.endMinutes);

    const horaAdj =
      relationBoost(rel, 12) +
      (inAbhijit ? 11 : 0) +
      (inRahuKaal ? -22 : 0) +
      (inYamaganda ? -10 : 0) +
      (lord === mdLord || lord === adLord || lord === pdLord ? 5 : 0);

    const hFin = clamp(financial + horaAdj + (['Jupiter', 'Venus', 'Mercury'].includes(lord) ? 5 : 0));
    const hProf = clamp(professional + horaAdj + (['Sun', 'Mars', 'Mercury', 'Jupiter'].includes(lord) ? 4 : 0));
    const hHealth = clamp(health + horaAdj * 0.75 + (['Sun', 'Moon', 'Jupiter'].includes(lord) ? 5 : 0));
    const hOverall = clamp(hFin * 0.36 + hProf * 0.34 + hHealth * 0.3);

    return {
      hourIndex: h,
      startLocal: fmt(startMin),
      endLocal: fmt(endMin),
      lord,
      relationToJanma: rel,
      inRahuKaal,
      inAbhijit,
      inYamaganda,
      scores: { overall: hOverall, financial: hFin, professional: hProf, health: hHealth },
      zone: scoreToZone(hOverall).zone,
    };
  });

  // Conscious decision guidance lists
  const bestFor: string[] = [];
  const avoidFor: string[] = [];

  if (zone === 'peak' || zone === 'supportive') {
    bestFor.push(`Use Abhijit Muhurta (${abhijit.startLocal}–${abhijit.endLocal}) for high-stakes calls or decisions.`);
    if (financial >= 65) bestFor.push('Long-term financial planning, disciplined allocations, and contract reviews.');
    if (professional >= 65) bestFor.push('Key presentations, negotiations, launches, and strategic milestones.');
    if (health >= 65) bestFor.push('Active workouts, preventive check-ups, and starting healthy routines.');
  } else {
    bestFor.push('Research, backtesting, bookkeeping, rest, and quiet preparation.');
    bestFor.push('Routine maintenance tasks without irreversible risk.');
  }

  avoidFor.push(`Rahu Kaal (${rahuKaal.startLocal}–${rahuKaal.endLocal}) — avoid fresh investments or major signings.`);
  if (isChandraAshtama) avoidFor.push('Chandra Ashtama (8th Moon): pause high-risk trades and heated debates.');
  if (tara.quality === 'caution') avoidFor.push(`${tara.name} Tara: avoid impulsive financial entries or starting new ventures.`);
  if (isRiktaTithi) avoidFor.push(`Rikta Tithi (${sky.paksha} ${sky.tithiName}): traditionally unfavorable for brand-new monetary commitments.`);
  if (zone === 'hibernation') avoidFor.push('Protect sleep and stamina — keep schedule light and defensive.');

  const headline =
    zone === 'peak'
      ? `${tara.name} Tara · High-clarity window for aligned action.`
      : zone === 'supportive'
      ? `${tara.name} Tara · Steady supportive energy for measured progress.`
      : zone === 'neutral'
      ? `${tara.name} Tara · Pause, review facts, and avoid forcing outcomes.`
      : `${tara.name} Tara${isChandraAshtama ? ' + Chandra Ashtama' : ''} · Hibernation & risk-protection day.`;

  return {
    dateStr,
    weekdayName,
    weekdayLord,
    paksha: sky.paksha,
    tithiNumber: sky.tithiNumber,
    tithiInPaksha: sky.tithiInPaksha,
    tithiName: sky.tithiName,
    isRiktaTithi,
    moonSignIndex: sky.moonSignIndex,
    moonSignName: RASHIS[sky.moonSignIndex].name,
    moonNakshatraIndex: sky.moonNakshatraIndex,
    moonNakshatraName: moonNakMeta.name,
    moonNakshatraLord: moonNakMeta.lord,
    moonPada: sky.moonPada,
    tara,
    chandraBalaHouse,
    isChandraAshtama,
    varaRelation,
    nakLordRelation,
    dashaAlignmentLabel,
    sunriseLocal,
    sunsetLocal,
    abhijit,
    rahuKaal,
    yamaganda,
    gulikaKaal,
    scores: { overall, financial, professional, health },
    zone,
    zoneLabel,
    bestFor,
    avoidFor,
    hourlyPulse,
    headline,
  };
}

/**
 * Generates daily timing reports for every calendar day of a Gregorian month (month: 1..12).
 */
export function computeGregorianMonthTiming(
  chart: KundaliChart,
  year: number,
  month: number,
  dashaTimeline?: VimshottariTimeline
): DailyTimingReport[] {
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const dasha = dashaTimeline ?? computeVimshottariDasha(chart, { asOfDate: new Date(`${formatDateStr(year, month, 15)}T12:00:00Z`) });
  return Array.from({ length: daysInMonth }, (_, idx) =>
    computeDailyTiming(chart, formatDateStr(year, month, idx + 1), dasha)
  );
}

/**
 * Generates the Hindu lunar Paksha cycle (30 days spanning Krishna Paksha & Shukla Paksha)
 * anchored around the given dateStr so users can switch seamlessly from Gregorian month
 * to Krishna/Shukla Paksha heat maps!
 */
export function computeHinduPakshaCycle(
  chart: KundaliChart,
  anchorDateStr: string,
  dashaTimeline?: VimshottariTimeline
): HinduCycleInfo {
  const noonUtc = localDateTimeToUtc(anchorDateStr, '12:00:00', chart.input.timezone).utcDate;
  const anchorSky = getTransitMoonAndSun(noonUtc, chart.input.ayanamsha);

  // Back up to the start of Shukla Pratipada (tithi 1) or Krishna Pratipada (tithi 16)
  // Build a complete 30-day lunar cycle starting at Krishna Pratipada (Purnimanta convention common in North India)
  const offsetFromKrishna1 =
    anchorSky.tithiNumber >= 16
      ? anchorSky.tithiNumber - 16
      : anchorSky.tithiNumber + 14;
  const startDateStr = addDaysToDateStr(anchorDateStr, -offsetFromKrishna1);
  const dasha = dashaTimeline ?? computeVimshottariDasha(chart, { asOfDate: new Date(`${anchorDateStr}T12:00:00Z`) });

  const days = Array.from({ length: 30 }, (_, i) =>
    computeDailyTiming(chart, addDaysToDateStr(startDateStr, i), dasha)
  );
  return {
    label: `Lunar Paksha Cycle (${days[0].dateStr} → ${days[days.length - 1].dateStr})`,
    startDateStr: days[0].dateStr,
    endDateStr: days[days.length - 1].dateStr,
    days,
  };
}

/**
 * Generates a 7-day weekly window centered on or starting from startDateStr.
 */
export function computeWeekTiming(
  chart: KundaliChart,
  startDateStr: string,
  dashaTimeline?: VimshottariTimeline
): DailyTimingReport[] {
  const dasha = dashaTimeline ?? computeVimshottariDasha(chart, { asOfDate: new Date(`${startDateStr}T12:00:00Z`) });
  return Array.from({ length: 7 }, (_, i) =>
    computeDailyTiming(chart, addDaysToDateStr(startDateStr, i), dasha)
  );
}

/**
 * Complete compatibility matrix between the individual's Janma Nakshatra Lord
 * and all 9 Grahas, annotated with running Dasha and today's transit roles.
 */
export interface PlanetDayCell {
  dateStr: string;
  score: number;
  polarity: 'benefic' | 'neutral' | 'malefic';
  label: 'Benefic' | 'Neutral' | 'Malefic';
  transitSignName: string;
  houseFromMoon: number;
  reason: string;
}

export interface PlanetWeekRow {
  planet: GrahaId;
  sanskritName: string;
  symbol: string;
  color: string;
  dashaTag: 'MD' | 'AD' | 'PD' | null;
  avgScore: number;
  overallPolarity: 'benefic' | 'neutral' | 'malefic';
  cells: PlanetDayCell[];
}

export interface WeeklyPlanetMatrix {
  weekDays: { dateStr: string; weekdayShort: string; dayMonth: string; isToday: boolean }[];
  rows: PlanetWeekRow[];
}

// Classical Vedic Gochar (transit) favorable houses from Natal Moon
const GOCHAR_BENEFIC_HOUSES: Record<GrahaId, number[]> = {
  Sun:     [3, 6, 10, 11],
  Moon:    [1, 3, 6, 7, 10, 11],
  Mars:    [3, 6, 11],
  Mercury: [2, 4, 6, 8, 10, 11],
  Jupiter: [2, 5, 7, 9, 11],
  Venus:   [1, 2, 3, 4, 5, 8, 9, 11, 12],
  Saturn:  [3, 6, 11],
  Rahu:    [3, 6, 11],
  Ketu:    [3, 6, 11],
};

const PLANET_BODY_MAP: Partial<Record<GrahaId, Astronomy.Body>> = {
  Sun: Astronomy.Body.Sun,
  Moon: Astronomy.Body.Moon,
  Mars: Astronomy.Body.Mars,
  Mercury: Astronomy.Body.Mercury,
  Jupiter: Astronomy.Body.Jupiter,
  Venus: Astronomy.Body.Venus,
  Saturn: Astronomy.Body.Saturn,
};

function getPlanetTransitSign(
  utcDate: Date,
  planetId: GrahaId,
  ayanamshaType: KundaliChart['input']['ayanamsha']
): number {
  const t = Astronomy.MakeTime(utcDate);
  const ayan = computeAyanamsha(t, ayanamshaType);
  let tropDeg: number;
  if (planetId === 'Rahu' || planetId === 'Ketu') {
    const tc = t.tt / 36525.0;
    const meanRahu = normalizeDeg(
      125.0445479 - 1934.1362891 * tc + 0.0020754 * tc * tc
    );
    tropDeg = planetId === 'Ketu' ? normalizeDeg(meanRahu + 180) : meanRahu;
  } else {
    tropDeg = normalizeDeg(
      Astronomy.Ecliptic(Astronomy.GeoVector(PLANET_BODY_MAP[planetId]!, t, true)).elon
    );
  }
  const sidDeg = normalizeDeg(tropDeg - ayan);
  return Math.floor(sidDeg / 30);
}

/**
 * Builds a 9-planet × 7-day weekly spectrum matrix showing whether each planet
 * behaves as Benefic, Neutral, or Malefic each day based on classical Gochar
 * (transit house from Natal Moon), Janma Nakshatra friendship, weekday/Moon-star
 * resonance, and running Vimshottari Dasha.
 */
export function computeWeeklyPlanetMatrix(
  chart: KundaliChart,
  weekStartDateStr: string,
  dashaTimeline?: VimshottariTimeline,
  todayRefStr?: string
): WeeklyPlanetMatrix {
  const natalMoon = chart.planets.find((p) => p.id === 'Moon')!;
  const janmaLord = natalMoon.nakshatraLord;
  const dasha =
    dashaTimeline ??
    computeVimshottariDasha(chart, { asOfDate: new Date(`${weekStartDateStr}T12:00:00Z`) });
  const nowStr =
    todayRefStr ??
    new Date().toISOString().slice(0, 10);

  const monthAbbr = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const dayReports = Array.from({ length: 7 }, (_, i) => {
    const dateStr = addDaysToDateStr(weekStartDateStr, i);
    const noonUtc = localDateTimeToUtc(dateStr, '12:00:00', chart.input.timezone).utcDate;
    const [yy, mm, dd] = dateStr.split('-').map(Number);
    const weekdayIdx = new Date(Date.UTC(yy, mm - 1, dd)).getUTCDay();
    const sky = getTransitMoonAndSun(noonUtc, chart.input.ayanamsha);
    return {
      dateStr,
      noonUtc,
      weekdayShort: VARA_NAMES[weekdayIdx].slice(0, 3),
      weekdayLord: VARA_LORDS[weekdayIdx],
      moonNakLord: NAKSHATRAS[sky.moonNakshatraIndex].lord,
      dayMonth: `${dd} ${monthAbbr[mm - 1]}`,
      isToday: dateStr === nowStr,
    };
  });

  const rows: PlanetWeekRow[] = GRAHA_ORDER.map((planet) => {
    const meta = GRAHA_META[planet];
    const dashaTag: 'MD' | 'AD' | 'PD' | null =
      dasha.currentMahadasha?.lord === planet
        ? 'MD'
        : dasha.currentAntardasha?.lord === planet
        ? 'AD'
        : dasha.currentPratyantardasha?.lord === planet
        ? 'PD'
        : null;

    const relJanma = getNaturalRelation(janmaLord, planet);

    const cells: PlanetDayCell[] = dayReports.map((day) => {
      const signIdx = getPlanetTransitSign(day.noonUtc, planet, chart.input.ayanamsha);
      const houseFromMoon = ((signIdx - natalMoon.signIndex + 12) % 12) + 1;
      const isGocharGood = GOCHAR_BENEFIC_HOUSES[planet].includes(houseFromMoon);
      const isGocharTough = houseFromMoon === 8 || houseFromMoon === 12 || (houseFromMoon === 4 && planet !== 'Mercury' && planet !== 'Venus');

      const varaRel = getNaturalRelation(planet, day.weekdayLord);
      const nakRel = getNaturalRelation(planet, day.moonNakLord);
      const isVaraSelf = planet === day.weekdayLord;
      const isNakSelf = planet === day.moonNakLord;

      const score = clamp(
        50 +
          (isGocharGood ? 20 : isGocharTough ? -18 : -2) +
          relationBoost(relJanma, 8) +
          (isVaraSelf ? 12 : relationBoost(varaRel, 9)) +
          (isNakSelf ? 10 : relationBoost(nakRel, 7)) +
          (dashaTag === 'MD' ? 6 : dashaTag === 'AD' ? 4 : dashaTag === 'PD' ? 2 : 0)
      );

      const polarity: 'benefic' | 'neutral' | 'malefic' =
        score >= 60 ? 'benefic' : score <= 42 ? 'malefic' : 'neutral';
      const label =
        polarity === 'benefic' ? 'Benefic' : polarity === 'malefic' ? 'Malefic' : 'Neutral';

      const parts = [
        `${RASHIS[signIdx].name} (H${houseFromMoon} from Moon, ${isGocharGood ? 'good Gochar' : isGocharTough ? 'challenging Gochar' : 'mixed Gochar'})`,
        isVaraSelf ? 'Rules weekday' : `Weekday lord ${day.weekdayLord} (${varaRel})`,
        isNakSelf ? 'Rules Moon star' : `Moon star lord ${day.moonNakLord} (${nakRel})`,
      ];

      return {
        dateStr: day.dateStr,
        score,
        polarity,
        label,
        transitSignName: RASHIS[signIdx].name,
        houseFromMoon,
        reason: parts.join(' · '),
      };
    });

    const avgScore = Math.round(cells.reduce((s, c) => s + c.score, 0) / cells.length);
    const overallPolarity: 'benefic' | 'neutral' | 'malefic' =
      avgScore >= 60 ? 'benefic' : avgScore <= 42 ? 'malefic' : 'neutral';

    return {
      planet,
      sanskritName: meta.sanskritName,
      symbol: meta.symbol,
      color: meta.color,
      dashaTag,
      avgScore,
      overallPolarity,
      cells,
    };
  });

  return {
    weekDays: dayReports.map(({ dateStr, weekdayShort, dayMonth, isToday }) => ({
      dateStr,
      weekdayShort,
      dayMonth,
      isToday,
    })),
    rows,
  };
}

export function computeNakshatraPlanetCompatibility(
  chart: KundaliChart,
  today: DailyTimingReport,
  dasha: VimshottariTimeline
): NakshatraPlanetCompat[] {
  const moon = chart.planets.find((p) => p.id === 'Moon')!;
  const janmaLord = moon.nakshatraLord;

  return GRAHA_ORDER.map((planet) => {
    const meta = GRAHA_META[planet];
    const rel = getNaturalRelation(janmaLord, planet);
    const inCurrentDasha =
      dasha.currentMahadasha?.lord === planet
        ? 'MD'
        : dasha.currentAntardasha?.lord === planet
        ? 'AD'
        : dasha.currentPratyantardasha?.lord === planet
        ? 'PD'
        : null;

    const roles: string[] = [];
    if (today.weekdayLord === planet) roles.push('Weekday Lord');
    if (today.moonNakshatraLord === planet) roles.push('Moon Nak Lord');
    if (roles.length === 0 && inCurrentDasha) roles.push(`Active ${inCurrentDasha}`);

    return {
      planet,
      sanskritName: meta.sanskritName,
      symbol: meta.symbol,
      color: meta.color,
      relationToJanmaLord: rel,
      relationLabel:
        planet === janmaLord
          ? 'Janma Lord (Self)'
          : rel === 'friend'
          ? 'Friendly (Mitra)'
          : rel === 'enemy'
          ? 'Unfriendly (Shatru)'
          : 'Neutral (Sama)',
      inCurrentDasha,
      todayRole: roles.length ? roles.join(' · ') : null,
      financialHint: PLANET_FINANCIAL_HINTS[planet],
      healthHint: PLANET_HEALTH_HINTS[planet],
    };
  });
}
