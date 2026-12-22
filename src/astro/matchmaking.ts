import { GRAHA_META, GRAHA_ORDER, NAKSHATRAS, RASHIS } from './constants';
import { calculateKundali } from './kundali';
import type { BirthInput, GrahaId, KundaliChart } from './types';

export type KootaId =
  | 'varna'
  | 'vashya'
  | 'tara'
  | 'yoni'
  | 'maitri'
  | 'gana'
  | 'bhakoot'
  | 'nadi';

export type KootaStatus = 'matched' | 'partial' | 'unmatched' | 'dosha';

export type FriendshipRelation = 'friend' | 'neutral' | 'enemy';

export type PairHarmony =
  | 'same'
  | 'friendly'
  | 'mixed-friendly'
  | 'neutral'
  | 'mixed-unfriendly'
  | 'unfriendly';

export interface KootaResult {
  id: KootaId;
  name: string;
  aspect: string;
  partner1Value: string;
  partner2Value: string;
  points: number;
  maxPoints: number;
  status: KootaStatus;
  explanation: string;
  note?: string;
}

export interface DoshaCheck {
  id: 'nadi' | 'bhakoot' | 'manglik';
  name: string;
  present: boolean;
  cancelled: boolean;
  summary: string;
  detail: string;
}

export interface PlanetaryFriendshipRow {
  key: string;
  label: string;
  sublabel: string;
  symbol: string;
  color: string;
  partner1Sign: string;
  partner1House: number;
  partner1Lord: GrahaId;
  partner2Sign: string;
  partner2House: number;
  partner2Lord: GrahaId;
  relativeAxis: string; // e.g. "3 / 11" or "1 / 1"
  p1ToP2: FriendshipRelation;
  p2ToP1: FriendshipRelation;
  harmony: PairHarmony;
  harmonyLabel: string;
  reason: string;
}

export interface MatchVerdict {
  label: string;
  tone: 'excellent' | 'good' | 'average' | 'caution';
  description: string;
}

export interface ManglikInfo {
  isManglikLagna: boolean;
  isManglikMoon: boolean;
  marsHouseLagna: number;
  marsHouseMoon: number;
}

export interface MatchReport {
  partner1: KundaliChart;
  partner2: KundaliChart;
  kootas: KootaResult[];
  totalPoints: number;
  maxPoints: number;
  percentage: number;
  verdict: MatchVerdict;
  doshas: DoshaCheck[];
  manglik: {
    partner1: ManglikInfo;
    partner2: ManglikInfo;
  };
  keyLordComparisons: PlanetaryFriendshipRow[];
  planetComparisons: PlanetaryFriendshipRow[];
  friendlySummary: PlanetaryFriendshipRow[];
  unfriendlySummary: PlanetaryFriendshipRow[];
  neutralSummary: PlanetaryFriendshipRow[];
}

/* -------------------------------------------------------------------------- */
/* Classical Ashtakoota Lookup Tables                                         */
/* -------------------------------------------------------------------------- */

type VarnaName = 'Brahmin' | 'Kshatriya' | 'Vaishya' | 'Shudra';
const VARNA_ORDER: Record<VarnaName, number> = {
  Shudra: 1,
  Vaishya: 2,
  Kshatriya: 3,
  Brahmin: 4,
};
// Indexed by Rashi signIndex (0=Aries .. 11=Pisces)
const RASHI_VARNA: readonly VarnaName[] = [
  'Kshatriya', // Aries
  'Vaishya',   // Taurus
  'Shudra',    // Gemini
  'Brahmin',   // Cancer
  'Kshatriya', // Leo
  'Vaishya',   // Virgo
  'Shudra',    // Libra
  'Brahmin',   // Scorpio
  'Kshatriya', // Sagittarius
  'Vaishya',   // Capricorn
  'Shudra',    // Aquarius
  'Brahmin',   // Pisces
];

type VashyaName = 'Chatushpada' | 'Manava' | 'Jalachara' | 'Vanachara' | 'Keeta';

function getVashya(signIndex: number, degreeInSign: number): VashyaName {
  switch (signIndex) {
    case 0: // Aries
    case 1: // Taurus
      return 'Chatushpada';
    case 2: // Gemini
    case 5: // Virgo
    case 6: // Libra
    case 10: // Aquarius
      return 'Manava';
    case 3: // Cancer
    case 11: // Pisces
      return 'Jalachara';
    case 4: // Leo
      return 'Vanachara';
    case 7: // Scorpio
      return 'Keeta';
    case 8: // Sagittarius: 0-15 Manava, 15-30 Chatushpada
      return degreeInSign < 15 ? 'Manava' : 'Chatushpada';
    case 9: // Capricorn: 0-15 Chatushpada, 15-30 Jalachara
      return degreeInSign < 15 ? 'Chatushpada' : 'Jalachara';
    default:
      return 'Manava';
  }
}

// Rows = Purush, Cols = Prakriti
const VASHYA_MATRIX: Record<VashyaName, Record<VashyaName, number>> = {
  Chatushpada: { Chatushpada: 2, Manava: 1, Jalachara: 1, Vanachara: 0.5, Keeta: 1 },
  Manava:      { Chatushpada: 1, Manava: 2, Jalachara: 1.5, Vanachara: 0, Keeta: 1 },
  Jalachara:   { Chatushpada: 1, Manava: 1.5, Jalachara: 2, Vanachara: 1, Keeta: 1 },
  Vanachara:   { Chatushpada: 0.5, Manava: 0, Jalachara: 1, Vanachara: 2, Keeta: 0 },
  Keeta:       { Chatushpada: 1, Manava: 1, Jalachara: 1, Vanachara: 0, Keeta: 2 },
};

const TARA_NAMES: readonly string[] = [
  'Janma',
  'Sampat',
  'Vipat',
  'Kshema',
  'Pratyari',
  'Sadhaka',
  'Naidhana',
  'Mitra',
  'Parama Mitra',
];
// 1-indexed auspicious Taras: Janma(1), Sampat(2), Kshema(4), Sadhaka(6), Mitra(8), Parama Mitra(9)
const INAUSPICIOUS_TARA_INDICES = new Set([2, 4, 6]); // 0-indexed: Vipat, Pratyari, Naidhana

type YoniAnimal =
  | 'Horse'
  | 'Elephant'
  | 'Sheep'
  | 'Serpent'
  | 'Dog'
  | 'Cat'
  | 'Rat'
  | 'Cow'
  | 'Buffalo'
  | 'Tiger'
  | 'Deer'
  | 'Monkey'
  | 'Mongoose'
  | 'Lion';

// Indexed by Nakshatra index (0=Ashwini .. 26=Revati)
const NAKSHATRA_YONI: readonly YoniAnimal[] = [
  'Horse',    // 0 Ashwini
  'Elephant', // 1 Bharani
  'Sheep',    // 2 Krittika
  'Serpent',  // 3 Rohini
  'Serpent',  // 4 Mrigashira
  'Dog',      // 5 Ardra
  'Cat',      // 6 Punarvasu
  'Sheep',    // 7 Pushya
  'Cat',      // 8 Ashlesha
  'Rat',      // 9 Magha
  'Rat',      // 10 Purva Phalguni
  'Cow',      // 11 Uttara Phalguni
  'Buffalo',  // 12 Hasta
  'Tiger',    // 13 Chitra
  'Buffalo',  // 14 Swati
  'Tiger',    // 15 Vishakha
  'Deer',     // 16 Anuradha
  'Deer',     // 17 Jyeshtha
  'Dog',      // 18 Mula
  'Monkey',   // 19 Purva Ashadha
  'Mongoose', // 20 Uttara Ashadha
  'Monkey',   // 21 Shravana
  'Lion',     // 22 Dhanishta
  'Horse',    // 23 Shatabhisha
  'Lion',     // 24 Purva Bhadrapada
  'Cow',      // 25 Uttara Bhadrapada
  'Elephant', // 26 Revati
];

const YONI_ORDER: readonly YoniAnimal[] = [
  'Horse',
  'Elephant',
  'Sheep',
  'Serpent',
  'Dog',
  'Cat',
  'Rat',
  'Cow',
  'Buffalo',
  'Tiger',
  'Deer',
  'Monkey',
  'Mongoose',
  'Lion',
];

// Symmetric 14×14 classical Yoni compatibility matrix (0=Enemy .. 4=Same)
const YONI_MATRIX: readonly (readonly number[])[] = [
  // Ho El Sh Se Do Ca Ra Co Bu Ti De Mo Mg Li
  [4, 2, 2, 3, 2, 2, 2, 1, 0, 1, 1, 3, 2, 1], // Horse
  [2, 4, 3, 3, 2, 2, 2, 2, 3, 1, 2, 3, 2, 0], // Elephant
  [2, 3, 4, 2, 1, 2, 1, 3, 3, 1, 2, 0, 3, 1], // Sheep
  [3, 3, 2, 4, 2, 1, 1, 1, 1, 2, 2, 2, 0, 2], // Serpent
  [2, 2, 1, 2, 4, 2, 1, 2, 2, 1, 0, 2, 1, 1], // Dog
  [2, 2, 2, 1, 2, 4, 0, 2, 2, 1, 3, 3, 2, 1], // Cat
  [2, 2, 1, 1, 1, 0, 4, 2, 2, 2, 2, 2, 1, 2], // Rat
  [1, 2, 3, 1, 2, 2, 2, 4, 3, 0, 3, 2, 2, 1], // Cow
  [0, 3, 3, 1, 2, 2, 2, 3, 4, 1, 2, 2, 2, 1], // Buffalo
  [1, 1, 1, 2, 1, 1, 2, 0, 1, 4, 1, 1, 2, 1], // Tiger
  [1, 2, 2, 2, 0, 3, 2, 3, 2, 1, 4, 2, 2, 1], // Deer
  [3, 3, 0, 2, 2, 3, 2, 2, 2, 1, 2, 4, 3, 2], // Monkey
  [2, 2, 3, 0, 1, 2, 1, 2, 2, 2, 2, 3, 4, 2], // Mongoose
  [1, 0, 1, 2, 1, 1, 2, 1, 1, 1, 1, 2, 2, 4], // Lion
];

function getYoniScore(a: YoniAnimal, b: YoniAnimal): number {
  return YONI_MATRIX[YONI_ORDER.indexOf(a)][YONI_ORDER.indexOf(b)];
}

type GanaName = 'Deva' | 'Manushya' | 'Rakshasa';
// Indexed by Nakshatra index (0..26)
const NAKSHATRA_GANA: readonly GanaName[] = [
  'Deva',     // 0 Ashwini
  'Manushya', // 1 Bharani
  'Rakshasa', // 2 Krittika
  'Manushya', // 3 Rohini
  'Deva',     // 4 Mrigashira
  'Manushya', // 5 Ardra
  'Deva',     // 6 Punarvasu
  'Deva',     // 7 Pushya
  'Rakshasa', // 8 Ashlesha
  'Rakshasa', // 9 Magha
  'Manushya', // 10 Purva Phalguni
  'Manushya', // 11 Uttara Phalguni
  'Deva',     // 12 Hasta
  'Rakshasa', // 13 Chitra
  'Deva',     // 14 Swati
  'Rakshasa', // 15 Vishakha
  'Deva',     // 16 Anuradha
  'Rakshasa', // 17 Jyeshtha
  'Rakshasa', // 18 Mula
  'Manushya', // 19 Purva Ashadha
  'Manushya', // 20 Uttara Ashadha
  'Deva',     // 21 Shravana
  'Rakshasa', // 22 Dhanishta
  'Rakshasa', // 23 Shatabhisha
  'Manushya', // 24 Purva Bhadrapada
  'Manushya', // 25 Uttara Bhadrapada
  'Deva',     // 26 Revati
];

// Rows = Purush, Cols = Prakriti
const GANA_MATRIX: Record<GanaName, Record<GanaName, number>> = {
  Deva:     { Deva: 6, Manushya: 6, Rakshasa: 0 },
  Manushya: { Deva: 5, Manushya: 6, Rakshasa: 0 },
  Rakshasa: { Deva: 1, Manushya: 0, Rakshasa: 6 },
};

type NadiName = 'Adi' | 'Madhya' | 'Antya';
// Serpentine Adi-Madhya-Antya-Antya-Madhya-Adi cycle across 27 Nakshatras
const NAKSHATRA_NADI: readonly NadiName[] = [
  'Adi',    // 0 Ashwini
  'Madhya', // 1 Bharani
  'Antya',  // 2 Krittika
  'Antya',  // 3 Rohini
  'Madhya', // 4 Mrigashira
  'Adi',    // 5 Ardra
  'Adi',    // 6 Punarvasu
  'Madhya', // 7 Pushya
  'Antya',  // 8 Ashlesha
  'Antya',  // 9 Magha
  'Madhya', // 10 Purva Phalguni
  'Adi',    // 11 Uttara Phalguni
  'Adi',    // 12 Hasta
  'Madhya', // 13 Chitra
  'Antya',  // 14 Swati
  'Antya',  // 15 Vishakha
  'Madhya', // 16 Anuradha
  'Adi',    // 17 Jyeshtha
  'Adi',    // 18 Mula
  'Madhya', // 19 Purva Ashadha
  'Antya',  // 20 Uttara Ashadha
  'Antya',  // 21 Shravana
  'Madhya', // 22 Dhanishta
  'Adi',    // 23 Shatabhisha
  'Adi',    // 24 Purva Bhadrapada
  'Madhya', // 25 Uttara Bhadrapada
  'Antya',  // 26 Revati
];

/**
 * Classical Naisargika Maitri (Natural Planetary Friendship) per Brihat Parashara Hora Shastra.
 * Rahu/Ketu follow the widely used traditional Parashari commentary mapping.
 */
export const NATURAL_FRIENDSHIP: Record<
  GrahaId,
  { friends: GrahaId[]; neutrals: GrahaId[]; enemies: GrahaId[] }
> = {
  Sun:     { friends: ['Moon', 'Mars', 'Jupiter'], neutrals: ['Mercury'], enemies: ['Venus', 'Saturn', 'Rahu', 'Ketu'] },
  Moon:    { friends: ['Sun', 'Mercury'], neutrals: ['Mars', 'Jupiter', 'Venus', 'Saturn'], enemies: ['Rahu', 'Ketu'] },
  Mars:    { friends: ['Sun', 'Moon', 'Jupiter'], neutrals: ['Venus', 'Saturn'], enemies: ['Mercury', 'Rahu', 'Ketu'] },
  Mercury: { friends: ['Sun', 'Venus', 'Rahu'], neutrals: ['Mars', 'Jupiter', 'Saturn', 'Ketu'], enemies: ['Moon'] },
  Jupiter: { friends: ['Sun', 'Moon', 'Mars'], neutrals: ['Saturn', 'Rahu', 'Ketu'], enemies: ['Mercury', 'Venus'] },
  Venus:   { friends: ['Mercury', 'Saturn', 'Rahu', 'Ketu'], neutrals: ['Mars', 'Jupiter'], enemies: ['Sun', 'Moon'] },
  Saturn:  { friends: ['Mercury', 'Venus', 'Rahu', 'Ketu'], neutrals: ['Jupiter'], enemies: ['Sun', 'Moon', 'Mars'] },
  Rahu:    { friends: ['Mercury', 'Venus', 'Saturn'], neutrals: ['Jupiter'], enemies: ['Sun', 'Moon', 'Mars', 'Ketu'] },
  Ketu:    { friends: ['Mars', 'Venus', 'Saturn'], neutrals: ['Mercury', 'Jupiter'], enemies: ['Sun', 'Moon', 'Rahu'] },
};

export function getNaturalRelation(from: GrahaId, to: GrahaId): FriendshipRelation {
  if (from === to) return 'friend';
  const entry = NATURAL_FRIENDSHIP[from];
  if (entry.friends.includes(to)) return 'friend';
  if (entry.enemies.includes(to)) return 'enemy';
  return 'neutral';
}

function getGrahaMaitriScore(lord1: GrahaId, lord2: GrahaId): {
  score: number;
  r1: FriendshipRelation;
  r2: FriendshipRelation;
  summary: string;
} {
  if (lord1 === lord2) {
    return {
      score: 5,
      r1: 'friend',
      r2: 'friend',
      summary: `Both Moon signs are ruled by ${lord1} (same lord — full mental harmony).`,
    };
  }
  const r1 = getNaturalRelation(lord1, lord2);
  const r2 = getNaturalRelation(lord2, lord1);

  if (r1 === 'friend' && r2 === 'friend') {
    return {
      score: 5,
      r1,
      r2,
      summary: `${lord1} and ${lord2} are mutual natural friends (Mitra).`,
    };
  }
  if (
    (r1 === 'friend' && r2 === 'neutral') ||
    (r1 === 'neutral' && r2 === 'friend')
  ) {
    return {
      score: 4,
      r1,
      r2,
      summary: `One lord treats the other as a friend and the other is neutral (${lord1} → ${r1}, ${lord2} → ${r2}).`,
    };
  }
  if (r1 === 'neutral' && r2 === 'neutral') {
    return {
      score: 3,
      r1,
      r2,
      summary: `${lord1} and ${lord2} are mutually neutral (Sama).`,
    };
  }
  if (
    (r1 === 'friend' && r2 === 'enemy') ||
    (r1 === 'enemy' && r2 === 'friend')
  ) {
    return {
      score: 1,
      r1,
      r2,
      summary: `Mixed relation: one lord is friendly while the other is unfriendly (${lord1} → ${r1}, ${lord2} → ${r2}).`,
    };
  }
  if (
    (r1 === 'neutral' && r2 === 'enemy') ||
    (r1 === 'enemy' && r2 === 'neutral')
  ) {
    return {
      score: 0.5,
      r1,
      r2,
      summary: `Strained relation: one lord is neutral while the other is unfriendly (${lord1} → ${r1}, ${lord2} → ${r2}).`,
    };
  }
  return {
    score: 0,
    r1,
    r2,
    summary: `${lord1} and ${lord2} are mutual natural enemies (Shatru).`,
  };
}

function classifyPairHarmony(
  lord1: GrahaId,
  lord2: GrahaId,
  r1: FriendshipRelation,
  r2: FriendshipRelation
): { harmony: PairHarmony; label: string } {
  if (lord1 === lord2) return { harmony: 'same', label: 'Same Lord' };
  if (r1 === 'friend' && r2 === 'friend') return { harmony: 'friendly', label: 'Friendly' };
  if (
    (r1 === 'friend' && r2 === 'neutral') ||
    (r1 === 'neutral' && r2 === 'friend')
  ) {
    return { harmony: 'mixed-friendly', label: 'Friendly / Neutral' };
  }
  if (r1 === 'neutral' && r2 === 'neutral') return { harmony: 'neutral', label: 'Neutral' };
  if (
    (r1 === 'friend' && r2 === 'enemy') ||
    (r1 === 'enemy' && r2 === 'friend')
  ) {
    return { harmony: 'mixed-unfriendly', label: 'Mixed (Tension)' };
  }
  if (
    (r1 === 'neutral' && r2 === 'enemy') ||
    (r1 === 'enemy' && r2 === 'neutral')
  ) {
    return { harmony: 'unfriendly', label: 'Unfriendly' };
  }
  return { harmony: 'unfriendly', label: 'Mutual Enemy' };
}

function formatAxis(sign1: number, sign2: number): string {
  const fwd = ((sign2 - sign1 + 12) % 12) + 1;
  const rev = ((sign1 - sign2 + 12) % 12) + 1;
  const a = Math.min(fwd, rev);
  const b = Math.max(fwd, rev);
  return `${a} / ${b}`;
}

function buildComparisonRow(params: {
  key: string;
  label: string;
  sublabel: string;
  symbol: string;
  color: string;
  sign1: number;
  house1: number;
  sign2: number;
  house2: number;
}): PlanetaryFriendshipRow {
  const rashi1 = RASHIS[params.sign1];
  const rashi2 = RASHIS[params.sign2];
  const p1ToP2 = getNaturalRelation(rashi1.lord, rashi2.lord);
  const p2ToP1 = getNaturalRelation(rashi2.lord, rashi1.lord);
  const { harmony, label: harmonyLabel } = classifyPairHarmony(
    rashi1.lord,
    rashi2.lord,
    p1ToP2,
    p2ToP1
  );
  const relativeAxis = formatAxis(params.sign1, params.sign2);

  let reason: string;
  if (params.sign1 === params.sign2) {
    reason = `Both placed in ${rashi1.name} (same sign, ruled by ${rashi1.lord}).`;
  } else if (rashi1.lord === rashi2.lord) {
    reason = `Signs share the same lord (${rashi1.lord}) on a ${relativeAxis} axis.`;
  } else if (harmony === 'friendly') {
    reason = `${rashi1.lord} & ${rashi2.lord} are mutual friends (${relativeAxis} axis).`;
  } else if (harmony === 'mixed-friendly') {
    reason = `Supportive (${rashi1.lord} → ${p1ToP2}, ${rashi2.lord} → ${p2ToP1}).`;
  } else if (harmony === 'neutral') {
    reason = `${rashi1.lord} & ${rashi2.lord} are neutral toward each other.`;
  } else if (harmony === 'mixed-unfriendly') {
    reason = `One-sided friction (${rashi1.lord} → ${p1ToP2}, ${rashi2.lord} → ${p2ToP1}).`;
  } else {
    reason = `Friction between ${rashi1.lord} & ${rashi2.lord} (${relativeAxis} axis).`;
  }

  return {
    key: params.key,
    label: params.label,
    sublabel: params.sublabel,
    symbol: params.symbol,
    color: params.color,
    partner1Sign: rashi1.name,
    partner1House: params.house1,
    partner1Lord: rashi1.lord,
    partner2Sign: rashi2.name,
    partner2House: params.house2,
    partner2Lord: rashi2.lord,
    relativeAxis,
    p1ToP2,
    p2ToP1,
    harmony,
    harmonyLabel,
    reason,
  };
}

function getStatus(points: number, maxPoints: number, isSevereDosha = false): KootaStatus {
  if (isSevereDosha && points === 0) return 'dosha';
  if (points === maxPoints) return 'matched';
  if (points > 0) return 'partial';
  return 'unmatched';
}

function getVerdict(total: number, hasUncancelledNadi: boolean): MatchVerdict {
  if (total >= 28) {
    return hasUncancelledNadi
      ? {
          label: 'Strong Score (Review Nadi Dosha)',
          tone: 'good',
          description:
            'Overall Guna score is very high (28+/36), though Nadi Dosha is present and worth reviewing with a qualified astrologer.',
        }
      : {
          label: 'Excellent Match',
          tone: 'excellent',
          description: 'Strong overall harmony across mental, emotional, and physical Ashtakoota factors.',
        };
  }
  if (total >= 24) {
    return {
      label: 'Very Good Match',
      tone: 'excellent',
      description: 'Well-balanced compatibility with supportive alignment across most Kootas.',
    };
  }
  if (total >= 18) {
    return {
      label: 'Good / Average Match',
      tone: 'good',
      description: 'Meets the traditional 18-point threshold; review individual Kootas and doshas for areas needing understanding.',
    };
  }
  if (total >= 13) {
    return {
      label: 'Below Average',
      tone: 'average',
      description: 'Several Kootas show friction. Detailed chart comparison (D9 Navamsa, 7th house, Dashas) is recommended.',
    };
  }
  return {
    label: 'Challenging Match',
    tone: 'caution',
    description: 'Low Ashtakoota score (below 13/36). Significant differences appear across core compatibility dimensions.',
  };
}

const MANGLIK_HOUSES = new Set([1, 2, 4, 7, 8, 12]);

function checkManglik(chart: KundaliChart): ManglikInfo {
  const mars = chart.planets.find((p) => p.id === 'Mars')!;
  const moon = chart.planets.find((p) => p.id === 'Moon')!;
  const marsHouseMoon = ((mars.signIndex - moon.signIndex + 12) % 12) + 1;
  return {
    isManglikLagna: MANGLIK_HOUSES.has(mars.house),
    isManglikMoon: MANGLIK_HOUSES.has(marsHouseMoon),
    marsHouseLagna: mars.house,
    marsHouseMoon,
  };
}

/**
 * Performs complete Ashtakoota (36-point) Vedic matchmaking and cross-chart
 * planetary friendship analysis between two already-calculated Kundali charts.
 */
export function matchKundalis(partner1: KundaliChart, partner2: KundaliChart): MatchReport {
  const m1 = partner1.planets.find((p) => p.id === 'Moon')!;
  const m2 = partner2.planets.find((p) => p.id === 'Moon')!;

  const r1 = m1.signIndex;
  const r2 = m2.signIndex;
  const n1 = m1.nakshatraIndex;
  const n2 = m2.nakshatraIndex;

  // 1. Varna (1 pt)
  const v1 = RASHI_VARNA[r1];
  const v2 = RASHI_VARNA[r2];
  const varnaPts = VARNA_ORDER[v1] >= VARNA_ORDER[v2] ? 1 : 0;
  const varnaResult: KootaResult = {
    id: 'varna',
    name: 'Varna',
    aspect: 'Values & spiritual temperament',
    partner1Value: v1,
    partner2Value: v2,
    points: varnaPts,
    maxPoints: 1,
    status: getStatus(varnaPts, 1),
    explanation:
      varnaPts === 1
        ? `Compatible Varna ordering (${v1} ≥ ${v2}).`
        : `Prakriti's Varna (${v2}) ranks higher than Purush's (${v1}) in traditional ordering.`,
    note: 'Varna is direction-sensitive (Purush vs Prakriti).',
  };

  // 2. Vashya (2 pts)
  const va1 = getVashya(r1, m1.degreeInSign);
  const va2 = getVashya(r2, m2.degreeInSign);
  const vashyaPts = VASHYA_MATRIX[va1][va2];
  const vashyaResult: KootaResult = {
    id: 'vashya',
    name: 'Vashya',
    aspect: 'Mutual attraction & influence',
    partner1Value: va1,
    partner2Value: va2,
    points: vashyaPts,
    maxPoints: 2,
    status: getStatus(vashyaPts, 2),
    explanation:
      va1 === va2
        ? `Both share the ${va1} group — balanced mutual pull.`
        : vashyaPts >= 1
        ? `${va1} and ${va2} hold moderate mutual influence (${vashyaPts}/2).`
        : `${va1} and ${va2} have contrasting natural dominance patterns.`,
  };

  // 3. Tara / Dina (3 pts)
  const taraIdx1 = ((n1 - n2 + 27) % 27) % 9;
  const taraIdx2 = ((n2 - n1 + 27) % 27) % 9;
  const tara1Good = !INAUSPICIOUS_TARA_INDICES.has(taraIdx1);
  const tara2Good = !INAUSPICIOUS_TARA_INDICES.has(taraIdx2);
  const taraPts = (tara1Good ? 1.5 : 0) + (tara2Good ? 1.5 : 0);
  const taraResult: KootaResult = {
    id: 'tara',
    name: 'Tara (Dina)',
    aspect: 'Luck, health & daily well-being',
    partner1Value: `${TARA_NAMES[taraIdx1]} (${m1.nakshatraName})`,
    partner2Value: `${TARA_NAMES[taraIdx2]} (${m2.nakshatraName})`,
    points: taraPts,
    maxPoints: 3,
    status: getStatus(taraPts, 3),
    explanation:
      taraPts === 3
        ? `Both directions fall on auspicious Taras (${TARA_NAMES[taraIdx1]} & ${TARA_NAMES[taraIdx2]}).`
        : taraPts === 1.5
        ? `One direction is auspicious while the other is challenging (${TARA_NAMES[taraIdx1]} / ${TARA_NAMES[taraIdx2]}).`
        : `Both directions fall on inauspicious Taras (${TARA_NAMES[taraIdx1]} & ${TARA_NAMES[taraIdx2]}).`,
  };

  // 4. Yoni (4 pts)
  const y1 = NAKSHATRA_YONI[n1];
  const y2 = NAKSHATRA_YONI[n2];
  const yoniPts = getYoniScore(y1, y2);
  const yoniResult: KootaResult = {
    id: 'yoni',
    name: 'Yoni',
    aspect: 'Instinctive & physical compatibility',
    partner1Value: y1,
    partner2Value: y2,
    points: yoniPts,
    maxPoints: 4,
    status: getStatus(yoniPts, 4),
    explanation:
      y1 === y2
        ? `Same Yoni symbol (${y1}) — strong instinctive affinity.`
        : yoniPts === 3
        ? `${y1} and ${y2} are friendly Yoni archetypes.`
        : yoniPts === 2
        ? `${y1} and ${y2} have a neutral instinctive relationship.`
        : yoniPts === 1
        ? `${y1} and ${y2} have mild instinctive friction.`
        : `${y1} and ${y2} are classical enemy Yoni pairs (Yoni Vairam).`,
  };

  // 5. Graha Maitri (5 pts)
  const moonLord1 = RASHIS[r1].lord;
  const moonLord2 = RASHIS[r2].lord;
  const maitri = getGrahaMaitriScore(moonLord1, moonLord2);
  const maitriResult: KootaResult = {
    id: 'maitri',
    name: 'Graha Maitri',
    aspect: 'Mental harmony & friendship',
    partner1Value: `${RASHIS[r1].name} (${moonLord1})`,
    partner2Value: `${RASHIS[r2].name} (${moonLord2})`,
    points: maitri.score,
    maxPoints: 5,
    status: getStatus(maitri.score, 5),
    explanation: maitri.summary,
  };

  // 6. Gana (6 pts)
  const g1 = NAKSHATRA_GANA[n1];
  const g2 = NAKSHATRA_GANA[n2];
  const ganaPts = GANA_MATRIX[g1][g2];
  const ganaResult: KootaResult = {
    id: 'gana',
    name: 'Gana',
    aspect: 'Temperament & lifestyle outlook',
    partner1Value: g1,
    partner2Value: g2,
    points: ganaPts,
    maxPoints: 6,
    status: getStatus(ganaPts, 6),
    explanation:
      g1 === g2
        ? `Both share the ${g1} temperament — natural alignment in outlook.`
        : ganaPts >= 5
        ? `${g1} and ${g2} blend well in daily temperament (${ganaPts}/6).`
        : `${g1} and ${g2} have sharply different temperaments (Gana mismatch).`,
    note: 'Some orders score Deva/Manushya asymmetrically (Purush/Prakriti: D+M=6, M+D=5; R+D=1, D+R=0).',
  };

  // 7. Bhakoot (7 pts)
  const axis = formatAxis(r1, r2);
  const isBhakootDosha = axis === '2 / 12' || axis === '5 / 9' || axis === '6 / 8';
  const bhakootPts = isBhakootDosha ? 0 : 7;
  const bhakootCancelled =
    isBhakootDosha && (moonLord1 === moonLord2 || (maitri.r1 === 'friend' && maitri.r2 === 'friend'));
  const bhakootLabel =
    axis === '2 / 12'
      ? 'Dwidwadash (2/12)'
      : axis === '5 / 9'
      ? 'Navapancham (5/9)'
      : axis === '6 / 8'
      ? 'Shadashtaka (6/8)'
      : `${axis} axis`;
  const bhakootResult: KootaResult = {
    id: 'bhakoot',
    name: 'Bhakoot (Rashi)',
    aspect: 'Emotional flow, family & prosperity',
    partner1Value: RASHIS[r1].name,
    partner2Value: RASHIS[r2].name,
    points: bhakootPts,
    maxPoints: 7,
    status: getStatus(bhakootPts, 7, isBhakootDosha),
    explanation: !isBhakootDosha
      ? `Moon signs form an auspicious ${axis} relationship.`
      : bhakootCancelled
      ? `Moon signs form ${bhakootLabel} (Bhakoot Dosha), traditionally considered mitigated because ${
          moonLord1 === moonLord2 ? 'both share the same lord' : `${moonLord1} & ${moonLord2} are mutual friends`
        }.`
      : `Moon signs form ${bhakootLabel} — classical Bhakoot Dosha requiring deeper chart review.`,
  };

  // 8. Nadi (8 pts)
  const na1 = NAKSHATRA_NADI[n1];
  const na2 = NAKSHATRA_NADI[n2];
  const isNadiDosha = na1 === na2;
  const nadiPts = isNadiDosha ? 0 : 8;
  const sameSignDiffNak = r1 === r2 && n1 !== n2;
  const sameNakDiffPada = n1 === n2 && m1.pada !== m2.pada;
  const sameNakDiffSign = n1 === n2 && r1 !== r2;
  const nadiCancelled = isNadiDosha && (sameSignDiffNak || sameNakDiffPada || sameNakDiffSign);
  const nadiCancelReason = sameSignDiffNak
    ? 'same Rashi with different Nakshatras'
    : sameNakDiffPada
    ? 'same Nakshatra with different Padas'
    : sameNakDiffSign
    ? 'same Nakshatra falling in different Rashis'
    : '';
  const nadiResult: KootaResult = {
    id: 'nadi',
    name: 'Nadi',
    aspect: 'Health, vitality & genetic balance',
    partner1Value: `${na1} (${NAKSHATRAS[n1].name})`,
    partner2Value: `${na2} (${NAKSHATRAS[n2].name})`,
    points: nadiPts,
    maxPoints: 8,
    status: getStatus(nadiPts, 8, isNadiDosha),
    explanation: !isNadiDosha
      ? `Different Nadis (${na1} & ${na2}) — full 8 points awarded.`
      : nadiCancelled
      ? `Same Nadi (${na1} — Nadi Dosha), with classical cancellation noted: ${nadiCancelReason}.`
      : `Both share ${na1} Nadi — classical Nadi Dosha (0/8).`,
  };

  const kootas: KootaResult[] = [
    varnaResult,
    vashyaResult,
    taraResult,
    yoniResult,
    maitriResult,
    ganaResult,
    bhakootResult,
    nadiResult,
  ];

  const totalPoints = kootas.reduce((sum, k) => sum + k.points, 0);
  const maxPoints = 36;
  const percentage = Math.round((totalPoints / maxPoints) * 100);

  // Manglik / Kuja Dosha check
  const manglik1 = checkManglik(partner1);
  const manglik2 = checkManglik(partner2);
  const bothManglik = manglik1.isManglikLagna && manglik2.isManglikLagna;
  const anyManglik = manglik1.isManglikLagna || manglik2.isManglikLagna;

  const doshas: DoshaCheck[] = [
    {
      id: 'nadi',
      name: 'Nadi Dosha',
      present: isNadiDosha,
      cancelled: nadiCancelled,
      summary: !isNadiDosha
        ? 'Not Present'
        : nadiCancelled
        ? 'Present (Exception Applies)'
        : 'Present',
      detail: !isNadiDosha
        ? `Purush is ${na1} and Prakriti is ${na2}. No Nadi conflict.`
        : nadiCancelled
        ? `Both have ${na1} Nadi, mitigated by ${nadiCancelReason}.`
        : `Both share ${na1} Nadi. Traditional texts advise reviewing Jupiter/Lagna strength and health compatibility.`,
    },
    {
      id: 'bhakoot',
      name: 'Bhakoot Dosha',
      present: isBhakootDosha,
      cancelled: bhakootCancelled,
      summary: !isBhakootDosha
        ? 'Not Present'
        : bhakootCancelled
        ? 'Present (Mitigated)'
        : 'Present',
      detail: !isBhakootDosha
        ? `Moon signs are placed ${axis} from each other (harmonious).`
        : bhakootCancelled
        ? `${bhakootLabel} axis is traditionally softened by strong Graha Maitri.`
        : `${bhakootLabel} axis between ${RASHIS[r1].name} and ${RASHIS[r2].name}. Review emotional communication & 7th house strength.`,
    },
    {
      id: 'manglik',
      name: 'Manglik (Kuja) Dosha',
      present: anyManglik,
      cancelled: bothManglik,
      summary: !anyManglik
        ? 'Not Present'
        : bothManglik
        ? 'Both Manglik (Balanced)'
        : manglik1.isManglikLagna
        ? 'Purush Only'
        : 'Prakriti Only',
      detail: !anyManglik
        ? `Mars is in H${manglik1.marsHouseLagna} (Purush) and H${manglik2.marsHouseLagna} (Prakriti) — outside Houses 1, 2, 4, 7, 8, 12.`
        : bothManglik
        ? `Mars occupies H${manglik1.marsHouseLagna} (Purush) and H${manglik2.marsHouseLagna} (Prakriti). When both charts carry Kuja Dosha, classical tradition treats it as balanced/cancelled.`
        : `Purush Mars is in H${manglik1.marsHouseLagna}${manglik1.isManglikLagna ? ' (Manglik)' : ''}, Prakriti Mars is in H${manglik2.marsHouseLagna}${manglik2.isManglikLagna ? ' (Manglik)' : ''}. Check Jupiter/Saturn aspects and age/Navamsa factors.`,
    },
  ];

  // Key Chart Lord Comparisons (Lagna, Moon, 7th House)
  const p1SeventhSign = (partner1.lagna.signIndex + 6) % 12;
  const p2SeventhSign = (partner2.lagna.signIndex + 6) % 12;

  const keyLordComparisons: PlanetaryFriendshipRow[] = [
    buildComparisonRow({
      key: 'lord-lagna',
      label: 'Lagna Lord',
      sublabel: 'Self & life direction',
      symbol: 'L',
      color: '#9a3412',
      sign1: partner1.lagna.signIndex,
      house1: 1,
      sign2: partner2.lagna.signIndex,
      house2: 1,
    }),
    buildComparisonRow({
      key: 'lord-moon',
      label: 'Moon Sign Lord',
      sublabel: 'Mind & emotions',
      symbol: '☽',
      color: '#2563a6',
      sign1: m1.signIndex,
      house1: m1.house,
      sign2: m2.signIndex,
      house2: m2.house,
    }),
    buildComparisonRow({
      key: 'lord-7th',
      label: '7th House Lord',
      sublabel: 'Marriage & partnership',
      symbol: '7',
      color: '#7c2d12',
      sign1: p1SeventhSign,
      house1: 7,
      sign2: p2SeventhSign,
      house2: 7,
    }),
  ];

  // Full 9-Planet Cross-Chart Comparison Table
  const planetComparisons: PlanetaryFriendshipRow[] = GRAHA_ORDER.map((id) => {
    const meta = GRAHA_META[id];
    const p1 = partner1.planets.find((p) => p.id === id)!;
    const p2 = partner2.planets.find((p) => p.id === id)!;
    return buildComparisonRow({
      key: `planet-${id}`,
      label: id,
      sublabel: meta.sanskritName,
      symbol: meta.symbol,
      color: meta.color,
      sign1: p1.signIndex,
      house1: p1.house,
      sign2: p2.signIndex,
      house2: p2.house,
    });
  });

  const allForBuckets = [...keyLordComparisons.filter((r) => r.key !== 'lord-moon'), ...planetComparisons];
  const friendlySummary = allForBuckets.filter(
    (r) => r.harmony === 'same' || r.harmony === 'friendly' || r.harmony === 'mixed-friendly'
  );
  const neutralSummary = allForBuckets.filter((r) => r.harmony === 'neutral');
  const unfriendlySummary = allForBuckets.filter(
    (r) => r.harmony === 'unfriendly' || r.harmony === 'mixed-unfriendly'
  );

  return {
    partner1,
    partner2,
    kootas,
    totalPoints,
    maxPoints,
    percentage,
    verdict: getVerdict(totalPoints, isNadiDosha && !nadiCancelled),
    doshas,
    manglik: {
      partner1: manglik1,
      partner2: manglik2,
    },
    keyLordComparisons,
    planetComparisons,
    friendlySummary,
    unfriendlySummary,
    neutralSummary,
  };
}

export function calculateMatchFromInputs(
  input1: BirthInput,
  input2: BirthInput
): MatchReport {
  const c1 = calculateKundali(input1);
  const c2 = calculateKundali(input2);
  return matchKundalis(c1, c2);
}
