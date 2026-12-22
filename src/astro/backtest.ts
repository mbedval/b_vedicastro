import refRaw from '../data/referenceProfiles.generated.json';
import { computeVimshottariDasha } from './dasha';
import { calculateKundali } from './kundali';
import { getNaturalRelation } from './matchmaking';
import { computeNavamsaChart } from './navamsa';
import type { NavamsaChartResult } from './navamsa';
import type { BirthInput, GrahaId, KundaliChart } from './types';

export type PhaseRating = 'worst' | 'bad' | 'mixed' | 'good' | 'great';
export type EventCategory = 'Career' | 'Finance' | 'Recognition' | 'Setback' | 'Health';
export type TimeHorizon = 'past' | 'current' | 'future';
export type BacktestVerdict = 'hit' | 'partial' | 'miss';

export interface ReferenceEvent {
  id: number | string;
  eventDate: string; // YYYY-MM-DD
  title: string;
  category: EventCategory;
  actualRating: PhaseRating;
  description: string;
  isCustom?: boolean;
}

export interface ReferenceProfile {
  id: string;
  name: string;
  sector: string;
  role: string;
  roddenRating: string;
  sourceNote: string;
  date: string;
  time: string;
  placeLabel: string;
  latitude: number;
  longitude: number;
  timezone: string;
  summaryNote: string;
  events: ReferenceEvent[];
}

interface ReferenceBundle {
  version: string;
  profiles: ReferenceProfile[];
}

const REF_BUNDLE = refRaw as ReferenceBundle;
export const REFERENCE_PROFILES: readonly ReferenceProfile[] = REF_BUNDLE.profiles;
export const REFERENCE_DB_VERSION = REF_BUNDLE.version;

export interface ScoredPhase {
  key: string; // e.g. "Saturn-Rahu"
  mdLord: GrahaId;
  adLord: GrahaId;
  startDate: Date;
  endDate: Date;
  startYear: number;
  endYear: number;
  durationYears: number;
  horizon: TimeHorizon;
  score: number; // 0..100
  rating: PhaseRating;
  ratingLabel: string;
  isRajYog: boolean;
  reasons: string[];
  eventsInPhase: ReferenceEvent[];
}

export interface MahadashaSpectrum {
  mdLord: GrahaId;
  startDate: Date;
  endDate: Date;
  horizon: TimeHorizon;
  avgScore: number;
  rating: PhaseRating;
  ratingLabel: string;
  subPhases: ScoredPhase[];
}

export interface EventBacktestResult {
  event: ReferenceEvent;
  phase: ScoredPhase | null;
  predictedRating: PhaseRating;
  predictedScore: number;
  verdict: BacktestVerdict;
  errorSteps: number; // 0 = exact band, 1 = adjacent, 2+ = miss
  note: string;
}

export interface BacktestMetrics {
  totalEvents: number;
  hits: number;
  partials: number;
  misses: number;
  hitRatePct: number; // (hits + 0.5*partials) / total
  strictHitPct: number; // hits / total
  meanErrorSteps: number;
}

export interface BacktestReport {
  chart: KundaliChart;
  navamsa: NavamsaChartResult;
  sectorProfile: {
    tenthHouseSign: string;
    tenthLord: GrahaId;
    strongestPlanets: string[];
    inferredFocus: string;
  };
  mahadashaSpectrum: MahadashaSpectrum[];
  allPhases: ScoredPhase[];
  pastSummary: { count: number; avgScore: number; bestPhase: ScoredPhase | null; worstPhase: ScoredPhase | null };
  currentPhase: ScoredPhase | null;
  futureSummary: { count: number; avgScore: number; nextPeak: ScoredPhase | null; nextCaution: ScoredPhase | null };
  eventResults: EventBacktestResult[];
  metrics: BacktestMetrics;
}

const RATING_NUM: Record<PhaseRating, number> = {
  worst: 0,
  bad: 1,
  mixed: 2,
  good: 3,
  great: 4,
};

export const RATING_LABELS: Record<PhaseRating, string> = {
  worst: 'Worst / Crisis',
  bad: 'Bad / Challenging',
  mixed: 'Mixed / Steady',
  good: 'Good',
  great: 'Great / Raj Yog',
};

export function scoreToPhaseRating(score: number): PhaseRating {
  if (score >= 76) return 'great';
  if (score >= 60) return 'good';
  if (score >= 45) return 'mixed';
  if (score >= 30) return 'bad';
  return 'worst';
}

function clamp(v: number, min = 5, max = 98): number {
  return Math.max(min, Math.min(max, Math.round(v)));
}

function houseDiff(fromSign: number, toSign: number): number {
  return ((toSign - fromSign + 12) % 12) + 1;
}

interface PlanetStrengthInfo {
  lordScore: number;
  placementScore: number;
  dignityScore: number;
  isYogakaraka: boolean;
  ownsKendra: boolean;
  ownsTrikona: boolean;
  notes: string[];
}

function evaluatePlanetStrength(
  chart: KundaliChart,
  navamsa: NavamsaChartResult,
  planetId: GrahaId
): PlanetStrengthInfo {
  const planet = chart.planets.find((p) => p.id === planetId)!;
  const d9Planet = navamsa.chart.planets.find((p) => p.id === planetId)!;
  const notes: string[] = [];

  // Functional house lordship from Lagna (Rahu/Ketu evaluated by their sign dispositor)
  const effectiveId =
    planetId === 'Rahu' || planetId === 'Ketu' ? planet.signLord : planetId;
  const ownedHouses = chart.houses
    .filter((h) => h.signLord === effectiveId)
    .map((h) => h.house);

  const ownsKendra = ownedHouses.some((h) => h === 1 || h === 4 || h === 7 || h === 10);
  const ownsTrikona = ownedHouses.some((h) => h === 1 || h === 5 || h === 9);
  const isYogakaraka =
    ownedHouses.some((h) => h === 4 || h === 7 || h === 10) &&
    ownedHouses.some((h) => h === 5 || h === 9);

  let lordScore = 0;
  for (const h of ownedHouses) {
    if (h === 1 || h === 5 || h === 9) lordScore += 11;
    else if (h === 4 || h === 7 || h === 10) lordScore += 7;
    else if (h === 11) lordScore += 7;
    else if (h === 2) lordScore += 3;
    else if (h === 3) lordScore += 1;
    else if (h === 6) lordScore -= 6;
    else if (h === 12) lordScore -= 8;
    else if (h === 8) lordScore -= 12;
  }
  if (planetId === 'Rahu' || planetId === 'Ketu') {
    lordScore = Math.round(lordScore * 0.65);
    notes.push(`Acts through dispositor ${effectiveId}`);
  }
  if (isYogakaraka) {
    lordScore += 10;
    notes.push(`Yogakaraka (owns H${ownedHouses.join('/')})`);
  }

  // Placement house score in D1
  const h = planet.house;
  let placementScore = 0;
  if (h === 1 || h === 5 || h === 9 || h === 10 || h === 11) placementScore = 9;
  else if (h === 4 || h === 7 || h === 2) placementScore = 5;
  else if (h === 3) placementScore = 2;
  else if (h === 6) placementScore = -5;
  else if (h === 12) placementScore = -8;
  else if (h === 8) placementScore = -12;

  // D1 + D9 dignity score
  let dignityScore = 0;
  if (planet.dignity === 'Exalted') {
    dignityScore += 12;
    notes.push('Exalted in D1');
  } else if (planet.dignity === 'Moolatrikona') {
    dignityScore += 9;
    notes.push('Moolatrikona in D1');
  } else if (planet.dignity === 'Own Sign') {
    dignityScore += 7;
    notes.push('Own sign in D1');
  } else if (planet.dignity === 'Debilitated') {
    dignityScore -= 11;
    notes.push('Debilitated in D1');
  }
  if (planet.isCombust) {
    dignityScore -= 5;
    notes.push('Combust');
  }
  if (navamsa.vargottama.planets.includes(planetId)) {
    dignityScore += 7;
    notes.push('Vargottama');
  } else if (d9Planet.dignity === 'Exalted' || d9Planet.dignity === 'Own Sign') {
    dignityScore += 4;
    notes.push(`Strong in D9 (${d9Planet.signName})`);
  } else if (d9Planet.dignity === 'Debilitated') {
    dignityScore -= 5;
    notes.push(`Weak in D9 (${d9Planet.signName})`);
  }

  return {
    lordScore,
    placementScore,
    dignityScore,
    isYogakaraka,
    ownsKendra,
    ownsTrikona,
    notes,
  };
}

function getHorizon(startDate: Date, endDate: Date, asOfMs: number): TimeHorizon {
  if (endDate.getTime() <= asOfMs) return 'past';
  if (startDate.getTime() <= asOfMs && asOfMs < endDate.getTime()) return 'current';
  return 'future';
}

const PLANET_SECTOR_HINT: Record<GrahaId, string> = {
  Sun: 'Leadership, Governance & Authority',
  Moon: 'Public-facing, Care, Media & Consumer',
  Mars: 'Engineering, Sports, Defense & Execution',
  Mercury: 'Technology, Analytics, Trade & Media',
  Jupiter: 'Education, Finance, Advisory & Science',
  Venus: 'Design, Arts, Cinema, Luxury & Hospitality',
  Saturn: 'Industry, Infrastructure, Investing & Scale',
  Rahu: 'Disruptive Innovation, Global Tech & Research',
  Ketu: 'Deep Research, Spirituality & Niche Mastery',
};

export function referenceProfileToBirthInput(profile: ReferenceProfile): BirthInput {
  return {
    name: profile.name,
    date: profile.date,
    time: profile.time,
    placeLabel: profile.placeLabel,
    latitude: profile.latitude,
    longitude: profile.longitude,
    timezone: profile.timezone,
    ayanamsha: 'lahiri',
    nodeType: 'mean',
  };
}

/**
 * Runs a complete transparent Dasha-phase backtest on any Kundali chart
 * against a list of dated real-world life events.
 */
export function runBacktest(
  input: BirthInput,
  events: ReferenceEvent[] = [],
  options?: { asOfDate?: Date }
): BacktestReport {
  const asOfDate = options?.asOfDate ?? new Date();
  const asOfMs = asOfDate.getTime();
  const chart = calculateKundali(input);
  const navamsa = computeNavamsaChart(chart);
  const dasha = computeVimshottariDasha(chart, { asOfDate, yearBasis: 'gregorian' });

  const strengthById = {} as Record<GrahaId, PlanetStrengthInfo>;
  for (const p of chart.planets) {
    strengthById[p.id] = evaluatePlanetStrength(chart, navamsa, p.id);
  }

  // Sector inference from 10th house lord + top 2 strongest planets
  const tenthHouse = chart.houses[9];
  const strongestPlanets = [...chart.planets]
    .sort((a, b) => {
      const sa = strengthById[a.id];
      const sb = strengthById[b.id];
      return sb.lordScore + sb.placementScore + sb.dignityScore - (sa.lordScore + sa.placementScore + sa.dignityScore);
    })
    .slice(0, 3)
    .map((p) => p.id);

  const sectorProfile = {
    tenthHouseSign: tenthHouse.signName,
    tenthLord: tenthHouse.signLord,
    strongestPlanets,
    inferredFocus: PLANET_SECTOR_HINT[tenthHouse.signLord],
  };

  // Build scored Mahadasha + Antardasha spectrum across full 120-year timeline
  const allPhases: ScoredPhase[] = [];
  const mahadashaSpectrum: MahadashaSpectrum[] = [];

  for (const md of dasha.mahadashas) {
    const mdS = strengthById[md.lord];
    const mdPlanet = chart.planets.find((p) => p.id === md.lord)!;
    const subPhases: ScoredPhase[] = [];

    for (const ad of md.antardashas) {
      const adS = strengthById[ad.lord];
      const adPlanet = chart.planets.find((p) => p.id === ad.lord)!;

      // Mutual MD-AD relationship + relative 6/8 or 2/12 axis
      const relFwd = getNaturalRelation(md.lord, ad.lord);
      const relRev = getNaturalRelation(ad.lord, md.lord);
      let relScore = 0;
      if (md.lord === ad.lord) relScore = 6;
      else if (relFwd === 'friend' && relRev === 'friend') relScore = 7;
      else if (relFwd === 'enemy' && relRev === 'enemy') relScore = -8;
      else if (relFwd === 'friend' || relRev === 'friend') relScore = 3;
      else if (relFwd === 'enemy' || relRev === 'enemy') relScore = -4;

      const axisDist = houseDiff(mdPlanet.signIndex, adPlanet.signIndex);
      const axisAdj = axisDist === 6 || axisDist === 8 ? -9 : axisDist === 12 || axisDist === 2 ? -4 : axisDist === 1 || axisDist === 5 || axisDist === 9 ? 5 : 0;

      // Kendra–Trikona Raj Yoga check between MD & AD
      const isRajYog =
        mdS.isYogakaraka ||
        adS.isYogakaraka ||
        ((mdS.ownsKendra && adS.ownsTrikona) || (mdS.ownsTrikona && adS.ownsKendra));
      const rajYogBonus = isRajYog && (axisDist === 1 || axisDist === 5 || axisDist === 7 || axisDist === 9) ? 10 : isRajYog ? 5 : 0;

      const mdTotal = mdS.lordScore + mdS.placementScore + mdS.dignityScore;
      const adTotal = adS.lordScore + adS.placementScore + adS.dignityScore;
      const score = clamp(50 + mdTotal * 0.58 + adTotal * 0.42 + relScore + axisAdj + rajYogBonus);
      const rating = scoreToPhaseRating(score);

      const reasons: string[] = [];
      if (isRajYog) reasons.push('Kendra–Trikona / Yogakaraka Raj Yog link');
      if (axisDist === 6 || axisDist === 8) reasons.push(`Challenging ${axisDist}/8 MD–AD axis`);
      if (mdS.notes[0]) reasons.push(`MD ${md.lord}: ${mdS.notes[0]}`);
      if (adS.notes[0]) reasons.push(`AD ${ad.lord}: ${adS.notes[0]}`);

      const sMs = ad.startDate.getTime();
      const eMs = ad.endDate.getTime();
      const eventsInPhase = events.filter((ev) => {
        const evMs = new Date(`${ev.eventDate}T12:00:00Z`).getTime();
        return evMs >= sMs && evMs < eMs;
      });

      const phase: ScoredPhase = {
        key: `${md.lord}-${ad.lord}`,
        mdLord: md.lord,
        adLord: ad.lord,
        startDate: ad.startDate,
        endDate: ad.endDate,
        startYear: ad.startDate.getUTCFullYear(),
        endYear: ad.endDate.getUTCFullYear(),
        durationYears: ad.durationYears,
        horizon: getHorizon(ad.startDate, ad.endDate, asOfMs),
        score,
        rating,
        ratingLabel: isRajYog && score >= 70 ? 'Raj Yog Peak' : RATING_LABELS[rating],
        isRajYog: isRajYog && score >= 68,
        reasons,
        eventsInPhase,
      };
      subPhases.push(phase);
      allPhases.push(phase);
    }

    const avgScore = subPhases.length
      ? Math.round(subPhases.reduce((s, p) => s + p.score, 0) / subPhases.length)
      : 50;
    const rating = scoreToPhaseRating(avgScore);

    mahadashaSpectrum.push({
      mdLord: md.lord,
      startDate: md.startDate,
      endDate: md.endDate,
      horizon: getHorizon(md.startDate, md.endDate, asOfMs),
      avgScore,
      rating,
      ratingLabel: RATING_LABELS[rating],
      subPhases,
    });
  }

  // Horizon summaries (Past / Current / Future)
  const past = allPhases.filter((p) => p.horizon === 'past');
  const currentPhase = allPhases.find((p) => p.horizon === 'current') ?? null;
  const future = allPhases.filter((p) => p.horizon === 'future');

  const avgOf = (arr: ScoredPhase[]) =>
    arr.length ? Math.round(arr.reduce((s, p) => s + p.score, 0) / arr.length) : 0;

  const pastSummary = {
    count: past.length,
    avgScore: avgOf(past),
    bestPhase: past.length ? [...past].sort((a, b) => b.score - a.score)[0] : null,
    worstPhase: past.length ? [...past].sort((a, b) => a.score - b.score)[0] : null,
  };

  const futureSummary = {
    count: future.length,
    avgScore: avgOf(future),
    nextPeak: future.find((p) => p.rating === 'great' || p.rating === 'good') ?? null,
    nextCaution: future.find((p) => p.rating === 'worst' || p.rating === 'bad') ?? null,
  };

  // Match every actual event to its exact MD–AD phase and score Hit / Partial / Miss
  const eventResults: EventBacktestResult[] = events.map((ev) => {
    const evMs = new Date(`${ev.eventDate}T12:00:00Z`).getTime();
    const phase =
      allPhases.find((p) => evMs >= p.startDate.getTime() && evMs < p.endDate.getTime()) ?? null;
    const predictedRating: PhaseRating = phase?.rating ?? 'mixed';
    const predictedScore = phase?.score ?? 50;
    const errorSteps = Math.abs(RATING_NUM[predictedRating] - RATING_NUM[ev.actualRating]);

    const verdict: BacktestVerdict =
      errorSteps === 0 ? 'hit' : errorSteps === 1 ? 'partial' : 'miss';

    const note = phase
      ? verdict === 'hit'
        ? `Exact band match in ${phase.key} (${predictedScore}/100).`
        : verdict === 'partial'
        ? `Close directional match (${RATING_LABELS[predictedRating]} vs ${RATING_LABELS[ev.actualRating]}).`
        : `Diverged from ${phase.key} baseline (${predictedScore}/100) — review transits/D10/age context.`
      : 'Event falls outside the computed 120-year Vimshottari range.';

    return { event: ev, phase, predictedRating, predictedScore, verdict, errorSteps, note };
  });

  const totalEvents = eventResults.length;
  const hits = eventResults.filter((r) => r.verdict === 'hit').length;
  const partials = eventResults.filter((r) => r.verdict === 'partial').length;
  const misses = eventResults.filter((r) => r.verdict === 'miss').length;

  const metrics: BacktestMetrics = {
    totalEvents,
    hits,
    partials,
    misses,
    hitRatePct: totalEvents ? Math.round(((hits + partials * 0.5) / totalEvents) * 100) : 0,
    strictHitPct: totalEvents ? Math.round((hits / totalEvents) * 100) : 0,
    meanErrorSteps: totalEvents
      ? Number((eventResults.reduce((s, r) => s + r.errorSteps, 0) / totalEvents).toFixed(2))
      : 0,
  };

  return {
    chart,
    navamsa,
    sectorProfile,
    mahadashaSpectrum,
    allPhases,
    pastSummary,
    currentPhase,
    futureSummary,
    eventResults,
    metrics,
  };
}
