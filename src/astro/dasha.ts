import type { GrahaId, KundaliChart } from './types';

export type DashaYearBasis = 'gregorian' | 'julian';

export const DASHA_YEAR_DAYS: Record<DashaYearBasis, number> = {
  gregorian: 365.2425,
  julian: 365.25,
};

export interface DashaPeriodSpec {
  lord: GrahaId;
  years: number;
}

/** Canonical 120-year Vimshottari Mahadasha sequence & durations */
export const VIMSHOTTARI_ORDER: readonly DashaPeriodSpec[] = [
  { lord: 'Ketu', years: 7 },
  { lord: 'Venus', years: 20 },
  { lord: 'Sun', years: 6 },
  { lord: 'Moon', years: 10 },
  { lord: 'Mars', years: 7 },
  { lord: 'Rahu', years: 18 },
  { lord: 'Jupiter', years: 16 },
  { lord: 'Saturn', years: 19 },
  { lord: 'Mercury', years: 17 },
] as const;

export interface DashaSpan {
  level: 'mahadasha' | 'antardasha' | 'pratyantardasha';
  lord: GrahaId;
  parentLord?: GrahaId;
  grandParentLord?: GrahaId;
  startDate: Date;
  endDate: Date;
  durationYears: number;
  isCurrent: boolean;
  status: 'completed' | 'current' | 'future';
}

export interface MahadashaEntry extends DashaSpan {
  level: 'mahadasha';
  antardashas: DashaSpan[];
}

export interface VimshottariTimeline {
  yearBasis: DashaYearBasis;
  yearLengthDays: number;
  asOfDate: Date;
  birthNakshatraName: string;
  birthNakshatraLord: GrahaId;
  remainingFraction: number;
  balanceYearsAtBirth: number;
  mahadashas: MahadashaEntry[];
  currentMahadasha: MahadashaEntry | null;
  currentAntardasha: DashaSpan | null;
  currentPratyantardasha: DashaSpan | null;
  currentPratyantardashas: DashaSpan[];
}

const NAKSHATRA_SPAN_DEG = 360 / 27;
const MS_PER_DAY = 86400000;

function periodStatus(
  startMs: number,
  endMs: number,
  asOfMs: number
): 'completed' | 'current' | 'future' {
  if (asOfMs >= endMs) return 'completed';
  if (asOfMs >= startMs) return 'current';
  return 'future';
}

function buildSubPeriods(params: {
  level: 'antardasha' | 'pratyantardasha';
  parentLord: GrahaId;
  grandParentLord?: GrahaId;
  parentStartMs: number;
  parentFullDurationYears: number;
  parentElapsedRatio?: number;
  yearLengthDays: number;
  asOfMs: number;
  clipToStartMs: number;
}): DashaSpan[] {
  const startIdx = VIMSHOTTARI_ORDER.findIndex((s) => s.lord === params.parentLord);
  const fullMs = params.parentFullDurationYears * params.yearLengthDays * MS_PER_DAY;
  let cursorMs = params.parentStartMs;
  const results: DashaSpan[] = [];

  for (let i = 0; i < 9; i++) {
    const spec = VIMSHOTTARI_ORDER[(startIdx + i) % 9];
    const spanYears = (params.parentFullDurationYears * spec.years) / 120;
    const spanMs = (fullMs * spec.years) / 120;
    const rawStartMs = cursorMs;
    const rawEndMs = cursorMs + spanMs;
    cursorMs = rawEndMs;

    if (rawEndMs <= params.clipToStartMs) continue;
    const effectiveStartMs = Math.max(rawStartMs, params.clipToStartMs);
    const effectiveYears = (rawEndMs - effectiveStartMs) / (params.yearLengthDays * MS_PER_DAY);
    const status = periodStatus(effectiveStartMs, rawEndMs, params.asOfMs);

    results.push({
      level: params.level,
      lord: spec.lord,
      parentLord: params.parentLord,
      grandParentLord: params.grandParentLord,
      startDate: new Date(effectiveStartMs),
      endDate: new Date(rawEndMs),
      durationYears: Number(effectiveYears.toFixed(4)),
      isCurrent: status === 'current',
      status,
      ...(spanYears >= 0 ? {} : {}),
    });
  }

  return results;
}

/**
 * Computes the complete 120-year Vimshottari Dasha timeline (Mahadasha, Antardasha,
 * and Pratyantardasha for the active period) relative to `asOfDate`.
 */
export function computeVimshottariDasha(
  chart: KundaliChart,
  options?: { yearBasis?: DashaYearBasis; asOfDate?: Date }
): VimshottariTimeline {
  const yearBasis = options?.yearBasis ?? 'gregorian';
  const yearLengthDays = DASHA_YEAR_DAYS[yearBasis];
  const asOfDate = options?.asOfDate ?? new Date();
  const asOfMs = asOfDate.getTime();
  const birthMs = chart.utcDate.getTime();

  const moon = chart.planets.find((p) => p.id === 'Moon')!;
  const elapsedInNak = moon.siderealLongitude - moon.nakshatraIndex * NAKSHATRA_SPAN_DEG;
  const remainingFraction = Math.max(0, Math.min(1, 1 - elapsedInNak / NAKSHATRA_SPAN_DEG));
  const elapsedFraction = 1 - remainingFraction;

  const startIdx = VIMSHOTTARI_ORDER.findIndex((s) => s.lord === moon.nakshatraLord);
  const firstSpec = VIMSHOTTARI_ORDER[startIdx];
  const balanceYearsAtBirth = firstSpec.years * remainingFraction;

  // Back-calculate the notional start of the birth Mahadasha so Antardasha proportions stay exact
  const notionalFirstStartMs =
    birthMs - firstSpec.years * elapsedFraction * yearLengthDays * MS_PER_DAY;

  const mahadashas: MahadashaEntry[] = [];
  let cursorMs = notionalFirstStartMs;

  for (let i = 0; i < 9; i++) {
    const spec = VIMSHOTTARI_ORDER[(startIdx + i) % 9];
    const rawStartMs = cursorMs;
    const rawEndMs = rawStartMs + spec.years * yearLengthDays * MS_PER_DAY;
    cursorMs = rawEndMs;

    const effectiveStartMs = i === 0 ? birthMs : rawStartMs;
    const durationYears =
      i === 0 ? balanceYearsAtBirth : spec.years;
    const status = periodStatus(effectiveStartMs, rawEndMs, asOfMs);

    const antardashas = buildSubPeriods({
      level: 'antardasha',
      parentLord: spec.lord,
      parentStartMs: rawStartMs,
      parentFullDurationYears: spec.years,
      yearLengthDays,
      asOfMs,
      clipToStartMs: effectiveStartMs,
    });

    mahadashas.push({
      level: 'mahadasha',
      lord: spec.lord,
      startDate: new Date(effectiveStartMs),
      endDate: new Date(rawEndMs),
      durationYears: Number(durationYears.toFixed(4)),
      isCurrent: status === 'current',
      status,
      antardashas,
    });
  }

  const currentMahadasha = mahadashas.find((m) => m.isCurrent) ?? null;
  const currentAntardasha =
    currentMahadasha?.antardashas.find((a) => a.isCurrent) ?? null;

  let currentPratyantardashas: DashaSpan[] = [];
  let currentPratyantardasha: DashaSpan | null = null;

  if (currentMahadasha && currentAntardasha) {
    const mdSpec = VIMSHOTTARI_ORDER.find((s) => s.lord === currentMahadasha.lord)!;
    const adSpec = VIMSHOTTARI_ORDER.find((s) => s.lord === currentAntardasha.lord)!;
    const adFullYears = (mdSpec.years * adSpec.years) / 120;
    const adFullMs = adFullYears * yearLengthDays * MS_PER_DAY;
    // Recover unclipped start of AD from its exact end minus full duration
    const adRawStartMs = currentAntardasha.endDate.getTime() - adFullMs;

    currentPratyantardashas = buildSubPeriods({
      level: 'pratyantardasha',
      parentLord: currentAntardasha.lord,
      grandParentLord: currentMahadasha.lord,
      parentStartMs: adRawStartMs,
      parentFullDurationYears: adFullYears,
      yearLengthDays,
      asOfMs,
      clipToStartMs: currentAntardasha.startDate.getTime(),
    });
    currentPratyantardasha =
      currentPratyantardashas.find((p) => p.isCurrent) ?? null;
  }

  return {
    yearBasis,
    yearLengthDays,
    asOfDate,
    birthNakshatraName: moon.nakshatraName,
    birthNakshatraLord: moon.nakshatraLord,
    remainingFraction,
    balanceYearsAtBirth,
    mahadashas,
    currentMahadasha,
    currentAntardasha,
    currentPratyantardasha,
    currentPratyantardashas,
  };
}

export interface DashaTriggerResult {
  state: 'triggered' | 'sub_period' | 'quiet';
  label: string;
  detail: string;
}

/**
 * Checks whether a dosha's associated planets are active in the running
 * Mahadasha / Antardasha (classical trigger) or Pratyantardasha (minor trigger).
 */
export function evaluateDoshaDashaTiming(
  planets: GrahaId[],
  timeline: VimshottariTimeline
): DashaTriggerResult {
  const md = timeline.currentMahadasha?.lord;
  const ad = timeline.currentAntardasha?.lord;
  const pd = timeline.currentPratyantardasha?.lord;

  const matchedMain: string[] = [];
  if (md && planets.includes(md)) matchedMain.push(`${md} MD`);
  if (ad && planets.includes(ad)) matchedMain.push(`${ad} AD`);

  if (matchedMain.length > 0) {
    const pdHit = pd && planets.includes(pd) ? ` + ${pd} PD` : '';
    return {
      state: 'triggered',
      label: 'Triggered Now',
      detail: `Active in running ${matchedMain.join(' · ')}${pdHit}.`,
    };
  }
  if (pd && planets.includes(pd)) {
    return {
      state: 'sub_period',
      label: 'Sub-Period Only',
      detail: `Quiet at MD–AD level (${md}–${ad}), mildly touched during ${pd} PD.`,
    };
  }
  return {
    state: 'quiet',
    label: 'Quiet Now',
    detail: `Outside the running ${md ?? '—'}–${ad ?? '—'} period.`,
  };
}

export function formatDashaDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}
