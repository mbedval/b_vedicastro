import * as Astronomy from 'astronomy-engine';
import { computeAyanamsha, formatDms, normalizeDeg } from './ayanamsha';
import { computeDignity, GRAHA_META, NAKSHATRAS, RASHIS } from './constants';
import { computeVimshottariDasha } from './dasha';
import { getNaturalRelation } from './matchmaking';
import type { FriendshipRelation } from './matchmaking';
import { formatProfileName } from './naming';
import { GOCHAR_BENEFIC_HOUSES, NAVATARA_META, resolveDashaAtDate, VARA_NAMES } from './nakshatraTiming';
import type { TaraMeta } from './nakshatraTiming';
import { getTimeZoneOffsetMinutes, localDateTimeToUtc } from './timezone';
import type { AyanamshaType, Dignity, GrahaId, KundaliChart, NodeType } from './types';

export interface ExplorerLocation {
  placeLabel: string;
  latitude: number;
  longitude: number;
  timezone: string;
  ayanamsha: AyanamshaType;
  nodeType: NodeType;
}

export interface NakshatraRichMeta {
  index: number;
  name: string;
  sanskrit: string;
  lord: GrahaId;
  deity: string;
  symbol: string;
  gana: 'Deva' | 'Manushya' | 'Rakshasa';
  nature: string; // Classical Muhurta nature (Kshipra, Dhruva, Tikshna, Ugra, Mridu, Chara, Misra)
  element: string;
  zodiacSpan: string;
  meaning: string;
  bestFor: string;
  avoidFor: string;
}

const NAK_SPAN = 360 / 27;
const PADA_SPAN = NAK_SPAN / 4;
const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

function zodiacSpanForNak(index: number): string {
  const s = index * NAK_SPAN;
  const e = (index + 1) * NAK_SPAN;
  const fmt = (deg: number) => {
    const signIdx = Math.floor(normalizeDeg(deg) / 30);
    const inSign = normalizeDeg(deg) - signIdx * 30;
    const d = Math.floor(inSign);
    const m = Math.round((inSign - d) * 60);
    const adjD = m === 60 ? d + 1 : d;
    const adjM = m === 60 ? 0 : m;
    return `${RASHIS[signIdx].name} ${adjD}°${String(adjM).padStart(2, '0')}′`;
  };
  const endSign = Math.floor(normalizeDeg(e - 0.0001) / 30);
  const endInSign = e - endSign * 30;
  const eDeg = Math.round(endInSign * 60) / 60;
  const eD = Math.floor(eDeg);
  const eM = Math.round((eDeg - eD) * 60);
  const endStr = `${RASHIS[endSign].name} ${eD}°${String(eM).padStart(2, '0')}′`;
  return `${fmt(s)} – ${endStr}`;
}

const RAW_NAK_DETAILS: readonly Omit<NakshatraRichMeta, 'index' | 'name' | 'lord' | 'zodiacSpan'>[] = [
  { sanskrit: 'अश्विनी', deity: 'Ashwini Kumaras', symbol: 'Horse head', gana: 'Deva', nature: 'Kshipra (Swift)', element: 'Earth', meaning: 'Healing, swift action & fresh beginnings', bestFor: 'Travel, healing, learning, vehicle/medicine starts', avoidFor: 'Long drawn-out bureaucratic waits' },
  { sanskrit: 'भरणी', deity: 'Yama', symbol: 'Yoni (Womb)', gana: 'Manushya', nature: 'Ugra (Fierce)', element: 'Earth', meaning: 'Transformation, bearing responsibility & renewal', bestFor: 'Creative labor, discipline, pruning excess, deep focus', avoidFor: 'Lighthearted weddings or hasty borrowing' },
  { sanskrit: 'कृत्तिका', deity: 'Agni (Fire)', symbol: 'Flame / Razor', gana: 'Rakshasa', nature: 'Misra (Mixed)', element: 'Fire', meaning: 'Purification, sharp discernment & courage', bestFor: 'Cooking, rituals, cutting bad habits, decisive audits', avoidFor: 'Emotional arguments or soft diplomacy' },
  { sanskrit: 'रोहिणी', deity: 'Brahma (Prajapati)', symbol: 'Ox cart / Chariot', gana: 'Manushya', nature: 'Dhruva (Fixed)', element: 'Earth', meaning: 'Growth, abundance, beauty & fertility', bestFor: 'Marriage, business starts, agriculture, real estate, art', avoidFor: 'Confrontational disputes or destructive work' },
  { sanskrit: 'मृगशिरा', deity: 'Soma (Moon)', symbol: 'Deer head', gana: 'Deva', nature: 'Mridu (Soft)', element: 'Earth', meaning: 'Curiosity, searching, gentleness & refinement', bestFor: 'Research, romance, travel, music, wearing new attire', avoidFor: 'Harsh confrontation or rigid ultimatums' },
  { sanskrit: 'आर्द्रा', deity: 'Rudra (Shiva)', symbol: 'Teardrop / Diamond', gana: 'Manushya', nature: 'Tikshna (Sharp)', element: 'Water', meaning: 'Stormy clarity, breakthrough & emotional release', bestFor: 'Solving tough problems, technology, research, clearing old issues', avoidFor: 'Gentle celebrations, weddings, or risky new launches' },
  { sanskrit: 'पुनर्वसु', deity: 'Aditi', symbol: 'Bow & Quiver', gana: 'Deva', nature: 'Chara (Movable)', element: 'Water', meaning: 'Return of light, renewal & optimistic recovery', bestFor: 'Second chances, travel, spiritual study, home harmony', avoidFor: 'Lending large sums recklessly or petty disputes' },
  { sanskrit: 'पुष्य', deity: 'Brihaspati (Jupiter)', symbol: 'Lotus / Cow udder', gana: 'Deva', nature: 'Kshipra (Swift)', element: 'Water', meaning: 'Supreme nourishment, wisdom & auspicious grace', bestFor: 'Gold/long-term investments, learning, charity, health starts', avoidFor: 'Traditional texts avoid weddings on Pushya alone' },
  { sanskrit: 'आश्लेषा', deity: 'Nagas (Serpents)', symbol: 'Coiled serpent', gana: 'Rakshasa', nature: 'Tikshna (Sharp)', element: 'Water', meaning: 'Intense insight, psychology & protective grip', bestFor: 'Strategy, occult/medical study, detox, boundary setting', avoidFor: 'Blind trust, impulsive speculation, or weddings' },
  { sanskrit: 'मघा', deity: 'Pitris (Ancestors)', symbol: 'Royal throne', gana: 'Rakshasa', nature: 'Ugra (Fierce)', element: 'Water', meaning: 'Lineage, dignity, leadership & ancestral honor', bestFor: 'Ancestral rites, leadership ceremonies, honoring elders', avoidFor: 'Humiliating others or ignoring tradition' },
  { sanskrit: 'पूर्व फाल्गुनी', deity: 'Bhaga', symbol: 'Front legs of bed / Hammock', gana: 'Manushya', nature: 'Ugra (Fierce)', element: 'Water', meaning: 'Pleasure, creativity, affection & relaxation', bestFor: 'Romance, arts, rest, celebrations, networking', avoidFor: 'Heavy ascetic fasting or harsh conflict' },
  { sanskrit: 'उत्तर फाल्गुनी', deity: 'Aryaman', symbol: 'Back legs of bed', gana: 'Manushya', nature: 'Dhruva (Fixed)', element: 'Fire', meaning: 'Lasting commitment, patronage & agreements', bestFor: 'Marriage, contracts, partnerships, career foundations', avoidFor: 'Breaking promises or hasty exits' },
  { sanskrit: 'हस्त', deity: 'Savitar (Sun)', symbol: 'Open hand / Fist', gana: 'Deva', nature: 'Kshipra (Swift)', element: 'Fire', meaning: 'Skill, craft, precision & manifesting results', bestFor: 'Trade, crafts, healing, writing, buying tools, agreements', avoidFor: 'Lazy procrastination or careless shortcuts' },
  { sanskrit: 'चित्रा', deity: 'Vishwakarma', symbol: 'Bright jewel / Pearl', gana: 'Rakshasa', nature: 'Mridu (Soft)', element: 'Fire', meaning: 'Design, brilliance, architecture & charisma', bestFor: 'Design, architecture, jewelry, branding, art launches', avoidFor: 'Ego battles or superficial spending' },
  { sanskrit: 'स्वाति', deity: 'Vayu (Wind)', symbol: 'Coral / Young shoot', gana: 'Deva', nature: 'Chara (Movable)', element: 'Fire', meaning: 'Independence, adaptability & trade winds', bestFor: 'Commerce, travel, networking, flexible negotiations', avoidFor: 'Over-rigid control or aggressive confrontation' },
  { sanskrit: 'विशाखा', deity: 'Indra & Agni', symbol: 'Triumphal arch', gana: 'Rakshasa', nature: 'Misra (Mixed)', element: 'Fire', meaning: 'Focused ambition, determination & goal mastery', bestFor: 'Competitive goals, ceremonies, disciplined effort', avoidFor: 'Obsessive rivalry or impatience with delays' },
  { sanskrit: 'अनुराधा', deity: 'Mitra', symbol: 'Lotus / Archway', gana: 'Deva', nature: 'Mridu (Soft)', element: 'Fire', meaning: 'Devotion, loyal friendship & balanced teamwork', bestFor: 'Marriage, collaborations, meditation, foreign travel', avoidFor: 'Cynicism or breaking trusted bonds' },
  { sanskrit: 'ज्येष्ठा', deity: 'Indra', symbol: 'Earring / Umbrella', gana: 'Rakshasa', nature: 'Tikshna (Sharp)', element: 'Air', meaning: 'Seniority, protection & overcoming high stakes', bestFor: 'Executive responsibility, strategy, protecting assets', avoidFor: 'Weddings, petty ego clashes, or impulsive risks' },
  { sanskrit: 'मूल', deity: 'Nirriti', symbol: 'Tied roots / Lion tail', gana: 'Rakshasa', nature: 'Tikshna (Sharp)', element: 'Air', meaning: 'Root investigation, truth-seeking & deep reset', bestFor: 'Research, medicine, spiritual inquiry, digging to root cause', avoidFor: 'Quick surface fixes or lending carelessly' },
  { sanskrit: 'पूर्वाषाढ़ा', deity: 'Apas (Water)', symbol: 'Elephant tusk / Fan', gana: 'Manushya', nature: 'Ugra (Fierce)', element: 'Air', meaning: 'Invincible resolve, purification & momentum', bestFor: 'Public speaking, debates, water journeys, resolving disputes', avoidFor: 'Over-confidence without checking facts' },
  { sanskrit: 'उत्तराषाढ़ा', deity: 'Vishwadevas', symbol: 'Elephant tusk / Planks', gana: 'Manushya', nature: 'Dhruva (Fixed)', element: 'Air', meaning: 'Enduring victory, ethics & lasting foundations', bestFor: 'Long-term projects, marriage, governance, foundations', avoidFor: 'Shortcuts or unethical compromises' },
  { sanskrit: 'श्रवण', deity: 'Vishnu', symbol: 'Ear / Three footprints', gana: 'Deva', nature: 'Chara (Movable)', element: 'Air', meaning: 'Listening, sacred knowledge & steady alignment', bestFor: 'Education, mentoring, travel, spiritual listening, media', avoidFor: 'Gossip or ignoring wise advice' },
  { sanskrit: 'धनिष्ठा', deity: 'Eight Vasus', symbol: 'Drum / Flute', gana: 'Rakshasa', nature: 'Chara (Movable)', element: 'Ether', meaning: 'Rhythm, prosperity, talent & recognition', bestFor: 'Music, finance, group ventures, property, celebrations', avoidFor: 'Rigid isolation or selfish hoarding' },
  { sanskrit: 'शतभिषा', deity: 'Varuna', symbol: 'Empty circle / 100 stars', gana: 'Rakshasa', nature: 'Chara (Movable)', element: 'Ether', meaning: 'Healing, cosmic research & veiled insight', bestFor: 'Medicine, astrology, science, solitude, ocean/travel', avoidFor: 'Secretive dealings or ignoring health signs' },
  { sanskrit: 'पूर्व भाद्रपद', deity: 'Aja Ekapada', symbol: 'Two-faced man / Sword', gana: 'Manushya', nature: 'Ugra (Fierce)', element: 'Ether', meaning: 'Spiritual fire, idealism & transformative courage', bestFor: 'Tapa/meditation, research, charity, serious planning', avoidFor: 'Reckless speculation or harsh judgments' },
  { sanskrit: 'उत्तर भाद्रपद', deity: 'Ahir Budhnya', symbol: 'Twin legs / Serpent', gana: 'Manushya', nature: 'Dhruva (Fixed)', element: 'Ether', meaning: 'Deep calm, compassion, wisdom & stability', bestFor: 'Marriage, charity, counseling, long-term foundations, yoga', avoidFor: 'Impatient rushing or neglecting rest' },
  { sanskrit: 'रेवती', deity: 'Pushan', symbol: 'Drum / Fish', gana: 'Deva', nature: 'Mridu (Soft)', element: 'Ether', meaning: 'Safe journeys, completion, kindness & abundance', bestFor: 'Travel, marriage, pet/animal care, closing cycles, creative work', avoidFor: 'Harsh confrontation or excessive self-doubt' },
];

export const NAKSHATRA_CATALOG: readonly NakshatraRichMeta[] = NAKSHATRAS.map((n, i) => ({
  index: i,
  name: n.name,
  lord: n.lord,
  zodiacSpan: zodiacSpanForNak(i),
  ...RAW_NAK_DETAILS[i],
}));

export interface GrahaRichMeta {
  id: GrahaId;
  sanskritName: string;
  symbol: string;
  color: string;
  avgTransitLabel: string;
  dayRuled: string;
  element: string;
  karakatwa: string;
  exaltation: string;
  debilitation: string;
  ownSignsLabel: string;
}

export const GRAHA_CATALOG: Record<GrahaId, GrahaRichMeta> = {
  Sun: { id: 'Sun', sanskritName: 'Surya', symbol: '☉', color: '#c2590a', avgTransitLabel: '~30 days / sign', dayRuled: 'Sunday', element: 'Fire', karakatwa: 'Vitality, soul, father, authority, leadership & career dignity', exaltation: 'Aries', debilitation: 'Libra', ownSignsLabel: 'Leo' },
  Moon: { id: 'Moon', sanskritName: 'Chandra', symbol: '☽', color: '#2563a6', avgTransitLabel: '~2.25 days / sign', dayRuled: 'Monday', element: 'Water', karakatwa: 'Mind, emotions, mother, comfort, sleep & public sentiment', exaltation: 'Taurus', debilitation: 'Scorpio', ownSignsLabel: 'Cancer' },
  Mars: { id: 'Mars', sanskritName: 'Mangala', symbol: '♂', color: '#b83227', avgTransitLabel: '~45 days / sign', dayRuled: 'Tuesday', element: 'Fire', karakatwa: 'Energy, courage, property, siblings, drive & stamina', exaltation: 'Capricorn', debilitation: 'Cancer', ownSignsLabel: 'Aries, Scorpio' },
  Mercury: { id: 'Mercury', sanskritName: 'Budha', symbol: '☿', color: '#1b7f4c', avgTransitLabel: '~25–60 days / sign', dayRuled: 'Wednesday', element: 'Earth', karakatwa: 'Intellect, speech, commerce, analysis, contracts & skill', exaltation: 'Virgo', debilitation: 'Pisces', ownSignsLabel: 'Gemini, Virgo' },
  Jupiter: { id: 'Jupiter', sanskritName: 'Guru', symbol: '♃', color: '#a16207', avgTransitLabel: '~1 year / sign', dayRuled: 'Thursday', element: 'Ether', karakatwa: 'Wisdom, fortune, dharma, teachers, wealth growth & children', exaltation: 'Cancer', debilitation: 'Capricorn', ownSignsLabel: 'Sagittarius, Pisces' },
  Venus: { id: 'Venus', sanskritName: 'Shukra', symbol: '♀', color: '#9d174d', avgTransitLabel: '~25–50 days / sign', dayRuled: 'Friday', element: 'Water', karakatwa: 'Love, marriage, luxury, arts, harmony & comforts', exaltation: 'Pisces', debilitation: 'Virgo', ownSignsLabel: 'Taurus, Libra' },
  Saturn: { id: 'Saturn', sanskritName: 'Shani', symbol: '♄', color: '#3730a3', avgTransitLabel: '~2.5 years / sign', dayRuled: 'Saturday', element: 'Air', karakatwa: 'Discipline, karma, longevity, structure, endurance & delays', exaltation: 'Libra', debilitation: 'Aries', ownSignsLabel: 'Capricorn, Aquarius' },
  Rahu: { id: 'Rahu', sanskritName: 'Rahu', symbol: '☊', color: '#475569', avgTransitLabel: '~1.5 years / sign (Rx)', dayRuled: 'Saturday (proxy)', element: 'Air', karakatwa: 'Ambition, innovation, foreign ties, amplification & sudden shifts', exaltation: 'Taurus / Gemini*', debilitation: 'Scorpio / Sag.*', ownSignsLabel: 'Aquarius (co-lord)' },
  Ketu: { id: 'Ketu', sanskritName: 'Ketu', symbol: '☋', color: '#6b4f3a', avgTransitLabel: '~1.5 years / sign (Rx)', dayRuled: 'Tuesday (proxy)', element: 'Fire', karakatwa: 'Moksha, detachment, spirituality, intuition & root mastery', exaltation: 'Scorpio / Sag.*', debilitation: 'Taurus / Gem.*', ownSignsLabel: 'Scorpio (co-lord)' },
};

const BODY_MAP: Partial<Record<GrahaId, Astronomy.Body>> = {
  Sun: Astronomy.Body.Sun,
  Moon: Astronomy.Body.Moon,
  Mars: Astronomy.Body.Mars,
  Mercury: Astronomy.Body.Mercury,
  Jupiter: Astronomy.Body.Jupiter,
  Venus: Astronomy.Body.Venus,
  Saturn: Astronomy.Body.Saturn,
};

const CHOGHADIYA_ORDER = ['Udveg', 'Char', 'Labh', 'Amrit', 'Kaal', 'Shubh', 'Rog'] as const;
type ChoghadiyaName = (typeof CHOGHADIYA_ORDER)[number];
const CHOGHADIYA_START_IDX: readonly number[] = [0, 3, 6, 2, 5, 1, 4]; // Sun=0..Sat=6
const CHOGHADIYA_META: Record<ChoghadiyaName, { tone: 'favorable' | 'neutral' | 'unfavorable'; ruler: string; note: string }> = {
  Amrit: { tone: 'favorable', ruler: 'Moon', note: 'Best / Nectar — all auspicious starts & decisions' },
  Shubh: { tone: 'favorable', ruler: 'Jupiter', note: 'Auspicious — ceremonies, study, investments & peace' },
  Labh:  { tone: 'favorable', ruler: 'Mercury', note: 'Gain — business, finance, trade & education' },
  Char:  { tone: 'neutral',   ruler: 'Venus', note: 'Movable — travel, flexible tasks & quick meetings' },
  Udveg: { tone: 'unfavorable', ruler: 'Sun', note: 'Anxiety — avoid fresh emotional or risky commitments' },
  Kaal:  { tone: 'unfavorable', ruler: 'Saturn', note: 'Time / Delay — skip auspicious launches or speculation' },
  Rog:   { tone: 'unfavorable', ruler: 'Mars', note: 'Disease / Friction — avoid debates, surgery (elective) & risks' },
};

const RAHU_KAAL_SLOT: readonly number[] = [8, 2, 7, 5, 6, 4, 3];
const YAMAGANDA_SLOT: readonly number[] = [5, 4, 3, 2, 1, 7, 6];
const GULIKA_SLOT: readonly number[] = [7, 6, 5, 4, 3, 2, 1];

function eclipticToCartesian(ecl: Astronomy.EclipticCoordinates): [number, number, number] {
  const lon = ecl.elon * DEG_TO_RAD;
  const lat = ecl.elat * DEG_TO_RAD;
  const r = Math.hypot(ecl.vec.x, ecl.vec.y, ecl.vec.z);
  const cosLat = Math.cos(lat);
  return [r * cosLat * Math.cos(lon), r * cosLat * Math.sin(lon), r * Math.sin(lat)];
}

function rahuTropical(time: Astronomy.AstroTime, nodeType: NodeType): number {
  if (nodeType === 'true') {
    const dt = 60 / 86400;
    const r = eclipticToCartesian(Astronomy.Ecliptic(Astronomy.GeoVector(Astronomy.Body.Moon, time, false)));
    const rm = eclipticToCartesian(Astronomy.Ecliptic(Astronomy.GeoVector(Astronomy.Body.Moon, time.AddDays(-dt), false)));
    const rp = eclipticToCartesian(Astronomy.Ecliptic(Astronomy.GeoVector(Astronomy.Body.Moon, time.AddDays(dt), false)));
    const v: [number, number, number] = [rp[0] - rm[0], rp[1] - rm[1], rp[2] - rm[2]];
    const hx = r[1] * v[2] - r[2] * v[1];
    const hy = r[2] * v[0] - r[0] * v[2];
    return normalizeDeg(Math.atan2(hx, -hy) * RAD_TO_DEG);
  }
  const tc = time.tt / 36525.0;
  return normalizeDeg(125.0445479 - 1934.1362891 * tc + 0.0020754 * tc * tc + (tc * tc * tc) / 467441.0);
}

function planetSiderealLon(utcDate: Date, id: GrahaId, ayanamsha: AyanamshaType, nodeType: NodeType): number {
  const t = Astronomy.MakeTime(utcDate);
  const ayan = computeAyanamsha(t, ayanamsha);
  let trop: number;
  if (id === 'Rahu') trop = rahuTropical(t, nodeType);
  else if (id === 'Ketu') trop = normalizeDeg(rahuTropical(t, nodeType) + 180);
  else trop = normalizeDeg(Astronomy.Ecliptic(Astronomy.GeoVector(BODY_MAP[id]!, t, true)).elon);
  return normalizeDeg(trop - ayan);
}

function signedAngleDiff(a: number, b: number): number {
  let d = (a - b) % 360;
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  return d;
}

function bisectCrossing(
  loMs: number,
  hiMs: number,
  targetDeg: number,
  getLon: (ms: number) => number
): Date {
  let a = loMs;
  let b = hiMs;
  let da = signedAngleDiff(getLon(a), targetDeg);
  for (let i = 0; i < 18; i++) {
    const mid = Math.floor((a + b) / 2);
    const dm = signedAngleDiff(getLon(mid), targetDeg);
    if ((da <= 0 && dm >= 0) || (da >= 0 && dm <= 0)) b = mid;
    else {
      a = mid;
      da = dm;
    }
  }
  return new Date(b);
}

function fmtLocalDT(utcDate: Date, tz: string): string {
  const offMin = getTimeZoneOffsetMinutes(utcDate, tz);
  const d = new Date(utcDate.getTime() + offMin * 60000);
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mi = String(d.getUTCMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${mi}`;
}

function fmtDuration(ms: number): string {
  const totalMin = Math.max(0, Math.round(ms / 60000));
  const days = Math.floor(totalMin / 1440);
  const hrs = Math.floor((totalMin % 1440) / 60);
  const mins = totalMin % 60;
  if (days >= 365) {
    return `${(days / 365.2425).toFixed(2)}y (${days}d)`;
  }
  if (days > 0) return `${days}d ${hrs}h`;
  return `${hrs}h ${String(mins).padStart(2, '0')}m`;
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
    // Polar fallback
  }
  if (!rise || !set || set.getTime() <= rise.getTime()) {
    rise = localDateTimeToUtc(dateStr, '06:00:00', tz).utcDate;
    set = localDateTimeToUtc(dateStr, '18:00:00', tz).utcDate;
  }
  return { sunriseUtc: rise, sunsetUtc: set };
}

/* -------------------------------------------------------------------------- */
/* 1. NAKSHATRA (STAR) EXPLORER                                               */
/* -------------------------------------------------------------------------- */

export interface NakshatraPadaSlot {
  pada: number; // 1..4
  navamsaSign: string;
  startLocal: string;
  endLocal: string;
}

export interface DayTimeSlot {
  label: string;
  category: 'muhurta' | 'choghadiya' | 'avoid';
  tone: 'favorable' | 'neutral' | 'unfavorable';
  startLocal: string;
  endLocal: string;
  note: string;
  overlapsStar: boolean;
}

export interface NakshatraOccurrence {
  index: number;
  startDateStr: string;
  startLocal: string;
  endLocal: string;
  durationLabel: string;
  status: 'running' | 'upcoming' | 'past';
  weekdayName: string;
  sunriseLocal: string;
  sunsetLocal: string;
  padas: NakshatraPadaSlot[];
  daySlots: DayTimeSlot[];
}

export interface NakshatraStudyReport {
  meta: NakshatraRichMeta;
  occurrences: NakshatraOccurrence[];
  personalRelation: {
    personName: string;
    tara: TaraMeta;
    isJanmaStar: boolean;
  } | null;
}

function buildDayTimeSlots(
  dateStr: string,
  starStartMs: number,
  starEndMs: number,
  location: ExplorerLocation
): { sunriseLocal: string; sunsetLocal: string; weekdayName: string; slots: DayTimeSlot[] } {
  const { latitude, longitude, timezone } = location;
  const { sunriseUtc, sunsetUtc } = getSunRiseSet(dateStr, latitude, longitude, timezone);
  const riseMs = sunriseUtc.getTime();
  const setMs = sunsetUtc.getTime();
  const spanMs = setMs - riseMs;

  const [yy, mm, dd] = dateStr.split('-').map(Number);
  const weekdayIdx = new Date(Date.UTC(yy, mm - 1, dd)).getUTCDay();
  const weekdayName = VARA_NAMES[weekdayIdx];

  const overlap = (a: number, b: number) => a < starEndMs && starStartMs < b;
  const hhmm = (ms: number) => fmtLocalDT(new Date(ms), timezone).slice(11);

  const slots: DayTimeSlot[] = [];

  // Brahma Muhurta: 96 min to 48 min before local sunrise
  const bmStart = riseMs - 96 * 60000;
  const bmEnd = riseMs - 48 * 60000;
  slots.push({
    label: 'Brahma Muhurta',
    category: 'muhurta',
    tone: 'favorable',
    startLocal: hhmm(bmStart),
    endLocal: hhmm(bmEnd),
    note: 'Peak dawn window for meditation, mantra japa, study & sankalp.',
    overlapsStar: overlap(bmStart, bmEnd),
  });

  // Abhijit Muhurta: 8th of 15 daytime muhurtas
  const abStart = riseMs + (spanMs * 7) / 15;
  const abEnd = riseMs + (spanMs * 8) / 15;
  slots.push({
    label: 'Abhijit Muhurta',
    category: 'muhurta',
    tone: 'favorable',
    startLocal: hhmm(abStart),
    endLocal: hhmm(abEnd),
    note: 'Classic midday auspicious window overriding minor blemishes.',
    overlapsStar: overlap(abStart, abEnd),
  });

  // 8 Daytime Choghadiya slots
  const startChogIdx = CHOGHADIYA_START_IDX[weekdayIdx];
  for (let i = 0; i < 8; i++) {
    const cName = CHOGHADIYA_ORDER[(startChogIdx + i) % 7];
    const cMeta = CHOGHADIYA_META[cName];
    const s = riseMs + (spanMs * i) / 8;
    const e = riseMs + (spanMs * (i + 1)) / 8;
    slots.push({
      label: `${cName} Choghadiya`,
      category: 'choghadiya',
      tone: cMeta.tone,
      startLocal: hhmm(s),
      endLocal: hhmm(e),
      note: `${cMeta.ruler} · ${cMeta.note}`,
      overlapsStar: overlap(s, e),
    });
  }

  // Rahu Kaal, Yamaganda, Gulika Kaal
  const addBad = (label: string, slot1: number, note: string) => {
    const s = riseMs + (spanMs * (slot1 - 1)) / 8;
    const e = riseMs + (spanMs * slot1) / 8;
    slots.push({
      label,
      category: 'avoid',
      tone: 'unfavorable',
      startLocal: hhmm(s),
      endLocal: hhmm(e),
      note,
      overlapsStar: overlap(s, e),
    });
  };
  addBad('Rahu Kaal', RAHU_KAAL_SLOT[weekdayIdx], 'Avoid brand-new financial, marriage, or major launches.');
  addBad('Yamaganda', YAMAGANDA_SLOT[weekdayIdx], 'Traditionally avoided for auspicious starts & major journeys.');
  addBad('Gulika Kaal', GULIKA_SLOT[weekdayIdx], 'Repeating karma window — skip fresh loans or negative starts.');

  // Sort chronologically by startLocal for clean timeline reading
  slots.sort((a, b) => a.startLocal.localeCompare(b.startLocal));

  return {
    sunriseLocal: hhmm(riseMs),
    sunsetLocal: hhmm(setMs),
    weekdayName,
    slots,
  };
}

/**
 * Computes exact Moon transit occurrences (start/end local date & time + 4 Pada Navamsa transitions
 * + favorable/unfavorable day time slots) for a chosen Nakshatra across upcoming sidereal cycles.
 */
export function computeNakshatraStudy(
  nakshatraIndex: number,
  anchorDateStr: string,
  location: ExplorerLocation,
  options?: { count?: number; activeChart?: KundaliChart | null; nowUtc?: Date }
): NakshatraStudyReport {
  const safeIdx = ((nakshatraIndex % 27) + 27) % 27;
  const count = options?.count ?? 6;
  const nowMs = (options?.nowUtc ?? new Date()).getTime();
  const meta = NAKSHATRA_CATALOG[safeIdx];
  const getMoon = (ms: number) =>
    planetSiderealLon(new Date(ms), 'Moon', location.ayanamsha, location.nodeType);

  const startDeg = safeIdx * NAK_SPAN;
  const endDeg = normalizeDeg((safeIdx + 1) * NAK_SPAN);

  // Start scanning 2 days before anchor so an occurrence already running right now is caught!
  const anchorUtc = localDateTimeToUtc(anchorDateStr, '00:00:00', location.timezone).utcDate;
  const scanStartMs = anchorUtc.getTime() - 2 * 86400000;
  const stepMs = 4 * 3600000; // 4-hour step (Moon moves ~2.2° per 4h, well inside 13.33° nakshatra)
  const maxSteps = Math.ceil((count * 32 * 86400000) / stepMs);

  const occurrences: NakshatraOccurrence[] = [];
  let prevMs = scanStartMs;
  let prevLon = getMoon(prevMs);

  for (let i = 1; i <= maxSteps && occurrences.length < count; i++) {
    const curMs = scanStartMs + i * stepMs;
    const curLon = getMoon(curMs);
    const prevDiff = signedAngleDiff(prevLon, startDeg);
    const curDiff = signedAngleDiff(curLon, startDeg);

    // Forward crossing of star entry degree
    if (prevDiff < 0 && curDiff >= 0 && Math.abs(curDiff - prevDiff) < 90) {
      const entryUtc = bisectCrossing(prevMs, curMs, startDeg, getMoon);
      const entryMs = entryUtc.getTime();

      // Now find exit degree forward (Moon stays ~22-27h in a nakshatra)
      let ePrevMs = entryMs;
      let exitUtc = new Date(entryMs + 25 * 3600000);
      for (let j = 1; j <= 12; j++) {
        const eCurMs = entryMs + j * 3 * 3600000;
        const d0 = signedAngleDiff(getMoon(ePrevMs), endDeg);
        const d1 = signedAngleDiff(getMoon(eCurMs), endDeg);
        if (d0 <= 0 && d1 >= 0 && Math.abs(d1 - d0) < 90) {
          exitUtc = bisectCrossing(ePrevMs, eCurMs, endDeg, getMoon);
          break;
        }
        ePrevMs = eCurMs;
      }
      const exitMs = exitUtc.getTime();

      // Exact 4 Pada boundaries inside [entryMs, exitMs]
      const padas: NakshatraPadaSlot[] = [];
      let pPrevMs = entryMs;
      for (let p = 1; p <= 4; p++) {
        const pEndDeg = normalizeDeg(startDeg + p * PADA_SPAN);
        let pEndMs = p === 4 ? exitMs : pPrevMs + (exitMs - entryMs) / 4;
        if (p < 4) {
          let lo = pPrevMs;
          let hi = exitMs;
          let dlo = signedAngleDiff(getMoon(lo), pEndDeg);
          for (let b = 0; b < 16; b++) {
            const mid = Math.floor((lo + hi) / 2);
            const dm = signedAngleDiff(getMoon(mid), pEndDeg);
            if ((dlo <= 0 && dm >= 0) || (dlo >= 0 && dm <= 0)) hi = mid;
            else {
              lo = mid;
              dlo = dm;
            }
          }
          pEndMs = hi;
        }
        // D9 Navamsa sign index = floor(normalizeDeg(siderealDeg) / (30/9)) % 12
        const midLon = getMoon(Math.floor((pPrevMs + pEndMs) / 2));
        const navSignIdx = Math.floor(midLon / (30 / 9)) % 12;
        padas.push({
          pada: p,
          navamsaSign: RASHIS[navSignIdx].name,
          startLocal: fmtLocalDT(new Date(pPrevMs), location.timezone),
          endLocal: fmtLocalDT(new Date(pEndMs), location.timezone),
        });
        pPrevMs = pEndMs;
      }

      const startLocal = fmtLocalDT(entryUtc, location.timezone);
      const endLocal = fmtLocalDT(exitUtc, location.timezone);
      // Use the calendar date covering the daytime majority (entry date if before 16:00, else next day)
      const entryHour = Number(startLocal.slice(11, 13));
      const baseDate = startLocal.slice(0, 10);
      const displayDateStr =
        entryHour >= 16
          ? (() => {
              const [y, m, d] = baseDate.split('-').map(Number);
              const dt = new Date(Date.UTC(y, m - 1, d + 1));
              return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
            })()
          : baseDate;

      const dayInfo = buildDayTimeSlots(displayDateStr, entryMs, exitMs, location);
      const status: NakshatraOccurrence['status'] =
        nowMs >= entryMs && nowMs <= exitMs
          ? 'running'
          : exitMs < nowMs
          ? 'past'
          : 'upcoming';

      // Keep occurrences that haven't finished before scan anchor (or are running now)
      if (exitMs >= anchorUtc.getTime() - 12 * 3600000) {
        occurrences.push({
          index: occurrences.length + 1,
          startDateStr: displayDateStr,
          startLocal,
          endLocal,
          durationLabel: fmtDuration(exitMs - entryMs),
          status,
          weekdayName: dayInfo.weekdayName,
          sunriseLocal: dayInfo.sunriseLocal,
          sunsetLocal: dayInfo.sunsetLocal,
          padas,
          daySlots: dayInfo.slots,
        });
      }
      prevMs = exitMs;
      prevLon = getMoon(prevMs);
      continue;
    }

    prevMs = curMs;
    prevLon = curLon;
  }

  let personalRelation: NakshatraStudyReport['personalRelation'] = null;
  if (options?.activeChart) {
    const natalMoon = options.activeChart.planets.find((p) => p.id === 'Moon')!;
    const taraIdx = ((safeIdx - natalMoon.nakshatraIndex + 27) % 27) % 9;
    personalRelation = {
      personName: formatProfileName(options.activeChart.input.name) || 'Active Chart',
      tara: NAVATARA_META[taraIdx],
      isJanmaStar: safeIdx === natalMoon.nakshatraIndex,
    };
  }

  return { meta, occurrences, personalRelation };
}

/* -------------------------------------------------------------------------- */
/* 2. PLANET (GRAHA) TRANSIT TIMELINE EXPLORER                                */
/* -------------------------------------------------------------------------- */

export interface PlanetTransitRow {
  index: number;
  status: 'current' | 'upcoming';
  signIndex: number;
  signName: string;
  signSanskrit: string;
  signLord: GrahaId;
  dignity: Dignity;
  startLocal: string;
  endLocal: string;
  durationLabel: string;
  entryMotion: 'Direct' | 'Retrograde';
  personalGochar: {
    houseFromMoon: number;
    houseFromLagna: number;
    polarity: 'benefic' | 'neutral' | 'challenging';
    label: string;
  } | null;
  note: string;
}

export interface PlanetStudyReport {
  meta: GrahaRichMeta;
  asOfLocal: string;
  current: {
    signIndex: number;
    signName: string;
    degreeFormatted: string;
    nakshatraName: string;
    nakshatraLord: GrahaId;
    pada: number;
    speedDegPerDay: number;
    isRetrograde: boolean;
    isCombust: boolean;
    dignity: Dignity;
    houseFromMoon: number | null;
    houseFromLagna: number | null;
    gocharLabel: string | null;
  };
  timeline: PlanetTransitRow[];
  nextMoveSummary: string;
}

function planetStepConfig(id: GrahaId): { stepHours: number; maxSpanDays: number; targetRows: number } {
  switch (id) {
    case 'Moon':    return { stepHours: 6, maxSpanDays: 22, targetRows: 6 };
    case 'Sun':     return { stepHours: 24, maxSpanDays: 220, targetRows: 6 };
    case 'Mercury': return { stepHours: 12, maxSpanDays: 260, targetRows: 6 };
    case 'Venus':   return { stepHours: 24, maxSpanDays: 300, targetRows: 6 };
    case 'Mars':    return { stepHours: 48, maxSpanDays: 520, targetRows: 5 };
    case 'Jupiter': return { stepHours: 96, maxSpanDays: 2200, targetRows: 5 };
    case 'Saturn':  return { stepHours: 168, maxSpanDays: 4800, targetRows: 4 };
    case 'Rahu':
    case 'Ketu':    return { stepHours: 120, maxSpanDays: 2800, targetRows: 4 };
  }
}

function saturnTag(hMoon: number): string | null {
  if (hMoon === 12) return 'Sade Sati (Rising)';
  if (hMoon === 1) return 'Sade Sati (Peak)';
  if (hMoon === 2) return 'Sade Sati (Setting)';
  if (hMoon === 8) return 'Ashtama Shani';
  if (hMoon === 4 || hMoon === 7) return `Kantaka Shani (H${hMoon})`;
  return null;
}

function describeGochar(id: GrahaId, signIdx: number, chart: KundaliChart | null | undefined) {
  if (!chart) return null;
  const moonSign = chart.planets.find((p) => p.id === 'Moon')!.signIndex;
  const lagnaSign = chart.lagna.signIndex;
  const hMoon = ((signIdx - moonSign + 12) % 12) + 1;
  const hLagna = ((signIdx - lagnaSign + 12) % 12) + 1;
  const isGood = GOCHAR_BENEFIC_HOUSES[id].includes(hMoon);
  const special = id === 'Saturn' ? saturnTag(hMoon) : null;
  const polarity: 'benefic' | 'neutral' | 'challenging' =
    isGood ? 'benefic' : special || hMoon === 8 || hMoon === 12 ? 'challenging' : 'neutral';
  const label = special ?? (isGood ? 'Benefic Gochar' : polarity === 'challenging' ? 'Challenging Gochar' : 'Neutral Gochar');
  return { houseFromMoon: hMoon, houseFromLagna: hLagna, polarity, label };
}

function transitRowNote(id: GrahaId, signIdx: number, dignity: Dignity, motion: 'Direct' | 'Retrograde'): string {
  const parts: string[] = [];
  if (dignity === 'Exalted') parts.push('Peak dignity (Uccha) — amplified expression.');
  else if (dignity === 'Debilitated') parts.push('Low dignity (Neecha) — patience & grounding advised.');
  else if (dignity === 'Own Sign' || dignity === 'Moolatrikona') parts.push(`Comfortable in own/Moolatrikona sign (${RASHIS[signIdx].name}).`);
  else parts.push(`Ruled by ${RASHIS[signIdx].lord}.`);
  if (motion === 'Retrograde' && id !== 'Rahu' && id !== 'Ketu') {
    parts.push('Retrograde re-entry / review phase.');
  }
  return parts.join(' ');
}

/**
 * Computes a planet's current sidereal state and exact Sign Transit Timeline table
 * (Start Date/Time → End Date/Time) respecting ayanamsha, True/Mean lunar nodes,
 * retrograde re-entries, dignity, combustion, and optional Natal Moon/Lagna Gochar.
 */
export function computePlanetStudy(
  planetId: GrahaId,
  location: ExplorerLocation,
  options?: { asOfDate?: Date; activeChart?: KundaliChart | null }
): PlanetStudyReport {
  const refUtc = options?.asOfDate ?? new Date();
  const refMs = refUtc.getTime();
  const getLon = (ms: number) =>
    planetSiderealLon(new Date(ms), planetId, location.ayanamsha, location.nodeType);

  const curLon = getLon(refMs);
  const dtDays = 0.25;
  const speed = signedAngleDiff(getLon(refMs + dtDays * 86400000), getLon(refMs - dtDays * 86400000)) / (2 * dtDays);
  const isRetrograde = planetId === 'Sun' || planetId === 'Moon' ? false : speed < 0;
  const curSign = Math.floor(curLon / 30);
  const degInSign = curLon - curSign * 30;
  const curDignity = computeDignity(planetId, curSign, degInSign);
  const curNakIdx = Math.min(26, Math.floor(curLon / NAK_SPAN));
  const curPada = Math.min(4, Math.floor((curLon - curNakIdx * NAK_SPAN) / PADA_SPAN) + 1);

  // Combustion check for Moon..Saturn
  let isCombust = false;
  const combOrb = GRAHA_META[planetId].combustOrb;
  if (combOrb) {
    const sunLon = planetSiderealLon(refUtc, 'Sun', location.ayanamsha, location.nodeType);
    const orb = isRetrograde && combOrb.retrograde !== undefined ? combOrb.retrograde : combOrb.direct;
    isCombust = Math.abs(signedAngleDiff(curLon, sunLon)) <= orb;
  }

  const { stepHours, maxSpanDays, targetRows } = planetStepConfig(planetId);
  const stepMs = stepHours * 3600000;

  // Helper to locate exact boundary between two times with differing sign indices
  const findBoundaryBetween = (t1: number, t2: number, s1: number) => {
    let lo = Math.min(t1, t2);
    let hi = Math.max(t1, t2);
    const sLo = Math.floor(getLon(lo) / 30);
    for (let i = 0; i < 18; i++) {
      const mid = Math.floor((lo + hi) / 2);
      const sMid = Math.floor(getLon(mid) / 30);
      if (sMid === sLo) lo = mid;
      else hi = mid;
    }
    void s1;
    return new Date(hi);
  };

  // 1. Search BACKWARD to find exact entry time into the current sign
  let curEntryMs = refMs;
  let bPrevMs = refMs;
  const maxBackSteps = Math.ceil((maxSpanDays * 86400000) / stepMs);
  for (let i = 1; i <= maxBackSteps; i++) {
    const t = refMs - i * stepMs;
    const s = Math.floor(getLon(t) / 30);
    if (s !== curSign) {
      curEntryMs = findBoundaryBetween(t, bPrevMs, s).getTime();
      break;
    }
    bPrevMs = t;
  }

  // 2. Search FORWARD to collect exact sign changes (current exit + next targetRows-1 ingresses)
  const rawSpans: {
    signIdx: number;
    startMs: number;
    endMs: number;
    entryMotion: 'Direct' | 'Retrograde';
  }[] = [];

  let activeSign = curSign;
  let activeStartMs = curEntryMs;
  let fPrevMs = refMs;
  const maxFwdSteps = Math.ceil((maxSpanDays * 86400000) / stepMs);

  const motionAt = (ms: number): 'Direct' | 'Retrograde' => {
    if (planetId === 'Sun' || planetId === 'Moon') return 'Direct';
    if (planetId === 'Rahu' || planetId === 'Ketu') return 'Retrograde';
    const spd = signedAngleDiff(getLon(ms + 6 * 3600000), getLon(ms - 6 * 3600000));
    return spd < 0 ? 'Retrograde' : 'Direct';
  };

  for (let i = 1; i <= maxFwdSteps && rawSpans.length < targetRows; i++) {
    const t = refMs + i * stepMs;
    const s = Math.floor(getLon(t) / 30);
    if (s !== activeSign) {
      const boundaryMs = findBoundaryBetween(fPrevMs, t, activeSign).getTime();
      rawSpans.push({
        signIdx: activeSign,
        startMs: activeStartMs,
        endMs: boundaryMs,
        entryMotion: motionAt(activeStartMs + 3600000),
      });
      activeSign = s;
      activeStartMs = boundaryMs;
    }
    fPrevMs = t;
  }

  const timeline: PlanetTransitRow[] = rawSpans.map((sp, idx) => {
    const dig = computeDignity(planetId, sp.signIdx, 15);
    const gochar = describeGochar(planetId, sp.signIdx, options?.activeChart);
    return {
      index: idx + 1,
      status: idx === 0 ? 'current' : 'upcoming',
      signIndex: sp.signIdx,
      signName: RASHIS[sp.signIdx].name,
      signSanskrit: RASHIS[sp.signIdx].sanskrit,
      signLord: RASHIS[sp.signIdx].lord,
      dignity: dig,
      startLocal: fmtLocalDT(new Date(sp.startMs), location.timezone),
      endLocal: fmtLocalDT(new Date(sp.endMs), location.timezone),
      durationLabel: fmtDuration(sp.endMs - sp.startMs),
      entryMotion: sp.entryMotion,
      personalGochar: gochar,
      note: transitRowNote(planetId, sp.signIdx, dig, sp.entryMotion),
    };
  });

  const curGochar = describeGochar(planetId, curSign, options?.activeChart);
  const nextRow = timeline[1];
  const nextMoveSummary = nextRow
    ? `Moves from ${RASHIS[curSign].name} to ${nextRow.signName} on ${nextRow.startLocal} (${location.timezone}).`
    : `Remains in ${RASHIS[curSign].name} beyond the current scan window.`;

  return {
    meta: GRAHA_CATALOG[planetId],
    asOfLocal: fmtLocalDT(refUtc, location.timezone),
    current: {
      signIndex: curSign,
      signName: RASHIS[curSign].name,
      degreeFormatted: formatDms(degInSign).short,
      nakshatraName: NAKSHATRAS[curNakIdx].name,
      nakshatraLord: NAKSHATRAS[curNakIdx].lord,
      pada: curPada,
      speedDegPerDay: Number(speed.toFixed(4)),
      isRetrograde,
      isCombust,
      dignity: curDignity,
      houseFromMoon: curGochar?.houseFromMoon ?? null,
      houseFromLagna: curGochar?.houseFromLagna ?? null,
      gocharLabel: curGochar?.label ?? null,
    },
    timeline,
    nextMoveSummary,
  };
}

/* -------------------------------------------------------------------------- */
/* 3. PERSONALIZED RESEARCH & PRACTICE RECOMMENDATIONS                        */
/* -------------------------------------------------------------------------- */

export interface PlanetPracticeSpec {
  mantra: string;
  weekday: string;
  daan: string;
  beneficPractice: string;
  cautionPractice: string;
}

export const PLANET_PRACTICES: Record<GrahaId, PlanetPracticeSpec> = {
  Sun: {
    mantra: 'Om Suryaya Namah',
    weekday: 'Sunday',
    daan: 'Wheat, jaggery, or copper to elders/needy',
    beneficPractice: 'Take decisive leadership steps, honor elders, and get morning sunlight.',
    cautionPractice: 'Offer water (Arghya) to the rising Sun, keep ego soft, and avoid authority clashes.',
  },
  Moon: {
    mantra: 'Om Som Somaya Namah',
    weekday: 'Monday',
    daan: 'Rice, milk, or clean drinking water',
    beneficPractice: 'Nurture emotional bonds, creative planning, and restful sleep rhythms.',
    cautionPractice: 'Practice calm breathwork, hydrate well, chant Om Namah Shivaya, and avoid late-night worry.',
  },
  Mars: {
    mantra: 'Om Ang Angarakaya Namah',
    weekday: 'Tuesday',
    daan: 'Red lentils (masoor dal) or jaggery',
    beneficPractice: 'Channel drive into disciplined training, execution, and solving tough tasks.',
    cautionPractice: 'Recite Hanuman Chalisa, slow down speech/driving, and pause reactive arguments.',
  },
  Mercury: {
    mantra: 'Om Budhaya Namah',
    weekday: 'Wednesday',
    daan: 'Green moong dal, leafy greens, or notebooks to students',
    beneficPractice: 'Prioritize analysis, contracts, writing, learning, and clear negotiations.',
    cautionPractice: 'Double-check fine print, rest screen fatigue, and verify facts before signing.',
  },
  Jupiter: {
    mantra: 'Om Gram Greem Graum Sah Gurave Namah',
    weekday: 'Thursday',
    daan: 'Yellow gram/bananas or supporting education',
    beneficPractice: 'Ideal for mentoring, ethics-led wealth planning, wisdom study & gratitude.',
    cautionPractice: 'Read uplifting texts, honor teachers, and avoid over-promising or blind optimism.',
  },
  Venus: {
    mantra: 'Om Shukraya Namah',
    weekday: 'Friday',
    daan: 'White sweets, rice, or fragrant flowers',
    beneficPractice: 'Foster harmony, arts, thoughtful romance, design, and balanced value.',
    cautionPractice: 'Avoid impulsive luxury spending; cultivate contentment and respectful dialogue.',
  },
  Saturn: {
    mantra: 'Om Sham Shanaischaraya Namah',
    weekday: 'Saturday',
    daan: 'Black sesame, mustard oil, or warm meals to laborers/elders',
    beneficPractice: 'Build durable long-term systems, stay disciplined, and honor every promise.',
    cautionPractice: 'Practice patient pacing, seva to elders/workers, protect joints & rest, and skip shortcuts.',
  },
  Rahu: {
    mantra: 'Om Ram Rahave Namah',
    weekday: 'Saturday',
    daan: 'Feed birds/stray animals or donate warm blankets',
    beneficPractice: 'Use sharp focus for research, technology, and global thinking with clear limits.',
    cautionPractice: 'Set strict risk caps, simplify distractions/screens, and stay grounded in routine.',
  },
  Ketu: {
    mantra: 'Om Kem Ketave Namah',
    weekday: 'Tuesday',
    daan: 'Sesame sweets or quiet charity without publicity',
    beneficPractice: 'Deepen meditation, spiritual study, audit clutter, and release what no longer serves.',
    cautionPractice: 'Embrace stillness over forced worldly expansion; avoid hasty separations or confusion.',
  },
};

export interface PersonalStarPractice {
  personName: string;
  starLordRelation: FriendshipRelation;
  starLordRelationLabel: string;
  starLordDashaTag: 'MD' | 'AD' | 'PD' | null;
  mantra: string;
  daan: string;
  bestOverlapWindows: string[];
  avoidOverlapWindows: string[];
  practiceHeadline: string;
  recommendedSteps: string[];
}

export function computePersonalStarPractice(
  chart: KundaliChart,
  starReport: NakshatraStudyReport,
  occurrence: NakshatraOccurrence | null
): PersonalStarPractice {
  const natalMoon = chart.planets.find((p) => p.id === 'Moon')!;
  const janmaLord = natalMoon.nakshatraLord;
  const starLord = starReport.meta.lord;
  const rel = getNaturalRelation(janmaLord, starLord);
  const relLabel =
    starLord === janmaLord
      ? 'Same as Janma Lord (Self)'
      : rel === 'friend'
      ? 'Friendly (Mitra)'
      : rel === 'enemy'
      ? 'Unfriendly (Shatru)'
      : 'Neutral (Sama)';

  const refDate = occurrence
    ? new Date(`${occurrence.startDateStr}T12:00:00Z`)
    : new Date();
  const dasha = computeVimshottariDasha(chart, { asOfDate: refDate });
  const { md, ad, pd } = resolveDashaAtDate(dasha, refDate);
  const dashaTag: 'MD' | 'AD' | 'PD' | null =
    md?.lord === starLord ? 'MD' : ad?.lord === starLord ? 'AD' : pd?.lord === starLord ? 'PD' : null;

  const spec = PLANET_PRACTICES[starLord];
  const tara = starReport.personalRelation?.tara ?? NAVATARA_META[0];

  const bestOverlapWindows = (occurrence?.daySlots ?? [])
    .filter((s) => s.overlapsStar && s.tone === 'favorable')
    .slice(0, 3)
    .map((s) => `${s.label} (${s.startLocal}–${s.endLocal})`);
  const avoidOverlapWindows = (occurrence?.daySlots ?? [])
    .filter((s) => s.overlapsStar && s.tone === 'unfavorable')
    .slice(0, 3)
    .map((s) => `${s.label} (${s.startLocal}–${s.endLocal})`);

  const isCaution = tara.quality === 'caution';
  const practiceHeadline = starReport.personalRelation?.isJanmaStar
    ? `Monthly Janma Star Return — prioritize self-care, calm reflection & mantra sankalp.`
    : isCaution
    ? `${tara.name} Tara (${tara.meaning}) — favor protective mantra, rest & avoiding fresh risk.`
    : tara.quality === 'mixed'
    ? `${tara.name} Tara — steady inner alignment and mindful planning.`
    : `${tara.name} Tara — auspicious personal window aligned for purposeful action.`;

  const recommendedSteps: string[] = [];
  if (bestOverlapWindows.length > 0) {
    recommendedSteps.push(`Use favorable star-active window(s): ${bestOverlapWindows.join(' · ')}.`);
  }
  if (avoidOverlapWindows.length > 0) {
    recommendedSteps.push(`Pause major launches during: ${avoidOverlapWindows.join(' · ')}.`);
  }
  recommendedSteps.push(
    isCaution
      ? `Chant "${spec.mantra}" calmly (11 or 108 times) to soften ${starReport.meta.name} (${starLord}) intensity.`
      : `Practice gratitude & sankalp honoring ${starReport.meta.deity}; optional chant: "${spec.mantra}".`
  );
  if (isCaution || starReport.personalRelation?.isJanmaStar) {
    recommendedSteps.push(`Traditional daan option: ${spec.daan}.`);
  } else {
    recommendedSteps.push(`Best activities: ${starReport.meta.bestFor}.`);
  }
  if (dashaTag) {
    recommendedSteps.push(
      `Dasha resonance: ${starLord} is currently your active ${dashaTag} lord — this star period resonates more strongly for you.`
    );
  }

  return {
    personName: formatProfileName(chart.input.name) || 'Active Chart',
    starLordRelation: rel,
    starLordRelationLabel: relLabel,
    starLordDashaTag: dashaTag,
    mantra: spec.mantra,
    daan: spec.daan,
    bestOverlapWindows,
    avoidOverlapWindows,
    practiceHeadline,
    recommendedSteps,
  };
}

export interface PersonalPlanetProfile {
  personName: string;
  natalSignName: string;
  natalHouse: number;
  natalDignity: Dignity;
  natalNakshatra: string;
  housesRuled: number[];
  relationToJanmaLord: FriendshipRelation;
  relationLabel: string;
  dashaTag: 'MD' | 'AD' | 'PD' | null;
  mantra: string;
  weekday: string;
  daan: string;
  suggestedPractice: string;
}

export function computePersonalPlanetProfile(
  chart: KundaliChart,
  planetReport: PlanetStudyReport
): PersonalPlanetProfile {
  const pid = planetReport.meta.id;
  const natalPlanet = chart.planets.find((p) => p.id === pid)!;
  const natalMoon = chart.planets.find((p) => p.id === 'Moon')!;
  const janmaLord = natalMoon.nakshatraLord;
  const rel = getNaturalRelation(janmaLord, pid);
  const relationLabel =
    pid === janmaLord
      ? 'Janma Lord (Self)'
      : rel === 'friend'
      ? 'Friendly (Mitra)'
      : rel === 'enemy'
      ? 'Unfriendly (Shatru)'
      : 'Neutral (Sama)';

  const housesRuled: number[] = [];
  for (let h = 1; h <= 12; h++) {
    const signIdx = (chart.lagna.signIndex + h - 1) % 12;
    if (RASHIS[signIdx].lord === pid) housesRuled.push(h);
  }

  const dasha = computeVimshottariDasha(chart, { asOfDate: new Date() });
  const dashaTag: 'MD' | 'AD' | 'PD' | null =
    dasha.currentMahadasha?.lord === pid
      ? 'MD'
      : dasha.currentAntardasha?.lord === pid
      ? 'AD'
      : dasha.currentPratyantardasha?.lord === pid
      ? 'PD'
      : null;

  const spec = PLANET_PRACTICES[pid];
  const curRow = planetReport.timeline[0];
  const isBeneficNow = curRow?.personalGochar?.polarity === 'benefic';

  return {
    personName: formatProfileName(chart.input.name) || 'Active Chart',
    natalSignName: natalPlanet.signName,
    natalHouse: natalPlanet.house,
    natalDignity: natalPlanet.dignity,
    natalNakshatra: `${natalPlanet.nakshatraName} P${natalPlanet.pada}`,
    housesRuled,
    relationToJanmaLord: rel,
    relationLabel,
    dashaTag,
    mantra: spec.mantra,
    weekday: spec.weekday,
    daan: spec.daan,
    suggestedPractice: isBeneficNow ? spec.beneficPractice : spec.cautionPractice,
  };
}
