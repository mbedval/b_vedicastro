import { RASHIS } from './constants';
import { computeVimshottariDasha } from './dasha';
import type { VimshottariTimeline } from './dasha';
import {
  assessChartSensitivity,
  clampScore,
  computeDailyTiming,
  computeSlowGocharSnapshot,
  DOMAIN_META,
  FOCUS_DOMAIN_ORDER,
  getHouseLord,
  GOCHAR_BENEFIC_HOUSES,
  LIFE_DOMAIN_ORDER,
  makeConfidence,
  resolveDashaAtDate,
} from './nakshatraTiming';
import type {
  ConfidenceAssessment,
  DailyTimingReport,
  DomainScores,
  FocusDomain,
} from './nakshatraTiming';
import { localDateTimeToUtc } from './timezone';
import type { GrahaId, KundaliChart } from './types';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
] as const;

const MONTH_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
] as const;

export interface MonthSummary {
  month: number; // 1..12
  name: string;
  shortName: string;
  dayCount: number;
  avgScores: DomainScores;
  avgConfidence: Record<FocusDomain, number>;
  peakDays: number;
  supportiveDays: number;
  cautionDays: number;
  dominantDasha: string;
}

export interface YearDomainSummary {
  domain: Exclude<FocusDomain, 'overall'>;
  label: string;
  sanskritTerm: string;
  houseBasis: string;
  karakas: string;
  activeHouseLords: { house: number; lord: GrahaId }[];
  avgScore: number;
  bestMonth: { month: number; name: string; score: number };
  quietestMonth: { month: number; name: string; score: number };
  peakDaysCount: number;
  cautionDaysCount: number;
  summary: string;
  confidence: ConfidenceAssessment;
}

export interface GocharSpan {
  planet: 'Jupiter' | 'Saturn' | 'Rahu' | 'Ketu';
  signIndex: number;
  signName: string;
  houseFromMoon: number;
  houseFromLagna: number;
  startDateStr: string;
  endDateStr: string;
  daysInYear: number;
  polarity: 'benefic' | 'neutral' | 'challenging';
  specialPhase: string | null;
}

export interface GocharIngress {
  dateStr: string;
  planet: 'Jupiter' | 'Saturn' | 'Rahu' | 'Ketu';
  fromSignName: string;
  toSignName: string;
  houseFromMoon: number;
  houseFromLagna: number;
  polarity: 'benefic' | 'neutral' | 'challenging';
}

export interface GocharPlanetReport {
  planet: 'Jupiter' | 'Saturn' | 'Rahu' | 'Ketu';
  spans: GocharSpan[];
  ingresses: GocharIngress[];
  confidence: ConfidenceAssessment;
}

export interface YearDashaTransition {
  level: 'MD' | 'AD' | 'PD';
  label: string;
  lord: GrahaId;
  startDateStr: string;
  endDateStr: string;
  daysInYear: number;
}

export interface YearStatement {
  id: string;
  category: 'gochar' | 'dasha' | 'domain' | 'sacred' | 'caveat';
  title: string;
  statement: string;
  tone: 'benefic' | 'neutral' | 'caution';
  confidence: ConfidenceAssessment;
}

export interface YearAnalysisReport {
  year: number;
  isLeapYear: boolean;
  totalDays: number;
  days: DailyTimingReport[];
  months: MonthSummary[];
  domains: YearDomainSummary[];
  avgOverall: number;
  overallConfidence: ConfidenceAssessment;
  bestDaysByDomain: Record<FocusDomain, DailyTimingReport[]>;
  cautionDaysByDomain: Record<FocusDomain, DailyTimingReport[]>;
  gocharReports: GocharPlanetReport[];
  dashaTransitions: YearDashaTransition[];
  sadhanaCounts: {
    ekadashi: number;
    purnima: number;
    amavasya: number;
    pradosh: number;
    vivahaNakshatraDays: number;
  };
  statements: YearStatement[];
  auditNotes: string[];
}

function fmtDate(y: number, m: number, d: number): string {
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function saturnSpecialPhase(houseFromMoon: number): string | null {
  if (houseFromMoon === 12) return 'Sade Sati (Rising · 12th)';
  if (houseFromMoon === 1) return 'Sade Sati (Peak · 1st)';
  if (houseFromMoon === 2) return 'Sade Sati (Setting · 2nd)';
  if (houseFromMoon === 8) return 'Ashtama Shani (8th)';
  if (houseFromMoon === 4) return 'Kantaka Shani (4th)';
  if (houseFromMoon === 7) return 'Kantaka Shani (7th)';
  return null;
}

function planetGocharPolarity(
  planet: 'Jupiter' | 'Saturn' | 'Rahu' | 'Ketu',
  houseFromMoon: number
): 'benefic' | 'neutral' | 'challenging' {
  if (GOCHAR_BENEFIC_HOUSES[planet].includes(houseFromMoon)) return 'benefic';
  if (planet === 'Saturn' && [12, 1, 2, 8, 4, 7].includes(houseFromMoon)) return 'challenging';
  if (planet === 'Jupiter' && [3, 6, 8, 12].includes(houseFromMoon)) return 'challenging';
  if ((planet === 'Rahu' || planet === 'Ketu') && [1, 7, 8, 12].includes(houseFromMoon)) {
    return 'challenging';
  }
  return 'neutral';
}

function collectGocharReport(
  planet: 'Jupiter' | 'Saturn' | 'Rahu' | 'Ketu',
  days: DailyTimingReport[],
  natalMoonSign: number,
  lagnaSign: number,
  sensitivity: ReturnType<typeof assessChartSensitivity>
): GocharPlanetReport {
  const spans: GocharSpan[] = [];
  const ingresses: GocharIngress[] = [];

  const getSign = (d: DailyTimingReport) =>
    planet === 'Jupiter'
      ? d.slowGochar.jupiterSign
      : planet === 'Saturn'
      ? d.slowGochar.saturnSign
      : planet === 'Rahu'
      ? d.slowGochar.rahuSign
      : d.slowGochar.ketuSign;

  let curSign = getSign(days[0]);
  let spanStart = days[0].dateStr;
  let spanDays = 1;

  const pushSpan = (sign: number, start: string, end: string, count: number) => {
    const hMoon = ((sign - natalMoonSign + 12) % 12) + 1;
    const hLagna = ((sign - lagnaSign + 12) % 12) + 1;
    spans.push({
      planet,
      signIndex: sign,
      signName: RASHIS[sign].name,
      houseFromMoon: hMoon,
      houseFromLagna: hLagna,
      startDateStr: start,
      endDateStr: end,
      daysInYear: count,
      polarity: planetGocharPolarity(planet, hMoon),
      specialPhase: planet === 'Saturn' ? saturnSpecialPhase(hMoon) : null,
    });
  };

  for (let i = 1; i < days.length; i++) {
    const s = getSign(days[i]);
    if (s !== curSign) {
      pushSpan(curSign, spanStart, days[i - 1].dateStr, spanDays);
      const hMoon = ((s - natalMoonSign + 12) % 12) + 1;
      const hLagna = ((s - lagnaSign + 12) % 12) + 1;
      ingresses.push({
        dateStr: days[i].dateStr,
        planet,
        fromSignName: RASHIS[curSign].name,
        toSignName: RASHIS[s].name,
        houseFromMoon: hMoon,
        houseFromLagna: hLagna,
        polarity: planetGocharPolarity(planet, hMoon),
      });
      curSign = s;
      spanStart = days[i].dateStr;
      spanDays = 1;
    } else {
      spanDays += 1;
    }
  }
  pushSpan(curSign, spanStart, days[days.length - 1].dateStr, spanDays);

  const isNode = planet === 'Rahu' || planet === 'Ketu';
  const baseConf = isNode ? 66 : 84;
  const factors: string[] = [];
  if (isNode) {
    factors.push('Classical texts vary on Rahu/Ketu Gochar house lists (3, 6, 11 most common).');
    if (sensitivity.usesTrueNode) {
      factors.push('Computed with True osculating node; Mean node can shift ingress dates by a few days.');
    }
  } else {
    factors.push(`Phaladeepika Ch. 26 classical Gochar from Moon (benefic: ${GOCHAR_BENEFIC_HOUSES[planet].join(', ')}).`);
    factors.push('Exact results also depend on natal Ashtakavarga & Vedha obstructions (not modeled here).');
  }
  if (sensitivity.moonNearNakBoundary) {
    factors.push('Moon is near a Nakshatra boundary; verify birth time for Moon-sign certainty.');
  }
  if (sensitivity.lagnaNearCusp) {
    factors.push('Lagna near sign cusp — house-from-Lagna column is birth-time sensitive.');
  }

  const confidence = makeConfidence(
    baseConf - (sensitivity.moonNearNakBoundary ? 10 : 0) - (sensitivity.lagnaNearCusp ? 6 : 0),
    isNode
      ? 'Traditional Parashari nodal Gochar commentaries'
      : 'Phaladeepika Ch. 26 (Gocharaphala) & sidereal ephemeris',
    factors
  );

  return { planet, spans, ingresses, confidence };
}

function collectYearDashaTransitions(
  timeline: VimshottariTimeline,
  days: DailyTimingReport[]
): YearDashaTransition[] {
  const transitions: YearDashaTransition[] = [];
  const pushOrExtend = (
    level: 'MD' | 'AD' | 'PD',
    lord: GrahaId | null,
    label: string,
    dateStr: string
  ) => {
    if (!lord) return;
    const prev = [...transitions].reverse().find((t) => t.level === level);
    if (prev && prev.label === label) {
      prev.endDateStr = dateStr;
      prev.daysInYear += 1;
    } else {
      transitions.push({
        level,
        label,
        lord,
        startDateStr: dateStr,
        endDateStr: dateStr,
        daysInYear: 1,
      });
    }
  };

  for (const day of days) {
    const md = day.activeMdLord;
    const ad = day.activeAdLord;
    const pd = day.activePdLord;
    pushOrExtend('MD', md, `${md ?? '—'} Mahadasha`, day.dateStr);
    pushOrExtend('AD', ad, `${md ?? '—'}–${ad ?? '—'} Antardasha`, day.dateStr);
    pushOrExtend('PD', pd, `${md ?? '—'}–${ad ?? '—'}–${pd ?? '—'} PD`, day.dateStr);
  }

  // Sort chronologically by level then startDate (keep MD first, then AD, then PD)
  const order = { MD: 0, AD: 1, PD: 2 };
  void timeline;
  return transitions.sort(
    (a, b) => order[a.level] - order[b.level] || a.startDateStr.localeCompare(b.startDateStr)
  );
}

/**
 * Generates the comprehensive, confidence-scored annual Time Analysis report
 * covering all 365/366 days, 12 months, 6 life domains, Gochar ingresses,
 * Vimshottari Dasha transitions, and classical Vedic audit notes.
 */
export function computeYearAnalysis(
  chart: KundaliChart,
  year: number,
  dashaTimeline?: VimshottariTimeline
): YearAnalysisReport {
  const natalMoon = chart.planets.find((p) => p.id === 'Moon')!;
  const isLeapYear = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const sensitivity = assessChartSensitivity(chart);

  const dasha =
    dashaTimeline ??
    computeVimshottariDasha(chart, { asOfDate: new Date(`${year}-07-01T12:00:00Z`) });

  const days: DailyTimingReport[] = [];
  for (let m = 1; m <= 12; m++) {
    const dim = new Date(Date.UTC(year, m, 0)).getUTCDate();
    for (let d = 1; d <= dim; d++) {
      const dateStr = fmtDate(year, m, d);
      const noonUtc = localDateTimeToUtc(dateStr, '12:00:00', chart.input.timezone).utcDate;
      const slowGochar = computeSlowGocharSnapshot(
        noonUtc,
        natalMoon.signIndex,
        chart.input.ayanamsha,
        chart.input.nodeType
      );
      days.push(
        computeDailyTiming(chart, dateStr, dasha, {
          includeHourly: false,
          precomputedSlowGochar: slowGochar,
          precomputedNoonUtc: noonUtc,
          precomputedSensitivity: sensitivity,
        })
      );
    }
  }

  // Monthly aggregates
  const months: MonthSummary[] = [];
  for (let m = 1; m <= 12; m++) {
    const prefix = `${year}-${String(m).padStart(2, '0')}-`;
    const mDays = days.filter((d) => d.dateStr.startsWith(prefix));
    const n = mDays.length || 1;
    const avgScores = {} as DomainScores;
    const avgConfidence = {} as Record<FocusDomain, number>;
    for (const dom of FOCUS_DOMAIN_ORDER) {
      avgScores[dom] = Math.round(mDays.reduce((s, d) => s + d.scores[dom], 0) / n);
      avgConfidence[dom] = Math.round(mDays.reduce((s, d) => s + d.confidence[dom].score, 0) / n);
    }
    const mid = mDays[Math.floor(mDays.length / 2)];
    months.push({
      month: m,
      name: MONTH_NAMES[m - 1],
      shortName: MONTH_SHORT[m - 1],
      dayCount: mDays.length,
      avgScores,
      avgConfidence,
      peakDays: mDays.filter((d) => d.scores.overall >= 78).length,
      supportiveDays: mDays.filter((d) => d.scores.overall >= 60 && d.scores.overall < 78).length,
      cautionDays: mDays.filter((d) => d.scores.overall < 42).length,
      dominantDasha: `${mid.activeMdLord ?? '—'}–${mid.activeAdLord ?? '—'}`,
    });
  }

  // Best & caution days per domain
  const bestDaysByDomain = {} as Record<FocusDomain, DailyTimingReport[]>;
  const cautionDaysByDomain = {} as Record<FocusDomain, DailyTimingReport[]>;
  for (const dom of FOCUS_DOMAIN_ORDER) {
    const sorted = [...days].sort((a, b) => b.scores[dom] - a.scores[dom]);
    bestDaysByDomain[dom] = sorted.slice(0, 5);
    cautionDaysByDomain[dom] = sorted.slice(-5).reverse();
  }

  // Slow planet Gochar timelines
  const gocharReports: GocharPlanetReport[] = [
    collectGocharReport('Jupiter', days, natalMoon.signIndex, chart.lagna.signIndex, sensitivity),
    collectGocharReport('Saturn', days, natalMoon.signIndex, chart.lagna.signIndex, sensitivity),
    collectGocharReport('Rahu', days, natalMoon.signIndex, chart.lagna.signIndex, sensitivity),
    collectGocharReport('Ketu', days, natalMoon.signIndex, chart.lagna.signIndex, sensitivity),
  ];

  // Dasha transitions within the year
  const dashaTransitions = collectYearDashaTransitions(dasha, days);

  // Domain annual summaries
  const jupRep = gocharReports.find((g) => g.planet === 'Jupiter')!;
  const satRep = gocharReports.find((g) => g.planet === 'Saturn')!;
  const jupMain = [...jupRep.spans].sort((a, b) => b.daysInYear - a.daysInYear)[0];
  const satMain = [...satRep.spans].sort((a, b) => b.daysInYear - a.daysInYear)[0];

  const domainHouses: Record<Exclude<FocusDomain, 'overall'>, number[]> = {
    financial: [2, 11],
    professional: [10, 6],
    health: [1, 6, 8],
    luck: [9, 5],
    romance: [5, 7],
    spirituality: [9, 12, 8],
  };

  const domains: YearDomainSummary[] = LIFE_DOMAIN_ORDER.map((dom) => {
    const meta = DOMAIN_META[dom];
    const avgScore = Math.round(days.reduce((s, d) => s + d.scores[dom], 0) / days.length);
    const sortedMonths = [...months].sort((a, b) => b.avgScores[dom] - a.avgScores[dom]);
    const bestM = sortedMonths[0];
    const quietM = sortedMonths[sortedMonths.length - 1];
    const peakDaysCount = days.filter((d) => d.scores[dom] >= 78).length;
    const cautionDaysCount = days.filter((d) => d.scores[dom] < 42).length;
    const avgConfScore = Math.round(
      days.reduce((s, d) => s + d.confidence[dom].score, 0) / days.length
    );

    const activeHouseLords = domainHouses[dom].map((house) => ({
      house,
      lord: getHouseLord(chart, house),
    }));

    const tone =
      avgScore >= 68
        ? 'broadly supportive'
        : avgScore >= 56
        ? 'balanced with selective peaks'
        : 'measured / patience-oriented';

    const lordNames = activeHouseLords.map((h) => `H${h.house} (${h.lord})`).join(', ');
    let summary = `${meta.label} trends ${tone} (${avgScore}/100 avg), peaking in ${bestM.name} (${bestM.avgScores[dom]}) with a quieter phase in ${quietM.name} (${quietM.avgScores[dom]}). Functional lords: ${lordNames}.`;
    if (dom === 'luck') {
      summary += ` Primary Jupiter Gochar spends ${jupMain.daysInYear} days in ${jupMain.signName} (H${jupMain.houseFromMoon} from Moon).`;
    } else if (dom === 'romance') {
      summary += ` Combines 5th/7th lords with Venus/Jupiter Gochar and classic Muhurta Chintamani Vivaha stars.`;
    } else if (dom === 'spirituality') {
      summary += ` Sacred Sadhana tithis (Ekadashi, Pradosh, Purnima, Amavasya) elevate inner practice even on worldly caution days.`;
    } else if (satMain.specialPhase) {
      summary += ` Note: ${satMain.specialPhase} colors pace this year.`;
    }

    const baseConfFactors = [
      ...sensitivity.notes,
      `Annual mean aggregates ${days.length} daily Panchang/Navatara evaluations + slow Gochar.`,
      'Natal Ashtakavarga points, divisional charts (D9/D10) & individual free will are not included in this single-layer score.',
    ];
    if (dom === 'romance') {
      baseConfFactors.push('Vedic marriage timing (Vivaha) traditionally also consults D9 Navamsa & partner compatibility.');
    }
    if (dom === 'spirituality') {
      baseConfFactors.push('Inner spiritual inclination varies by lineage and personal practice; treat score as reflective rhythm.');
    }

    return {
      domain: dom,
      label: meta.label,
      sanskritTerm: meta.sanskritTerm,
      houseBasis: meta.houseBasis,
      karakas: meta.karakas,
      activeHouseLords,
      avgScore,
      bestMonth: { month: bestM.month, name: bestM.name, score: bestM.avgScores[dom] },
      quietestMonth: { month: quietM.month, name: quietM.name, score: quietM.avgScores[dom] },
      peakDaysCount,
      cautionDaysCount,
      summary,
      confidence: makeConfidence(
        clampScore(avgConfScore - 3, 35, 92), // Annualized synthesis is slightly lower certainty than raw panchang
        days[0].confidence[dom].source,
        baseConfFactors
      ),
    };
  });

  // Sacred Tithi counts
  const sadhanaCounts = {
    ekadashi: days.filter((d) => d.tithiNumber === 11 || d.tithiNumber === 26).length,
    purnima: days.filter((d) => d.tithiNumber === 15).length,
    amavasya: days.filter((d) => d.tithiNumber === 30).length,
    pradosh: days.filter((d) => d.tithiNumber === 13 || d.tithiNumber === 28).length,
    vivahaNakshatraDays: days.filter((d) => d.isVivahaNakshatra).length,
  };

  const avgOverall = Math.round(
    days.reduce((s, d) => s + d.scores.overall, 0) / days.length
  );
  const overallConfScore = Math.round(
    days.reduce((s, d) => s + d.confidence.overall.score, 0) / days.length
  );

  // Confidence-Scored Key Statements
  const statements: YearStatement[] = [];

  // 1. Jupiter Gochar statement
  statements.push({
    id: 'stmt-jupiter',
    category: 'gochar',
    title: `Jupiter (Guru) Gochar — ${jupMain.signName} (H${jupMain.houseFromMoon} from Moon)`,
    statement:
      jupMain.polarity === 'benefic'
        ? `Jupiter occupies a classically favorable Gochar house (H${jupMain.houseFromMoon}) for ${jupMain.daysInYear} days, supporting luck, wealth growth, wisdom, and relationship blessings.`
        : `Jupiter transits H${jupMain.houseFromMoon} from Moon for ${jupMain.daysInYear} days — growth comes more through steady effort, learning, and selective timing than windfalls.`,
    tone: jupMain.polarity === 'benefic' ? 'benefic' : 'neutral',
    confidence: jupRep.confidence,
  });

  // 2. Saturn Gochar / Sade Sati statement
  statements.push({
    id: 'stmt-saturn',
    category: 'gochar',
    title: satMain.specialPhase
      ? `Saturn Phase: ${satMain.specialPhase}`
      : `Saturn (Shani) Gochar — ${satMain.signName} (H${satMain.houseFromMoon} from Moon)`,
    statement: satMain.specialPhase
      ? `Saturn spends ${satMain.daysInYear} days in H${satMain.houseFromMoon} (${satMain.signName}), activating ${satMain.specialPhase}. Classical practice favors discipline, patience, health routines, and avoiding over-leverage.`
      : satMain.polarity === 'benefic'
      ? `Saturn transits the strong Upachaya house H${satMain.houseFromMoon} (${satMain.signName}) for ${satMain.daysInYear} days — classically supportive for durable career gains and steady progress.`
      : `Saturn transits H${satMain.houseFromMoon} (${satMain.signName}) for ${satMain.daysInYear} days — measured pacing and consistent foundations outperform rushed expansion.`,
    tone: satMain.polarity === 'benefic' ? 'benefic' : satMain.polarity === 'challenging' ? 'caution' : 'neutral',
    confidence: satRep.confidence,
  });

  // 3. Running Dasha Transitions statement
  const adChanges = dashaTransitions.filter((t) => t.level === 'AD');
  const midDate = localDateTimeToUtc(`${year}-07-01`, '12:00:00', chart.input.timezone).utcDate;
  const midDasha = resolveDashaAtDate(dasha, midDate);
  statements.push({
    id: 'stmt-dasha',
    category: 'dasha',
    title: `Vimshottari Dasha: ${adChanges.map((a) => a.label.replace(' Antardasha', '')).join(' → ')}`,
    statement:
      adChanges.length > 1
        ? `Your year spans ${adChanges.length} Antardasha phases (${adChanges.map((a) => `${a.label.replace(' Antardasha', '')} till ${a.endDateStr}`).join('; ')}). Exact boundary dates depend subtly on ayanamsha (${chart.ayanamshaLabel}) and year-length convention (365.2425 days).`
        : `The entire year runs under ${midDasha.md?.lord ?? '—'}–${midDasha.ad?.lord ?? '—'}, cycling through ${dashaTransitions.filter((t) => t.level === 'PD').length} Pratyantardasha sub-periods.`,
    tone: 'neutral',
    confidence: makeConfidence(
      83 - (sensitivity.moonNearNakBoundary ? 18 : 0),
      'BPHS Vimshottari Dasha (120-year cycle)',
      [
        ...sensitivity.notes,
        '365.2425 Gregorian vs 360 Savana / 365.25 Julian year length can shift MD/AD boundaries by weeks to months.',
      ]
    ),
  });

  // 4. Romance / Marriage peak statement
  const romDom = domains.find((d) => d.domain === 'romance')!;
  statements.push({
    id: 'stmt-romance',
    category: 'domain',
    title: `Romance & Marriage Peak — ${romDom.bestMonth.name} (${romDom.bestMonth.score}/100)`,
    statement: `Strongest monthly harmony aligns in ${romDom.bestMonth.name}, with ${sadhanaCounts.vivahaNakshatraDays} classic Vivaha-favorable Nakshatra days across ${year}. For marriage decisions, always cross-verify D9 Navamsa, personal Kundali Milan, and local Muhurta.`,
    tone: romDom.avgScore >= 65 ? 'benefic' : 'neutral',
    confidence: romDom.confidence,
  });

  // 5. Spirituality / Sadhana opportunities
  const spDom = domains.find((d) => d.domain === 'spirituality')!;
  statements.push({
    id: 'stmt-spirituality',
    category: 'sacred',
    title: `Sacred Sadhana Calendar — ${sadhanaCounts.ekadashi} Ekadashi · ${sadhanaCounts.purnima} Purnima · ${sadhanaCounts.amavasya} Amavasya`,
    statement: `${year} includes ${sadhanaCounts.ekadashi} Ekadashi, ${sadhanaCounts.pradosh} Pradosh, ${sadhanaCounts.purnima} Purnima, and ${sadhanaCounts.amavasya} Amavasya observances. Spiritual peak rhythm falls in ${spDom.bestMonth.name} (${spDom.bestMonth.score}/100).`,
    tone: 'benefic',
    confidence: makeConfidence(
      90,
      'Surya Siddhanta lunar elongation (Tithi) calculations',
      ['Astronomical Tithi dates are exact for local noon; regional vrat fasting rules (Udaya Tithi vs Dashami-Viddha) may shift observance by 1 day.']
    ),
  });

  // 6. Explicit doubt / caveat statement if any chart sensitivity exists
  if (sensitivity.notes.length > 0) {
    statements.push({
      id: 'stmt-caveat',
      category: 'caveat',
      title: 'Birth-Time & Convention Sensitivity Notice',
      statement: sensitivity.notes.join(' '),
      tone: 'caution',
      confidence: makeConfidence(
        48,
        'Ephemeris boundary & convention check',
        ['Lower confidence flags where small birth-time or school differences materially alter conclusions.']
      ),
    });
  }

  const auditNotes = Array.from(
    new Set([
      ...sensitivity.notes,
      `Ayanamsha: ${chart.ayanamshaLabel} · Nodes: ${chart.input.nodeType === 'true' ? 'True (osculating)' : 'Mean'}.`,
      'Daily Gochar uses Whole-Sign houses from Natal Moon (Phaladeepika Ch. 26); Ashtakavarga & Vedha are excluded.',
      'All numerical 0–100 scores are modern analytical indexes over qualitative classical rules; check Confidence % on every statement.',
    ])
  );

  return {
    year,
    isLeapYear,
    totalDays: days.length,
    days,
    months,
    domains,
    avgOverall,
    overallConfidence: makeConfidence(
      overallConfScore - 3,
      'Navatara, Chandra Bala, Tithi, Vimshottari Dasha & Slow-Planet Gochar',
      auditNotes
    ),
    bestDaysByDomain,
    cautionDaysByDomain,
    gocharReports,
    dashaTransitions,
    sadhanaCounts,
    statements,
    auditNotes,
  };
}
