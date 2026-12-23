import * as Astronomy from 'astronomy-engine';
import { computeAyanamsha, normalizeDeg } from './ayanamsha';
import { GRAHA_META, GRAHA_ORDER, NAKSHATRAS, RASHIS } from './constants';
import { computeVimshottariDasha } from './dasha';
import type { DashaSpan, MahadashaEntry, VimshottariTimeline } from './dasha';
import { getNaturalRelation } from './matchmaking';
import type { FriendshipRelation } from './matchmaking';
import { getTimeZoneOffsetMinutes, localDateTimeToUtc } from './timezone';
import type { AyanamshaType, GrahaId, KundaliChart, NodeType } from './types';

export type FocusDomain =
  | 'overall'
  | 'financial'
  | 'professional'
  | 'health'
  | 'luck'
  | 'romance'
  | 'spirituality';

export type ActionZone = 'peak' | 'supportive' | 'neutral' | 'hibernation';
export type CalendarMode = 'gregorian' | 'hindu';
export type ConfidenceLevel = 'high' | 'moderate' | 'caution';

export interface ConfidenceAssessment {
  score: number; // 0..100
  level: ConfidenceLevel;
  label: string;
  source: string;
  factors: string[];
}

export interface DomainMeta {
  id: FocusDomain;
  label: string;
  shortLabel: string;
  sanskritTerm: string;
  houseBasis: string;
  karakas: string;
}

export const FOCUS_DOMAIN_ORDER: readonly FocusDomain[] = [
  'overall',
  'financial',
  'professional',
  'health',
  'luck',
  'romance',
  'spirituality',
] as const;

export const LIFE_DOMAIN_ORDER: readonly Exclude<FocusDomain, 'overall'>[] = [
  'financial',
  'professional',
  'health',
  'luck',
  'romance',
  'spirituality',
] as const;

export const DOMAIN_META: Record<FocusDomain, DomainMeta> = {
  overall: {
    id: 'overall',
    label: 'Overall',
    shortLabel: 'Overall',
    sanskritTerm: 'Samagra Kala',
    houseBasis: 'Composite across all 6 life domains',
    karakas: 'Janma Moon, Vara & active Dasha',
  },
  financial: {
    id: 'financial',
    label: 'Financial',
    shortLabel: 'Finance',
    sanskritTerm: 'Dhana & Labha',
    houseBasis: '2nd & 11th houses from Lagna',
    karakas: 'Jupiter, Venus & Mercury',
  },
  professional: {
    id: 'professional',
    label: 'Career',
    shortLabel: 'Career',
    sanskritTerm: 'Karma & Seva',
    houseBasis: '10th & 6th houses from Lagna',
    karakas: 'Sun, Saturn, Mercury & Jupiter',
  },
  health: {
    id: 'health',
    label: 'Health',
    shortLabel: 'Health',
    sanskritTerm: 'Arogya & Prana',
    houseBasis: '1st, 6th & 8th houses from Lagna',
    karakas: 'Sun & Moon',
  },
  luck: {
    id: 'luck',
    label: 'Luck',
    shortLabel: 'Luck',
    sanskritTerm: 'Bhagya & Dharma',
    houseBasis: '9th & 5th houses from Lagna',
    karakas: 'Jupiter & Sun',
  },
  romance: {
    id: 'romance',
    label: 'Romance & Marriage',
    shortLabel: 'Romance',
    sanskritTerm: 'Prema & Vivaha',
    houseBasis: '5th & 7th houses from Lagna',
    karakas: 'Venus, Jupiter & Moon',
  },
  spirituality: {
    id: 'spirituality',
    label: 'Spirituality',
    shortLabel: 'Spirit.',
    sanskritTerm: 'Adhyatma & Sadhana',
    houseBasis: '9th, 12th & 8th houses from Lagna',
    karakas: 'Ketu, Jupiter & Saturn',
  },
};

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
  luckTip: string;
  romanceTip: string;
  spiritualityTip: string;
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
    luckTip: 'Fortune leans inward — honor personal sankalp over gambles.',
    romanceTip: 'Prioritize honest self-awareness and gentle listening.',
    spiritualityTip: 'Strong day for self-inquiry, mantra sankalp & journaling.',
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
    luckTip: 'Supportive grace for fortunate openings & wise choices.',
    romanceTip: 'Warmth and generosity enrich bonding & shared plans.',
    spiritualityTip: 'Good for gratitude rituals, charity (daan) & seva.',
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
    luckTip: 'Avoid testing luck today; rely on patience and safeguards.',
    romanceTip: 'Pause sensitive debates; practice empathy and calm space.',
    spiritualityTip: 'Turn friction into grounding prayer, stillness & humility.',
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
    luckTip: 'Protected path — blessings flow through steady dharma.',
    romanceTip: 'Safe, comforting day for commitment, family & harmony.',
    spiritualityTip: 'Peaceful day for restorative meditation & temple visits.',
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
    luckTip: 'Delays act as protection; avoid forcing outcomes.',
    romanceTip: 'Watch ego clashes or misunderstandings; soften tone.',
    spiritualityTip: 'Good for practicing forgiveness, detachment & breathwork.',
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
    luckTip: 'Effort aligns strongly with destiny; act on key goals.',
    romanceTip: 'Sincere initiative deepens trust and shared purpose.',
    spiritualityTip: 'Prime day for disciplined sadhana, japa & study.',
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
    luckTip: 'Conservative day; skip speculation or major new starts.',
    romanceTip: 'Keep expectations gentle; quiet reassurance beats big talks.',
    spiritualityTip: 'Quiet retreat, letting go & silence resonate deeply today.',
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
    luckTip: 'Support arrives through mentors, friends & goodwill.',
    romanceTip: 'Easy rapport, affection & heartfelt connection flourish.',
    spiritualityTip: 'Supportive for satsang, group chanting & spiritual reading.',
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
    luckTip: 'One of the highest Bhagya-aligned days of the cycle.',
    romanceTip: 'Auspicious for meaningful milestones, reconciliation & joy.',
    spiritualityTip: 'Elevated clarity for grace, devotion & deep contemplation.',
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

export const VARA_LORDS: readonly GrahaId[] = [
  'Sun',     // Sunday
  'Moon',    // Monday
  'Mars',    // Tuesday
  'Mercury', // Wednesday
  'Jupiter', // Thursday
  'Venus',   // Friday
  'Saturn',  // Saturday
];
export const VARA_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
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
// Rikta (empty) tithis traditionally avoided for new worldly/financial starts: 4, 9, 14 in each paksha
const RIKTA_TITHIS = new Set([4, 9, 14, 19, 24, 29]);
// Classical marriage/romance-friendly tithis (Muhurta Chintamani: 2, 3, 5, 7, 10, 11, 13, 15 in Shukla/Krishna excluding Amavasya)
const VIVAHA_FRIENDLY_TITHI_IN_PAKSHA = new Set([2, 3, 5, 7, 10, 11, 13, 15]);
// Classical Muhurta Chintamani Vivaha-auspicious Nakshatras (Rohini, Mrigashira, Magha, U.Phalguni, Hasta, Swati, Anuradha, Mula, U.Ashadha, U.Bhadrapada, Revati)
export const VIVAHA_NAKSHATRAS = new Set([3, 4, 9, 11, 12, 14, 16, 18, 20, 25, 26]);
// Traditional sacred tithis strongly valued for Sadhana/Spirituality (Ekadashi, Pradosh, Purnima, Shivaratri, Amavasya)
export const SADHANA_TITHIS = new Set([11, 13, 15, 26, 28, 29, 30]);

// Classical Vedic Gochar (transit) favorable houses from Natal Moon (Phaladeepika Ch. 26)
export const GOCHAR_BENEFIC_HOUSES: Record<GrahaId, readonly number[]> = {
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

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;
const NAKSHATRA_SPAN_DEG = 360 / 27;

export interface DomainScores {
  overall: number;
  financial: number;
  professional: number;
  health: number;
  luck: number;
  romance: number;
  spirituality: number;
}

export type DomainConfidence = Record<FocusDomain, ConfidenceAssessment>;

export interface TimeWindow {
  label: string;
  startLocal: string; // HH:MM
  endLocal: string; // HH:MM
  startMinutes: number;
  endMinutes: number;
  startMs: number;
  endMs: number;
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

export interface SlowGocharSnapshot {
  jupiterSign: number;
  jupiterHouseFromMoon: number;
  saturnSign: number;
  saturnHouseFromMoon: number;
  venusSign: number;
  venusHouseFromMoon: number;
  rahuSign: number;
  rahuHouseFromMoon: number;
  ketuSign: number;
  ketuHouseFromMoon: number;
}

export interface ChartSensitivity {
  lagnaNearCusp: boolean;
  lagnaDegToCusp: number;
  moonNearNakBoundary: boolean;
  moonDegToNakBoundary: number;
  janmaLordIsNode: boolean;
  usesTrueNode: boolean;
  notes: string[];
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
  isVivahaNakshatra: boolean;
  isSadhanaTithi: boolean;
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
  activeMdLord: GrahaId | null;
  activeAdLord: GrahaId | null;
  activePdLord: GrahaId | null;
  dashaAlignmentLabel: string;
  slowGochar: SlowGocharSnapshot;
  sunriseLocal: string;
  sunsetLocal: string;
  abhijit: TimeWindow;
  rahuKaal: TimeWindow;
  yamaganda: TimeWindow;
  gulikaKaal: TimeWindow;
  scores: DomainScores;
  confidence: DomainConfidence;
  overallConfidence: ConfidenceAssessment;
  auditNotes: string[];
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

export function clampScore(v: number, min = 5, max = 98): number {
  return Math.max(min, Math.min(max, Math.round(v)));
}

export function scoreToZone(score: number): { zone: ActionZone; label: string } {
  if (score >= 78) return { zone: 'peak', label: 'Peak Active' };
  if (score >= 60) return { zone: 'supportive', label: 'Supportive' };
  if (score >= 42) return { zone: 'neutral', label: 'Steady / Pause' };
  return { zone: 'hibernation', label: 'Hibernation / Caution' };
}

export function confidenceLevelFor(score: number): { level: ConfidenceLevel; label: string } {
  if (score >= 75) return { level: 'high', label: 'High Confidence' };
  if (score >= 55) return { level: 'moderate', label: 'Moderate Confidence' };
  return { level: 'caution', label: 'Mixed / Uncertain' };
}

export function makeConfidence(
  rawScore: number,
  source: string,
  factors: string[]
): ConfidenceAssessment {
  const score = clampScore(rawScore, 25, 95);
  const { level, label } = confidenceLevelFor(score);
  return { score, level, label, source, factors };
}

export function getHouseLord(chart: KundaliChart, houseNumber: number): GrahaId {
  const signIdx = (chart.lagna.signIndex + houseNumber - 1) % 12;
  return RASHIS[signIdx].lord;
}

/**
 * Evaluates astronomical and birth-time sensitivity factors that directly affect
 * confidence in Vedic timing interpretations (cusp proximity, node convention).
 */
export function assessChartSensitivity(chart: KundaliChart): ChartSensitivity {
  const lagnaDeg = chart.lagna.degreeInSign;
  const lagnaDegToCusp = Math.min(lagnaDeg, 30 - lagnaDeg);
  const lagnaNearCusp = lagnaDegToCusp < 1.5;

  const natalMoon = chart.planets.find((p) => p.id === 'Moon')!;
  const offsetInNak = natalMoon.siderealLongitude - natalMoon.nakshatraIndex * NAKSHATRA_SPAN_DEG;
  const moonDegToNakBoundary = Math.min(offsetInNak, NAKSHATRA_SPAN_DEG - offsetInNak);
  const moonNearNakBoundary = moonDegToNakBoundary < 0.5;

  const janmaLordIsNode =
    natalMoon.nakshatraLord === 'Rahu' || natalMoon.nakshatraLord === 'Ketu';
  const usesTrueNode = chart.input.nodeType === 'true';

  const notes: string[] = [];
  if (lagnaNearCusp) {
    notes.push(
      `Lagna is ${lagnaDegToCusp.toFixed(2)}° from a sign boundary (Rashi Sandhi); a few minutes of birth-time variance shifts functional house lords.`
    );
  }
  if (moonNearNakBoundary) {
    notes.push(
      `Natal Moon is ${moonDegToNakBoundary.toFixed(2)}° from a Nakshatra boundary; Navatara & Vimshottari balance are sensitive to birth time.`
    );
  }
  if (janmaLordIsNode) {
    notes.push(
      `Janma Nakshatra lord is ${natalMoon.nakshatraLord}; planetary friendship tables for nodes vary across classical commentaries.`
    );
  }
  if (usesTrueNode) {
    notes.push(
      'Using True (osculating) lunar nodes; some traditional Indian almanacs prefer Mean nodes.'
    );
  }

  return {
    lagnaNearCusp,
    lagnaDegToCusp,
    moonNearNakBoundary,
    moonDegToNakBoundary,
    janmaLordIsNode,
    usesTrueNode,
    notes,
  };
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
  const startMs = sunriseUtc.getTime() + spanMs * startFrac;
  const endMs = sunriseUtc.getTime() + spanMs * endFrac;
  const s = formatLocalHHMM(new Date(startMs), timeZone);
  const e = formatLocalHHMM(new Date(endMs), timeZone);
  return {
    label,
    startLocal: s.hhmm,
    endLocal: e.hhmm,
    startMinutes: s.minutes,
    endMinutes: e.minutes,
    startMs,
    endMs,
    tone,
  };
}

function getLocalSunEvents(
  dateStr: string,
  latitude: number,
  longitude: number,
  timeZone: string,
  needNextSunrise = true
): { sunriseUtc: Date; sunsetUtc: Date; nextSunriseUtc: Date } {
  const startOfDay = localDateTimeToUtc(dateStr, '00:05:00', timeZone).utcDate;
  const observer = new Astronomy.Observer(latitude, longitude, 0);

  let sunriseUtc: Date | null = null;
  let sunsetUtc: Date | null = null;
  let nextSunriseUtc: Date | null = null;

  try {
    const rise = Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, +1, startOfDay, 1);
    const set = Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, -1, rise ? rise.date : startOfDay, 1);
    const nextRise = needNextSunrise
      ? Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, +1, set ? set.date : startOfDay, 1.5)
      : null;
    sunriseUtc = rise?.date ?? null;
    sunsetUtc = set?.date ?? null;
    nextSunriseUtc = nextRise?.date ?? null;
  } catch {
    // Polar fallback below
  }

  if (!sunriseUtc || !sunsetUtc || sunsetUtc.getTime() <= sunriseUtc.getTime()) {
    sunriseUtc = localDateTimeToUtc(dateStr, '06:00:00', timeZone).utcDate;
    sunsetUtc = localDateTimeToUtc(dateStr, '18:00:00', timeZone).utcDate;
  }
  if (!nextSunriseUtc || nextSunriseUtc.getTime() <= sunsetUtc.getTime()) {
    nextSunriseUtc = new Date(sunriseUtc.getTime() + 86400000);
  }

  return { sunriseUtc, sunsetUtc, nextSunriseUtc };
}

function eclipticToCartesian(ecl: Astronomy.EclipticCoordinates): [number, number, number] {
  const lon = ecl.elon * DEG_TO_RAD;
  const lat = ecl.elat * DEG_TO_RAD;
  const r = Math.hypot(ecl.vec.x, ecl.vec.y, ecl.vec.z);
  const cosLat = Math.cos(lat);
  return [r * cosLat * Math.cos(lon), r * cosLat * Math.sin(lon), r * Math.sin(lat)];
}

function getRahuTropical(time: Astronomy.AstroTime, nodeType: NodeType): number {
  if (nodeType === 'true') {
    const dtDays = 60 / 86400;
    const eclNow = Astronomy.Ecliptic(Astronomy.GeoVector(Astronomy.Body.Moon, time, false));
    const eclMinus = Astronomy.Ecliptic(Astronomy.GeoVector(Astronomy.Body.Moon, time.AddDays(-dtDays), false));
    const eclPlus = Astronomy.Ecliptic(Astronomy.GeoVector(Astronomy.Body.Moon, time.AddDays(dtDays), false));
    const r = eclipticToCartesian(eclNow);
    const rMinus = eclipticToCartesian(eclMinus);
    const rPlus = eclipticToCartesian(eclPlus);
    const v: [number, number, number] = [rPlus[0] - rMinus[0], rPlus[1] - rMinus[1], rPlus[2] - rMinus[2]];
    const hx = r[1] * v[2] - r[2] * v[1];
    const hy = r[2] * v[0] - r[0] * v[2];
    return normalizeDeg(Math.atan2(hx, -hy) * RAD_TO_DEG);
  }
  const tc = time.tt / 36525.0;
  return normalizeDeg(
    125.0445479 -
      1934.1362891 * tc +
      0.0020754 * tc * tc +
      (tc * tc * tc) / 467441.0 -
      (tc * tc * tc * tc) / 60616000.0
  );
}

/**
 * Computes the sidereal sign index (0=Aries..11=Pisces) for any planet at a given UTC instant,
 * respecting the chart's ayanamsha and lunar node convention (Mean vs True).
 */
export function getPlanetTransitSign(
  utcDate: Date,
  planetId: GrahaId,
  ayanamshaType: AyanamshaType,
  nodeType: NodeType = 'mean'
): number {
  const t = Astronomy.MakeTime(utcDate);
  const ayan = computeAyanamsha(t, ayanamshaType);
  let tropDeg: number;
  if (planetId === 'Rahu' || planetId === 'Ketu') {
    const rahuTrop = getRahuTropical(t, nodeType);
    tropDeg = planetId === 'Ketu' ? normalizeDeg(rahuTrop + 180) : rahuTrop;
  } else {
    tropDeg = normalizeDeg(
      Astronomy.Ecliptic(Astronomy.GeoVector(PLANET_BODY_MAP[planetId]!, t, true)).elon
    );
  }
  const sidDeg = normalizeDeg(tropDeg - ayan);
  return Math.floor(sidDeg / 30);
}

export function computeSlowGocharSnapshot(
  utcDate: Date,
  natalMoonSignIndex: number,
  ayanamshaType: AyanamshaType,
  nodeType: NodeType
): SlowGocharSnapshot {
  const t = Astronomy.MakeTime(utcDate);
  const ayan = computeAyanamsha(t, ayanamshaType);
  const toSign = (body: Astronomy.Body) =>
    Math.floor(normalizeDeg(Astronomy.Ecliptic(Astronomy.GeoVector(body, t, true)).elon - ayan) / 30);

  const jupiterSign = toSign(Astronomy.Body.Jupiter);
  const saturnSign = toSign(Astronomy.Body.Saturn);
  const venusSign = toSign(Astronomy.Body.Venus);
  const rahuTrop = getRahuTropical(t, nodeType);
  const rahuSign = Math.floor(normalizeDeg(rahuTrop - ayan) / 30);
  const ketuSign = (rahuSign + 6) % 12;

  const houseFrom = (sign: number) => ((sign - natalMoonSignIndex + 12) % 12) + 1;
  return {
    jupiterSign,
    jupiterHouseFromMoon: houseFrom(jupiterSign),
    saturnSign,
    saturnHouseFromMoon: houseFrom(saturnSign),
    venusSign,
    venusHouseFromMoon: houseFrom(venusSign),
    rahuSign,
    rahuHouseFromMoon: houseFrom(rahuSign),
    ketuSign,
    ketuHouseFromMoon: houseFrom(ketuSign),
  };
}

/**
 * Resolves the exact active Vimshottari Mahadasha, Antardasha, and Pratyantardasha
 * at an arbitrary UTC instant using the precomputed 120-year timeline (never frozen).
 */
export function resolveDashaAtDate(
  timeline: VimshottariTimeline,
  utcDate: Date
): { md: MahadashaEntry | null; ad: DashaSpan | null; pd: DashaSpan | null } {
  const ms = utcDate.getTime();
  const md =
    timeline.mahadashas.find((m) => ms >= m.startDate.getTime() && ms < m.endDate.getTime()) ??
    null;
  if (!md) return { md: null, ad: null, pd: null };

  const ad =
    md.antardashas.find((a) => ms >= a.startDate.getTime() && ms < a.endDate.getTime()) ??
    null;
  if (!ad) return { md, ad: null, pd: null };

  // Reconstruct Pratyantardashas cleanly inside the active Antardasha
  // Only re-use cached list if `asOfDate` matches the active AD
  if (
    timeline.currentMahadasha?.lord === md.lord &&
    timeline.currentAntardasha?.lord === ad.lord &&
    timeline.currentPratyantardashas.length > 0
  ) {
    const pd =
      timeline.currentPratyantardashas.find(
        (p) => ms >= p.startDate.getTime() && ms < p.endDate.getTime()
      ) ?? null;
    return { md, ad, pd };
  }

  // Otherwise derive PD boundaries proportionally using the canonical 120-year cycle
  const ORDER: readonly { lord: GrahaId; years: number }[] = [
    { lord: 'Ketu', years: 7 },
    { lord: 'Venus', years: 20 },
    { lord: 'Sun', years: 6 },
    { lord: 'Moon', years: 10 },
    { lord: 'Mars', years: 7 },
    { lord: 'Rahu', years: 18 },
    { lord: 'Jupiter', years: 16 },
    { lord: 'Saturn', years: 19 },
    { lord: 'Mercury', years: 17 },
  ];
  const mdSpec = ORDER.find((o) => o.lord === md.lord)!;
  const adSpec = ORDER.find((o) => o.lord === ad.lord)!;
  const adFullMs = ((mdSpec.years * adSpec.years) / 120) * timeline.yearLengthDays * 86400000;
  const adRawStartMs = ad.endDate.getTime() - adFullMs;
  const adStartIdx = ORDER.findIndex((o) => o.lord === ad.lord);

  let cursor = adRawStartMs;
  let pd: DashaSpan | null = null;
  for (let i = 0; i < 9; i++) {
    const spec = ORDER[(adStartIdx + i) % 9];
    const spanMs = (adFullMs * spec.years) / 120;
    const rawStart = cursor;
    const rawEnd = cursor + spanMs;
    cursor = rawEnd;
    if (ms >= Math.max(rawStart, ad.startDate.getTime()) && ms < rawEnd) {
      pd = {
        level: 'pratyantardasha',
        lord: spec.lord,
        parentLord: ad.lord,
        grandParentLord: md.lord,
        startDate: new Date(Math.max(rawStart, ad.startDate.getTime())),
        endDate: new Date(rawEnd),
        durationYears: Number(((rawEnd - Math.max(rawStart, ad.startDate.getTime())) / (timeline.yearLengthDays * 86400000)).toFixed(4)),
        isCurrent: true,
        status: 'current',
      };
      break;
    }
  }
  return { md, ad, pd };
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
  const moonNakshatraIndex = Math.min(26, Math.floor(moonSid / NAKSHATRA_SPAN_DEG));
  const moonPada = Math.min(4, Math.floor((moonSid - moonNakshatraIndex * NAKSHATRA_SPAN_DEG) / (NAKSHATRA_SPAN_DEG / 4)) + 1);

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

function dashaAffinityBoost(
  activeLords: (GrahaId | null)[],
  targetLords: readonly GrahaId[],
  weights: readonly [number, number, number] = [5, 4, 2]
): number {
  let bonus = 0;
  for (let i = 0; i < 3; i++) {
    const lord = activeLords[i];
    if (lord && targetLords.includes(lord)) bonus += weights[i];
  }
  return bonus;
}

/**
 * Computes the complete Time Analysis daily report for one local calendar date,
 * grounded in Navatara, Chandra Bala (Phaladeepika Ch. 26), Tithi/Paksha,
 * unequal day/night Planetary Hora, dynamic per-date Vimshottari Dasha, and
 * slow-planet Gochar transits, with transparent per-domain confidence scoring.
 */
export function computeDailyTiming(
  chart: KundaliChart,
  dateStr: string,
  dashaTimeline?: VimshottariTimeline,
  options?: {
    includeHourly?: boolean;
    precomputedSlowGochar?: SlowGocharSnapshot;
    precomputedNoonUtc?: Date;
    precomputedSensitivity?: ChartSensitivity;
  }
): DailyTimingReport {
  const { latitude, longitude, timezone, ayanamsha, nodeType } = chart.input;
  const includeHourly = options?.includeHourly ?? true;
  const natalMoon = chart.planets.find((p) => p.id === 'Moon')!;
  const janmaLord = natalMoon.nakshatraLord;
  const noonUtc =
    options?.precomputedNoonUtc ?? localDateTimeToUtc(dateStr, '12:00:00', timezone).utcDate;
  const dasha = dashaTimeline ?? computeVimshottariDasha(chart, { asOfDate: noonUtc });
  const { md, ad, pd } = resolveDashaAtDate(dasha, noonUtc);

  const sky = getTransitMoonAndSun(noonUtc, ayanamsha);
  const { sunriseUtc, sunsetUtc, nextSunriseUtc } = getLocalSunEvents(
    dateStr,
    latitude,
    longitude,
    timezone,
    includeHourly
  );
  const slowGochar =
    options?.precomputedSlowGochar ??
    computeSlowGocharSnapshot(noonUtc, natalMoon.signIndex, ayanamsha, nodeType);
  const sensitivity = options?.precomputedSensitivity ?? assessChartSensitivity(chart);

  // Weekday based on local calendar date (matches local daytime Vara sunrise→sunset)
  const [yy, mm, dd] = dateStr.split('-').map(Number);
  const weekdayIdx = new Date(Date.UTC(yy, mm - 1, dd)).getUTCDay();
  const weekdayName = VARA_NAMES[weekdayIdx];
  const weekdayLord = VARA_LORDS[weekdayIdx];

  // Navatara index from Janma Nakshatra (0=Janma .. 8=Parama Mitra)
  const rawNakDiff = (sky.moonNakshatraIndex - natalMoon.nakshatraIndex + 27) % 27;
  const taraIdx = rawNakDiff % 9;
  const paryaya = Math.floor(rawNakDiff / 9) + 1; // 1st, 2nd, or 3rd cycle
  const tara = NAVATARA_META[taraIdx];

  const chandraBalaHouse = ((sky.moonSignIndex - natalMoon.signIndex + 12) % 12) + 1;
  const isChandraAshtama = chandraBalaHouse === 8;

  const moonNakMeta = NAKSHATRAS[sky.moonNakshatraIndex];
  const varaRelation = getNaturalRelation(janmaLord, weekdayLord);
  const nakLordRelation = getNaturalRelation(janmaLord, moonNakMeta.lord);

  // Dynamic per-date Dasha alignment
  const mdLord = md?.lord ?? null;
  const adLord = ad?.lord ?? null;
  const pdLord = pd?.lord ?? null;
  const activeLords: (GrahaId | null)[] = [mdLord, adLord, pdLord];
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

  // Classical Bhava (Whole-Sign) functional lords from Lagna
  const l1 = getHouseLord(chart, 1);
  const l2 = getHouseLord(chart, 2);
  const l5 = getHouseLord(chart, 5);
  const l6 = getHouseLord(chart, 6);
  const l7 = getHouseLord(chart, 7);
  const l8 = getHouseLord(chart, 8);
  const l9 = getHouseLord(chart, 9);
  const l10 = getHouseLord(chart, 10);
  const l11 = getHouseLord(chart, 11);
  const l12 = getHouseLord(chart, 12);

  // Slow-planet Gochar flags (Phaladeepika Ch. 26)
  const jupGood = GOCHAR_BENEFIC_HOUSES.Jupiter.includes(slowGochar.jupiterHouseFromMoon);
  const satGood = GOCHAR_BENEFIC_HOUSES.Saturn.includes(slowGochar.saturnHouseFromMoon);
  const venGood = GOCHAR_BENEFIC_HOUSES.Venus.includes(slowGochar.venusHouseFromMoon);
  const satIsSadeSati = [12, 1, 2].includes(slowGochar.saturnHouseFromMoon);
  const satIsAshtama = slowGochar.saturnHouseFromMoon === 8;
  const ketuSpiritualGood = [1, 3, 5, 6, 9, 11, 12].includes(slowGochar.ketuHouseFromMoon);

  // Tithi & Nakshatra flags
  const isRiktaTithi = RIKTA_TITHIS.has(sky.tithiNumber);
  const isVivahaNakshatra = VIVAHA_NAKSHATRAS.has(sky.moonNakshatraIndex);
  const isVivahaTithi = VIVAHA_FRIENDLY_TITHI_IN_PAKSHA.has(sky.tithiInPaksha) && sky.tithiNumber !== 30;
  const isSadhanaTithi = SADHANA_TITHIS.has(sky.tithiNumber);

  // Classical Moon Gochar (Phaladeepika Ch. 26: 1,3,6,7,10,11 good; 8,4,12 tough; 2,5,9 mild headwind worldly)
  const chandraWorldlyAdj =
    chandraBalaHouse === 8
      ? -24
      : chandraBalaHouse === 4 || chandraBalaHouse === 12
      ? -10
      : chandraBalaHouse === 11 || chandraBalaHouse === 3 || chandraBalaHouse === 10
      ? 9
      : chandraBalaHouse === 1 || chandraBalaHouse === 6 || chandraBalaHouse === 7
      ? 6
      : -2; // Houses 2, 5, 9: mild worldly restraint per classical Chandra Gochar

  const pakshaFin = sky.paksha === 'Shukla' ? 6 : -4;
  const pakshaHealth = sky.paksha === 'Shukla' ? 7 : -3;
  const riktaAdj = isRiktaTithi ? -10 : 0;

  // 1. Financial (Dhana 2nd & Labha 11th)
  const finVaraBonus = ['Jupiter', 'Venus', 'Mercury'].includes(weekdayLord) ? 5 : weekdayLord === 'Saturn' ? -2 : 0;
  const finDashaBonus = dashaAffinityBoost(activeLords, [l2, l11, 'Jupiter', 'Venus', 'Mercury'], [4, 3, 2]);
  const finGocharAdj = (jupGood ? 5 : -3) + (satGood ? 4 : satIsAshtama || satIsSadeSati ? -4 : 0);
  const financial = clampScore(
    tara.baseScore +
      relationBoost(varaRelation, 7) +
      relationBoost(nakLordRelation, 6) +
      chandraWorldlyAdj +
      pakshaFin +
      riktaAdj +
      finVaraBonus +
      dashaBoost * 0.5 +
      finDashaBonus +
      finGocharAdj
  );

  // 2. Career / Professional (Karma 10th & Seva 6th)
  const profBonus =
    (tara.name === 'Sadhaka' ? 8 : 0) +
    (['Sun', 'Mercury', 'Jupiter', 'Mars'].includes(weekdayLord) ? 4 : 0) +
    ([3, 6, 10, 11].includes(chandraBalaHouse) ? 5 : 0);
  const profDashaBonus = dashaAffinityBoost(activeLords, [l10, l6, l11, 'Sun', 'Saturn'], [4, 3, 2]);
  const profGocharAdj = (jupGood ? 4 : -2) + (satGood ? 5 : satIsAshtama ? -4 : 0);
  const professional = clampScore(
    tara.baseScore +
      relationBoost(varaRelation, 8) +
      relationBoost(nakLordRelation, 5) +
      chandraWorldlyAdj * 0.75 +
      profBonus +
      dashaBoost * 0.55 +
      profDashaBonus +
      profGocharAdj
  );

  // 3. Health & Vitality (Lagna 1st, Roga 6th/8th)
  const healthBonus =
    (tara.name === 'Kshema' ? 8 : 0) +
    (sky.tithiNumber === 30 ? -10 : sky.tithiNumber === 15 ? 4 : 0) +
    (chandraBalaHouse === 8 || chandraBalaHouse === 12 ? -6 : 0);
  const healthDashaBonus =
    dashaAffinityBoost(activeLords, [l1, 'Sun', 'Moon', 'Jupiter'], [4, 3, 1]) -
    dashaAffinityBoost(activeLords, [l6, l8], [3, 2, 1]);
  const healthGocharAdj = (jupGood ? 3 : -2) + (satIsAshtama || slowGochar.saturnHouseFromMoon === 1 ? -4 : 0);
  const health = clampScore(
    tara.baseScore +
      relationBoost(varaRelation, 6) +
      relationBoost(nakLordRelation, 5) +
      chandraWorldlyAdj * 0.8 +
      pakshaHealth +
      healthBonus +
      dashaBoost * 0.45 +
      healthDashaBonus +
      healthGocharAdj
  );

  // 4. Luck & Fortune (Bhagya 9th, Purva Punya 5th, Lagna 1st, Jupiter Karaka)
  const luckTaraBonus = tara.name === 'Parama Mitra' ? 6 : tara.name === 'Sampat' ? 4 : 0;
  const luckChandraAdj =
    chandraBalaHouse === 8
      ? -22
      : chandraBalaHouse === 9
      ? 5 // Dharmic fortune house nuance vs general Gochar
      : chandraBalaHouse === 5
      ? 3
      : chandraBalaHouse === 11 || chandraBalaHouse === 3 || chandraBalaHouse === 1 || chandraBalaHouse === 10
      ? 7
      : chandraBalaHouse === 12 || chandraBalaHouse === 4
      ? -8
      : 0;
  const luckVaraBonus = weekdayLord === 'Jupiter' ? 7 : weekdayLord === 'Sun' ? 4 : weekdayLord === 'Venus' ? 3 : 0;
  const luckDashaBonus = dashaAffinityBoost(activeLords, [l9, l5, l1, 'Jupiter'], [5, 4, 2]);
  const luckGocharAdj =
    (jupGood ? 9 : -5) +
    (slowGochar.jupiterHouseFromMoon === 9 ? 3 : 0) +
    (satGood ? 3 : satIsAshtama ? -5 : satIsSadeSati ? -3 : 0);
  const luck = clampScore(
    tara.baseScore * 0.85 +
      10 +
      luckTaraBonus +
      relationBoost(varaRelation, 6) +
      relationBoost(nakLordRelation, 5) +
      luckChandraAdj +
      (sky.paksha === 'Shukla' ? 6 : -3) +
      (isRiktaTithi ? -8 : 0) +
      luckVaraBonus +
      dashaBoost * 0.45 +
      luckDashaBonus +
      luckGocharAdj
  );

  // 5. Romance & Marriage Life (Prema 5th, Vivaha/Kalatra 7th, Venus & Jupiter Karakas)
  const romTaraBonus =
    tara.name === 'Mitra' || tara.name === 'Parama Mitra' || tara.name === 'Kshema'
      ? 5
      : tara.name === 'Pratyari' || tara.name === 'Naidhana'
      ? -4
      : 0;
  const romChandraAdj =
    chandraBalaHouse === 8
      ? -22
      : chandraBalaHouse === 7
      ? 9
      : chandraBalaHouse === 5
      ? 5
      : chandraBalaHouse === 1 || chandraBalaHouse === 3 || chandraBalaHouse === 11
      ? 5
      : chandraBalaHouse === 6 || chandraBalaHouse === 12
      ? -7
      : -1;
  const romTithiAdj =
    sky.tithiNumber === 30
      ? -10
      : isRiktaTithi
      ? -9
      : isVivahaTithi
      ? 6
      : sky.paksha === 'Shukla'
      ? 3
      : -2;
  const romNakBonus = isVivahaNakshatra ? 6 : 0;
  const romVaraBonus =
    weekdayLord === 'Venus' ? 7 : weekdayLord === 'Moon' || weekdayLord === 'Jupiter' ? 4 : weekdayLord === 'Mars' ? -3 : 0;
  const romDashaBonus = dashaAffinityBoost(activeLords, [l7, l5, 'Venus', 'Jupiter'], [5, 4, 2]);
  const romGocharAdj =
    (venGood ? 7 : -4) +
    (jupGood ? 7 : -4) +
    (slowGochar.jupiterHouseFromMoon === 7 ? 3 : 0);
  const romance = clampScore(
    tara.baseScore * 0.8 +
      13 +
      romTaraBonus +
      relationBoost(varaRelation, 5) +
      relationBoost(nakLordRelation, 4) +
      romChandraAdj +
      romTithiAdj +
      romNakBonus +
      romVaraBonus +
      dashaBoost * 0.4 +
      romDashaBonus +
      romGocharAdj
  );

  // 6. Spirituality & Sadhana (Dharma 9th, Moksha 12th, Tapas 8th, Ketu/Jupiter/Saturn)
  // Authentic Jyotish note: inward/quiet lunar days (Ekadashi, Purnima, Amavasya, Pradosh,
  // 12th/9th/8th Moon) elevate Sadhana & contemplation even when worldly caution applies.
  const spiritTaraScore =
    tara.name === 'Parama Mitra' || tara.name === 'Sadhaka' || tara.name === 'Kshema'
      ? 72
      : tara.name === 'Janma' || tara.name === 'Mitra'
      ? 66
      : tara.name === 'Naidhana'
      ? 60 // Quiet retreat / detachment suits contemplation
      : 54;
  const spiritChandraAdj =
    chandraBalaHouse === 9 || chandraBalaHouse === 12
      ? 9
      : chandraBalaHouse === 5 || chandraBalaHouse === 1 || chandraBalaHouse === 8
      ? 6
      : chandraBalaHouse === 11 || chandraBalaHouse === 3
      ? 3
      : 0;
  const spiritTithiAdj =
    sky.tithiNumber === 11 || sky.tithiNumber === 26
      ? 12 // Ekadashi
      : sky.tithiNumber === 15
      ? 10 // Purnima
      : sky.tithiNumber === 29
      ? 9 // Krishna Chaturdashi (Shivaratri)
      : sky.tithiNumber === 13 || sky.tithiNumber === 28
      ? 9 // Pradosh
      : sky.tithiNumber === 30
      ? 8 // Amavasya (Pitru/Dhyana)
      : 0;
  const spiritVaraBonus =
    weekdayLord === 'Jupiter' ? 6 : weekdayLord === 'Moon' ? 5 : weekdayLord === 'Saturn' ? 4 : 0;
  const spiritDashaBonus = dashaAffinityBoost(activeLords, [l9, l12, l8, 'Ketu', 'Jupiter', 'Saturn'], [5, 4, 2]);
  const spiritGocharAdj =
    ([1, 2, 5, 7, 9, 11, 12].includes(slowGochar.jupiterHouseFromMoon) ? 6 : -2) +
    (ketuSpiritualGood ? 5 : -2);
  const spirituality = clampScore(
    spiritTaraScore +
      spiritChandraAdj +
      spiritTithiAdj +
      spiritVaraBonus +
      relationBoost(nakLordRelation, 3) +
      spiritDashaBonus +
      spiritGocharAdj
  );

  const overall = clampScore(
    financial * 0.2 +
      professional * 0.2 +
      health * 0.18 +
      luck * 0.15 +
      romance * 0.15 +
      spirituality * 0.12
  );
  const { zone, label: zoneLabel } = scoreToZone(overall);

  // Transparent Per-Domain Confidence Scoring
  const basePenalties = (sensitivity.lagnaNearCusp ? 14 : 0) + (sensitivity.moonNearNakBoundary ? 16 : 0) + (sensitivity.janmaLordIsNode ? 6 : 0);
  const paryayaNote = paryaya === 3 ? '3rd Paryaya Navatara is traditionally milder than 1st/2nd cycle.' : null;
  const taraChandraConflict =
    (tara.quality === 'auspicious' && isChandraAshtama) ||
    (tara.quality === 'caution' && [1, 3, 6, 7, 10, 11].includes(chandraBalaHouse));

  const buildConf = (
    domainBase: number,
    source: string,
    extraFactors: string[],
    penalty = 0
  ): ConfidenceAssessment => {
    const factors = [...sensitivity.notes, ...extraFactors];
    if (paryayaNote) factors.push(paryayaNote);
    if (taraChandraConflict) {
      factors.push('Mixed Tara vs Chandra Bala signal — qualitative caution warranted.');
    }
    return makeConfidence(
      domainBase - basePenalties - penalty - (taraChandraConflict ? 10 : 0) - (paryaya === 3 ? 4 : 0),
      source,
      factors
    );
  };

  const confidence: DomainConfidence = {
    overall: buildConf(
      82,
      'Navatara, Chandra Bala (Phaladeepika Ch. 26), Muhurta Chintamani & Vimshottari Dasha',
      ['Composite 0–100 index synthesizes qualitative classical factors.']
    ),
    financial: buildConf(
      81,
      'Muhurta Chintamani (Sampat/Rikta), BPHS Ch. 3 & 2nd/11th Dhana/Labha lords',
      [
        jupGood === satGood
          ? 'Jupiter & Saturn Gochar align on directional tone.'
          : 'Jupiter & Saturn Gochar give mixed signals for wealth pace.',
      ],
      jupGood === satGood ? 0 : 7
    ),
    professional: buildConf(
      82,
      'Sadhaka Tara, Phaladeepika Ch. 26 (Sun/Sat/Jup Gochar) & 10th/6th lords',
      [
        satGood === jupGood
          ? 'Slow transits agree on execution momentum.'
          : 'Execution momentum splits between Jupiter & Saturn Gochar.',
      ],
      satGood === jupGood ? 0 : 6
    ),
    health: buildConf(
      76,
      'Kshema Tara, Chandra Bala, Paksha & Lagna/6th/8th lordship',
      ['Natal Doshas, lifestyle & medical history are outside daily transit scoring.'],
      sky.tithiNumber === 30 ? 4 : 0
    ),
    luck: buildConf(
      75,
      '9th Bhagya & 5th Purva Punya lords, Jupiter Gochar & Parama Mitra Tara',
      [
        chandraBalaHouse === 9
          ? '9th-house Moon is mixed in strict Gochar but traditionally supportive for Dharma/Luck.'
          : 'Bhagya combines natal house lords with transit Jupiter support.',
      ],
      chandraBalaHouse === 9 ? 6 : 0
    ),
    romance: buildConf(
      72,
      'Muhurta Chintamani (Vivaha stars/tithis), 5th/7th lords, Venus & Jupiter Gochar',
      [
        'Classical texts score Vivaha/marriage harmony; modern dating nuances are interpretive.',
        isVivahaNakshatra ? `Moon in Vivaha-favorable star (${moonNakMeta.name}).` : 'Regular star (neutral for marriage muhurta).',
      ],
      venGood === jupGood ? 0 : 7
    ),
    spirituality: buildConf(
      70,
      'Sacred Vrat Tithis (Ekadashi/Pradosh/Purnima/Amavasya), 9th/12th lords & Ketu/Jupiter',
      [
        sky.tithiNumber === 30 || chandraBalaHouse === 12
          ? 'Schools contrast Amavasya/12th-Moon worldly caution with strong inner sadhana merit.'
          : 'Sadhana scoring reflects inner contemplation rather than outward gains.',
        sensitivity.usesTrueNode ? 'Ketu Gochar computed with True (osculating) node.' : 'Ketu Gochar computed with Mean node; schools vary on nodal Gochar houses.',
      ],
      6
    ),
  };

  const overallConfidence = confidence.overall;
  const auditNotes = Array.from(
    new Set([
      ...sensitivity.notes,
      ...(paryayaNote ? [paryayaNote] : []),
      ...(taraChandraConflict
        ? ['Navatara and Chandra Bala diverge today — cross-check Abhijit/Rahu Kaal before committing.']
        : []),
      ...(sky.tithiNumber === 30 || isSadhanaTithi
        ? [`${sky.paksha} ${sky.tithiName}: honored as a dedicated Sadhana/Vrat tithi even if worldly risk is paused.`]
        : []),
    ])
  );

  // Hourly 24-hour TRUE unequal Vedic Planetary Hora Pulse (12 day horas sunrise→sunset, 12 night horas sunset→next sunrise)
  let hourlyPulse: HoraSlot[] = [];
  if (includeHourly) {
    const horaStartIdx = HORA_SEQUENCE.indexOf(weekdayLord);
    const daySpanMs = (sunsetUtc.getTime() - sunriseUtc.getTime()) / 12;
    const nightSpanMs = (nextSunriseUtc.getTime() - sunsetUtc.getTime()) / 12;

    hourlyPulse = Array.from({ length: 24 }, (_, h) => {
      const slotStartMs =
        h < 12
          ? sunriseUtc.getTime() + h * daySpanMs
          : sunsetUtc.getTime() + (h - 12) * nightSpanMs;
      const slotEndMs = h < 12 ? slotStartMs + daySpanMs : slotStartMs + nightSpanMs;
      const sFmt = formatLocalHHMM(new Date(slotStartMs), timezone).hhmm;
      const eFmt = formatLocalHHMM(new Date(slotEndMs), timezone).hhmm;

      const lord = HORA_SEQUENCE[(horaStartIdx + h) % 7];
      const rel = getNaturalRelation(janmaLord, lord);
      const inRahuKaal = h < 12 && rangesOverlap(slotStartMs, slotEndMs, rahuKaal.startMs, rahuKaal.endMs);
      const inYamaganda = h < 12 && rangesOverlap(slotStartMs, slotEndMs, yamaganda.startMs, yamaganda.endMs);
      const inAbhijit = h < 12 && rangesOverlap(slotStartMs, slotEndMs, abhijit.startMs, abhijit.endMs);

      const horaAdj =
        relationBoost(rel, 12) +
        (inAbhijit ? 11 : 0) +
        (inRahuKaal ? -22 : 0) +
        (inYamaganda ? -10 : 0) +
        (lord === mdLord || lord === adLord || lord === pdLord ? 5 : 0);

      const hFin = clampScore(financial + horaAdj + (['Jupiter', 'Venus', 'Mercury'].includes(lord) ? 5 : 0));
      const hProf = clampScore(professional + horaAdj + (['Sun', 'Mars', 'Mercury', 'Jupiter'].includes(lord) ? 4 : 0));
      const hHealth = clampScore(health + horaAdj * 0.75 + (['Sun', 'Moon', 'Jupiter'].includes(lord) ? 5 : 0));
      const hLuck = clampScore(luck + horaAdj * 0.8 + (['Jupiter', 'Sun', 'Venus'].includes(lord) ? 5 : 0));
      const hRom = clampScore(romance + horaAdj * 0.8 + (['Venus', 'Moon', 'Jupiter'].includes(lord) ? 6 : lord === 'Mars' ? -3 : 0));
      const hSpirit = clampScore(spirituality + (inAbhijit ? 8 : 0) + (inRahuKaal ? -6 : 0) + (['Jupiter', 'Moon', 'Saturn'].includes(lord) ? 6 : 0));
      const hOverall = clampScore(
        hFin * 0.2 + hProf * 0.2 + hHealth * 0.18 + hLuck * 0.15 + hRom * 0.15 + hSpirit * 0.12
      );

      return {
        hourIndex: h,
        startLocal: sFmt,
        endLocal: eFmt,
        lord,
        relationToJanma: rel,
        inRahuKaal,
        inAbhijit,
        inYamaganda,
        scores: {
          overall: hOverall,
          financial: hFin,
          professional: hProf,
          health: hHealth,
          luck: hLuck,
          romance: hRom,
          spirituality: hSpirit,
        },
        zone: scoreToZone(hOverall).zone,
      };
    });
  }

  // Conscious decision guidance lists
  const bestFor: string[] = [];
  const avoidFor: string[] = [];

  if (zone === 'peak' || zone === 'supportive') {
    bestFor.push(`Use Abhijit Muhurta (${abhijit.startLocal}–${abhijit.endLocal}) for high-stakes calls or decisions.`);
    if (financial >= 65) bestFor.push('Long-term financial planning, disciplined allocations, and contract reviews.');
    if (professional >= 65) bestFor.push('Key presentations, negotiations, launches, and strategic milestones.');
    if (health >= 65) bestFor.push('Active workouts, preventive check-ups, and starting healthy routines.');
    if (luck >= 68) bestFor.push('Dharmic initiatives, mentorship outreach, and key applications (Bhagya peak).');
    if (romance >= 68) bestFor.push('Meaningful relationship conversations, dates, or family harmony milestones.');
  } else {
    bestFor.push('Research, backtesting, bookkeeping, rest, and quiet preparation.');
    bestFor.push('Routine maintenance tasks without irreversible risk.');
  }
  if (spirituality >= 70) {
    bestFor.push(
      `${isSadhanaTithi ? `${sky.paksha} ${sky.tithiName}: ` : ''}Strong day for japa, meditation, charity (daan), and inner reflection.`
    );
  }

  avoidFor.push(`Rahu Kaal (${rahuKaal.startLocal}–${rahuKaal.endLocal}) — avoid fresh investments or major signings.`);
  if (isChandraAshtama) avoidFor.push('Chandra Ashtama (8th Moon): pause high-risk trades and heated debates.');
  if (tara.quality === 'caution') avoidFor.push(`${tara.name} Tara: avoid impulsive financial entries or starting new ventures.`);
  if (isRiktaTithi) avoidFor.push(`Rikta Tithi (${sky.paksha} ${sky.tithiName}): traditionally unfavorable for brand-new monetary or marital commitments.`);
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
    isVivahaNakshatra,
    isSadhanaTithi,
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
    activeMdLord: mdLord,
    activeAdLord: adLord,
    activePdLord: pdLord,
    dashaAlignmentLabel,
    slowGochar,
    sunriseLocal,
    sunsetLocal,
    abhijit,
    rahuKaal,
    yamaganda,
    gulikaKaal,
    scores: {
      overall,
      financial,
      professional,
      health,
      luck,
      romance,
      spirituality,
    },
    confidence,
    overallConfidence,
    auditNotes,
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
 * Each day resolves its own active MD/AD/PD dynamically from the full Vimshottari timeline.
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
 * anchored around the given dateStr (Purnimanta convention common in North India).
 */
export function computeHinduPakshaCycle(
  chart: KundaliChart,
  anchorDateStr: string,
  dashaTimeline?: VimshottariTimeline
): HinduCycleInfo {
  const noonUtc = localDateTimeToUtc(anchorDateStr, '12:00:00', chart.input.timezone).utcDate;
  const anchorSky = getTransitMoonAndSun(noonUtc, chart.input.ayanamsha);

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
 * Generates a 7-day weekly window starting from startDateStr.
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

/**
 * Builds a 9-planet × 7-day weekly spectrum matrix showing whether each planet
 * behaves as Benefic, Neutral, or Malefic each day based on classical Gochar
 * (transit house from Natal Moon), Janma Nakshatra friendship, weekday/Moon-star
 * resonance, and running Vimshottari Dasha. Respects chart's True vs Mean node setting.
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
  const nowStr = todayRefStr ?? new Date().toISOString().slice(0, 10);

  const monthAbbr = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const dayReports = Array.from({ length: 7 }, (_, i) => {
    const dateStr = addDaysToDateStr(weekStartDateStr, i);
    const noonUtc = localDateTimeToUtc(dateStr, '12:00:00', chart.input.timezone).utcDate;
    const [yy, mm, dd] = dateStr.split('-').map(Number);
    const weekdayIdx = new Date(Date.UTC(yy, mm - 1, dd)).getUTCDay();
    const sky = getTransitMoonAndSun(noonUtc, chart.input.ayanamsha);
    const { md, ad, pd } = resolveDashaAtDate(dasha, noonUtc);
    return {
      dateStr,
      noonUtc,
      weekdayShort: VARA_NAMES[weekdayIdx].slice(0, 3),
      weekdayLord: VARA_LORDS[weekdayIdx],
      moonNakLord: NAKSHATRAS[sky.moonNakshatraIndex].lord,
      dayMonth: `${dd} ${monthAbbr[mm - 1]}`,
      isToday: dateStr === nowStr,
      mdLord: md?.lord ?? null,
      adLord: ad?.lord ?? null,
      pdLord: pd?.lord ?? null,
    };
  });

  const rows: PlanetWeekRow[] = GRAHA_ORDER.map((planet) => {
    const meta = GRAHA_META[planet];
    const refDay = dayReports.find((d) => d.isToday) ?? dayReports[0];
    const dashaTag: 'MD' | 'AD' | 'PD' | null =
      refDay.mdLord === planet
        ? 'MD'
        : refDay.adLord === planet
        ? 'AD'
        : refDay.pdLord === planet
        ? 'PD'
        : null;

    const relJanma = getNaturalRelation(janmaLord, planet);

    const cells: PlanetDayCell[] = dayReports.map((day) => {
      const signIdx = getPlanetTransitSign(
        day.noonUtc,
        planet,
        chart.input.ayanamsha,
        chart.input.nodeType
      );
      const houseFromMoon = ((signIdx - natalMoon.signIndex + 12) % 12) + 1;
      const isGocharGood = GOCHAR_BENEFIC_HOUSES[planet].includes(houseFromMoon);
      const isGocharTough =
        houseFromMoon === 8 ||
        houseFromMoon === 12 ||
        (houseFromMoon === 4 && planet !== 'Mercury' && planet !== 'Venus');

      const varaRel = getNaturalRelation(planet, day.weekdayLord);
      const nakRel = getNaturalRelation(planet, day.moonNakLord);
      const isVaraSelf = planet === day.weekdayLord;
      const isNakSelf = planet === day.moonNakLord;
      const dayDashaTag =
        day.mdLord === planet ? 'MD' : day.adLord === planet ? 'AD' : day.pdLord === planet ? 'PD' : null;

      const score = clampScore(
        50 +
          (isGocharGood ? 20 : isGocharTough ? -18 : -2) +
          relationBoost(relJanma, 8) +
          (isVaraSelf ? 12 : relationBoost(varaRel, 9)) +
          (isNakSelf ? 10 : relationBoost(nakRel, 7)) +
          (dayDashaTag === 'MD' ? 6 : dayDashaTag === 'AD' ? 4 : dayDashaTag === 'PD' ? 2 : 0)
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
  const noonUtc = localDateTimeToUtc(today.dateStr, '12:00:00', chart.input.timezone).utcDate;
  const { md, ad, pd } = resolveDashaAtDate(dasha, noonUtc);

  return GRAHA_ORDER.map((planet) => {
    const meta = GRAHA_META[planet];
    const rel = getNaturalRelation(janmaLord, planet);
    const inCurrentDasha =
      md?.lord === planet
        ? 'MD'
        : ad?.lord === planet
        ? 'AD'
        : pd?.lord === planet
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
