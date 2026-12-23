import { RASHIS } from './constants';
import { getNaturalRelation } from './matchmaking';
import type { FriendshipRelation, MatchReport } from './matchmaking';
import {
  assessChartSensitivity,
  clampScore,
  getHouseLord,
  makeConfidence,
} from './nakshatraTiming';
import type { ConfidenceAssessment } from './nakshatraTiming';
import { computeNavamsaChart } from './navamsa';
import type { GrahaId, KundaliChart } from './types';

export type CoupleDimensionId = 'romance' | 'finance' | 'health' | 'compatibility';
export type CoupleTone = 'strong' | 'balanced' | 'caution';
export type SubjectStatus = 'agreement' | 'mixed' | 'disagreement';
export type DoshaHolder = 'none' | 'purush' | 'prakriti' | 'both' | 'shared_koota';
export type CrossCancelStatus =
  | 'clear'
  | 'cancelled_by_partner'
  | 'cancelled_classical'
  | 'partially_buffered'
  | 'active';

export interface CoupleDimensionScore {
  id: CoupleDimensionId;
  label: string;
  sanskritTerm: string;
  score: number; // 5..98
  tone: CoupleTone;
  summary: string;
  keyDrivers: string[];
  confidence: ConfidenceAssessment;
}

export interface SubjectDynamicsItem {
  id: string;
  subject: string;
  score: number; // 5..98
  status: SubjectStatus;
  basis: string;
  whyText: string;
  exampleSymptoms: string[];
  guidance: string;
  confidence: ConfidenceAssessment;
}

export interface CrossPartnerDoshaItem {
  id: string;
  name: string;
  holder: DoshaHolder;
  holderLabel: string;
  status: CrossCancelStatus;
  statusLabel: string;
  present: boolean;
  summary: string;
  cancellationDetail: string;
  exampleSymptoms: string[];
  guidance: string;
  confidence: ConfidenceAssessment;
}

export interface CoupleDynamicsReport {
  dimensions: CoupleDimensionScore[];
  subjects: SubjectDynamicsItem[];
  agreements: SubjectDynamicsItem[];
  disagreements: SubjectDynamicsItem[];
  crossDoshas: CrossPartnerDoshaItem[];
  overallNarrative: string;
  romanceHighlights: {
    venusHarmony: string;
    marsVenusSpark: string;
    d9Harmony: string;
    yoniVashyaNote: string;
  };
  auditNotes: string[];
}

function toneFor(score: number): CoupleTone {
  if (score >= 68) return 'strong';
  if (score >= 48) return 'balanced';
  return 'caution';
}

function subjectStatusFor(score: number): SubjectStatus {
  if (score >= 66) return 'agreement';
  if (score >= 46) return 'mixed';
  return 'disagreement';
}

/**
 * Symmetric sign-lord/planet friendship score on a -1..+1 scale.
 */
function pairHarmonyScore(a: GrahaId, b: GrahaId): {
  val: number; // -1..+1
  r1: FriendshipRelation;
  r2: FriendshipRelation;
  label: string;
} {
  if (a === b) return { val: 1, r1: 'friend', r2: 'friend', label: `Same (${a})` };
  const r1 = getNaturalRelation(a, b);
  const r2 = getNaturalRelation(b, a);
  if (r1 === 'friend' && r2 === 'friend') return { val: 0.9, r1, r2, label: `Mutual friends (${a}–${b})` };
  if ((r1 === 'friend' && r2 === 'neutral') || (r1 === 'neutral' && r2 === 'friend')) {
    return { val: 0.5, r1, r2, label: `Supportive (${a}→${r1}, ${b}→${r2})` };
  }
  if (r1 === 'neutral' && r2 === 'neutral') return { val: 0.1, r1, r2, label: `Neutral (${a}–${b})` };
  if ((r1 === 'friend' && r2 === 'enemy') || (r1 === 'enemy' && r2 === 'friend')) {
    return { val: -0.35, r1, r2, label: `Mixed friction (${a}→${r1}, ${b}→${r2})` };
  }
  if ((r1 === 'neutral' && r2 === 'enemy') || (r1 === 'enemy' && r2 === 'neutral')) {
    return { val: -0.65, r1, r2, label: `Strained (${a}→${r1}, ${b}→${r2})` };
  }
  return { val: -1, r1, r2, label: `Mutual enemies (${a}–${b})` };
}

/**
 * Sign-lord relationship between two charts' placed planets (e.g. Purush Venus vs Prakriti Venus).
 */
function placedPlanetSignHarmony(c1: KundaliChart, c2: KundaliChart, id1: GrahaId, id2: GrahaId) {
  const p1 = c1.planets.find((p) => p.id === id1)!;
  const p2 = c2.planets.find((p) => p.id === id2)!;
  const lord1 = RASHIS[p1.signIndex].lord;
  const lord2 = RASHIS[p2.signIndex].lord;
  const h = pairHarmonyScore(lord1, lord2);
  const fwd = ((p2.signIndex - p1.signIndex + 12) % 12) + 1;
  const rev = ((p1.signIndex - p2.signIndex + 12) % 12) + 1;
  const axis = `${Math.min(fwd, rev)} / ${Math.max(fwd, rev)}`;
  const axisAdj =
    axis === '1 / 1' || axis === '5 / 9' || axis === '3 / 11'
      ? 0.25
      : axis === '1 / 7'
      ? 0.3 // Magnetic opposite complement for attraction/partnership
      : axis === '4 / 10'
      ? 0.1
      : axis === '6 / 8'
      ? -0.35
      : axis === '2 / 12'
      ? -0.2
      : 0;
  return {
    p1,
    p2,
    lord1,
    lord2,
    axis,
    score01: Math.max(-1, Math.min(1, h.val * 0.75 + axisAdj)),
    label: h.label,
    detail: `${RASHIS[p1.signIndex].name} (${lord1}) ↔ ${RASHIS[p2.signIndex].name} (${lord2}), ${axis} axis`,
  };
}

function isTrineOrSameOrOpp(signA: number, signB: number): boolean {
  const d = (signB - signA + 12) % 12;
  return d === 0 || d === 4 || d === 6 || d === 8; // 1st, 5th, 7th, 9th
}

function marsIntrinsicSofteners(chart: KundaliChart): { soft: boolean; reasons: string[] } {
  const mars = chart.planets.find((p) => p.id === 'Mars')!;
  const jup = chart.planets.find((p) => p.id === 'Jupiter')!;
  const reasons: string[] = [];
  if (mars.dignity === 'Exalted' || mars.dignity === 'Own Sign' || mars.dignity === 'Moolatrikona') {
    reasons.push(`Mars is strong in ${mars.signName} (${mars.dignity})`);
  }
  const jupDiff = (mars.signIndex - jup.signIndex + 12) % 12;
  if (jupDiff === 0 || jupDiff === 4 || jupDiff === 6 || jupDiff === 8) {
    reasons.push(`Jupiter in H${jup.house} aspects/joins Mars`);
  }
  return { soft: reasons.length > 0, reasons };
}

function partnerBalancesManglik(manglikChart: KundaliChart, otherChart: KundaliChart): string | null {
  const mars = manglikChart.planets.find((p) => p.id === 'Mars')!;
  const sensitiveHouses = new Set([1, 4, 7, 8, 12]);
  const otherSat = otherChart.planets.find((p) => p.id === 'Saturn')!;
  const otherRahu = otherChart.planets.find((p) => p.id === 'Rahu')!;
  const otherKetu = otherChart.planets.find((p) => p.id === 'Ketu')!;

  if (sensitiveHouses.has(otherSat.house) && otherSat.house === mars.house) {
    return `Other partner's Saturn occupies the matching house (H${otherSat.house}) — classical Parihara balancing Kuja intensity.`;
  }
  if (sensitiveHouses.has(otherSat.house)) {
    return `Other partner has Saturn in sensitive house H${otherSat.house} (1/4/7/8/12) — traditionally reduces single-side Manglik imbalance.`;
  }
  if (sensitiveHouses.has(otherRahu.house) && otherRahu.house === mars.house) {
    return `Other partner's Rahu sits in the matching house (H${otherRahu.house}) — recognized in some lineages as a partial Kuja counter-balance.`;
  }
  if (sensitiveHouses.has(otherKetu.house) && otherKetu.house === mars.house) {
    return `Other partner's Ketu sits in the matching house (H${otherKetu.house}) — partial classical counter-balance.`;
  }
  return null;
}

function checkNatalConj(chart: KundaliChart, a: GrahaId, b: GrahaId): { present: boolean; signIndex: number; house: number } {
  const pa = chart.planets.find((p) => p.id === a)!;
  const pb = chart.planets.find((p) => p.id === b)!;
  return { present: pa.signIndex === pb.signIndex, signIndex: pa.signIndex, house: pa.house };
}

function partnerBeneficBlessesSign(otherChart: KundaliChart, targetSign: number): string | null {
  const jup = otherChart.planets.find((p) => p.id === 'Jupiter')!;
  const ven = otherChart.planets.find((p) => p.id === 'Venus')!;
  if (isTrineOrSameOrOpp(jup.signIndex, targetSign)) {
    return `Other partner's Jupiter (${jup.signName}) joins/trines/opposes ${RASHIS[targetSign].name}, cushioning emotional weight.`;
  }
  if (ven.signIndex === targetSign || (ven.signIndex + 6) % 12 === targetSign) {
    return `Other partner's Venus (${ven.signName}) connects with ${RASHIS[targetSign].name}, softening interpersonal tension.`;
  }
  return null;
}

/**
 * Analyzes couple-specific Romance, Finance, Health, Compatibility,
 * Agreement vs Disagreement subjects, Cross-Partner Dosha Cancellations,
 * and concrete observable symptom examples for Purush & Prakriti.
 * Always assumes report.partner1 = Purush and report.partner2 = Prakriti.
 */
export function computeCoupleDynamics(report: MatchReport): CoupleDynamicsReport {
  const purush = report.partner1;
  const prakriti = report.partner2;
  const d9P = computeNavamsaChart(purush).chart;
  const d9Pr = computeNavamsaChart(prakriti).chart;

  const sensP = assessChartSensitivity(purush);
  const sensPr = assessChartSensitivity(prakriti);
  const anyLagnaCusp = sensP.lagnaNearCusp || sensPr.lagnaNearCusp;
  const anyMoonBoundary = sensP.moonNearNakBoundary || sensPr.moonNearNakBoundary;
  const cuspPenalty = (anyLagnaCusp ? 12 : 0) + (anyMoonBoundary ? 14 : 0);

  const kootaById = Object.fromEntries(report.kootas.map((k) => [k.id, k]));
  const yoniPts = kootaById.yoni?.points ?? 0;
  const vashyaPts = kootaById.vashya?.points ?? 0;
  const taraPts = kootaById.tara?.points ?? 0;
  const maitriPts = kootaById.maitri?.points ?? 0;
  const ganaPts = kootaById.gana?.points ?? 0;
  const bhakootPts = kootaById.bhakoot?.points ?? 0;
  const nadiPts = kootaById.nadi?.points ?? 0;
  const varnaPts = kootaById.varna?.points ?? 0;

  // Cross-chart planet comparisons (D1)
  const venVen = placedPlanetSignHarmony(purush, prakriti, 'Venus', 'Venus');
  const pVenPrMar = placedPlanetSignHarmony(purush, prakriti, 'Venus', 'Mars');
  const pMarPrVen = placedPlanetSignHarmony(purush, prakriti, 'Mars', 'Venus');
  const pMoonPrVen = placedPlanetSignHarmony(purush, prakriti, 'Moon', 'Venus');
  const pVenPrMoon = placedPlanetSignHarmony(purush, prakriti, 'Venus', 'Moon');
  const moonMoon = placedPlanetSignHarmony(purush, prakriti, 'Moon', 'Moon');
  const sunSun = placedPlanetSignHarmony(purush, prakriti, 'Sun', 'Sun');
  const marsMars = placedPlanetSignHarmony(purush, prakriti, 'Mars', 'Mars');
  const mercMerc = placedPlanetSignHarmony(purush, prakriti, 'Mercury', 'Mercury');
  const jupJup = placedPlanetSignHarmony(purush, prakriti, 'Jupiter', 'Jupiter');
  const satSat = placedPlanetSignHarmony(purush, prakriti, 'Saturn', 'Saturn');

  // Functional House Lords (Whole Sign from Lagna)
  const l1 = pairHarmonyScore(getHouseLord(purush, 1), getHouseLord(prakriti, 1));
  const l2 = pairHarmonyScore(getHouseLord(purush, 2), getHouseLord(prakriti, 2));
  const l4 = pairHarmonyScore(getHouseLord(purush, 4), getHouseLord(prakriti, 4));
  const l5 = pairHarmonyScore(getHouseLord(purush, 5), getHouseLord(prakriti, 5));
  const l7 = pairHarmonyScore(getHouseLord(purush, 7), getHouseLord(prakriti, 7));
  const l9 = pairHarmonyScore(getHouseLord(purush, 9), getHouseLord(prakriti, 9));
  const l11 = pairHarmonyScore(getHouseLord(purush, 11), getHouseLord(prakriti, 11));

  // D9 Navamsa Romance & Marriage Core (Venus & 7th Lord in D9)
  const d9Ven = placedPlanetSignHarmony(d9P, d9Pr, 'Venus', 'Venus');
  const d9L7 = pairHarmonyScore(getHouseLord(d9P, 7), getHouseLord(d9Pr, 7));

  const bhakootCheck = report.doshas.find((d) => d.id === 'bhakoot')!;
  const nadiCheck = report.doshas.find((d) => d.id === 'nadi')!;
  const manglikCheck = report.doshas.find((d) => d.id === 'manglik')!;
  const is212 = bhakootCheck.detail.includes('2/12');
  const is68 = bhakootCheck.detail.includes('6/8');

  // 1. ROMANCE & CHEMISTRY SCORE
  const marsVenAvg = (pVenPrMar.score01 + pMarPrVen.score01) / 2;
  const moonVenAvg = (pMoonPrVen.score01 + pVenPrMoon.score01) / 2;
  const romanceScore = clampScore(
    52 +
      venVen.score01 * 14 +
      marsVenAvg * 11 +
      moonVenAvg * 9 +
      d9Ven.score01 * 9 +
      d9L7.val * 6 +
      l5.val * 7 +
      l7.val * 6 +
      (yoniPts - 2) * 4.5 +
      (vashyaPts - 1) * 3.5
  );

  // 2. FINANCE & PROSPERITY SCORE
  const financeScore = clampScore(
    54 +
      l2.val * 12 +
      l11.val * 12 +
      jupJup.score01 * 11 +
      mercMerc.score01 * 7 +
      satSat.score01 * 6 +
      (is212 ? (bhakootCheck.cancelled ? -4 : -13) : bhakootPts === 7 ? 7 : -3) +
      (varnaPts === 1 ? 3 : -2)
  );

  // 3. HEALTH & VITALITY BALANCE
  const healthScore = clampScore(
    56 +
      (nadiCheck.present ? (nadiCheck.cancelled ? -4 : -16) : 12) +
      (taraPts - 1.5) * 5 +
      l1.val * 10 +
      sunSun.score01 * 7 +
      moonMoon.score01 * 8 +
      (manglikCheck.present && !manglikCheck.cancelled ? -6 : manglikCheck.cancelled ? 2 : 4)
  );

  // 4. OVERALL COMPATIBILITY & UNDERSTANDING
  const compatScore = clampScore(
    50 +
      (maitriPts - 2.5) * 5 +
      (ganaPts - 3) * 3.8 +
      (bhakootPts === 7 ? 9 : bhakootCheck.cancelled ? 2 : -10) +
      l1.val * 9 +
      l7.val * 9 +
      mercMerc.score01 * 8 +
      jupJup.score01 * 8 +
      moonMoon.score01 * 6
  );

  const sharedAuditNotes: string[] = [];
  if (anyLagnaCusp) {
    sharedAuditNotes.push('At least one partner has Lagna within 1.5° of a sign cusp — functional house lords (2nd/5th/7th/11th) & D9 Navamsa are birth-time sensitive.');
  }
  if (anyMoonBoundary) {
    sharedAuditNotes.push('At least one partner has Moon within 0.5° of a Nakshatra boundary — verify birth time for exact Nadi, Gana, Yoni & Tara.');
  }
  if (purush.input.nodeType === 'true' || prakriti.input.nodeType === 'true') {
    sharedAuditNotes.push('Using True (osculating) lunar nodes; some traditional matching tables prefer Mean nodes.');
  }

  const dimensions: CoupleDimensionScore[] = [
    {
      id: 'romance',
      label: 'Romance & Chemistry',
      sanskritTerm: 'Prema & Shukra Yoga',
      score: romanceScore,
      tone: toneFor(romanceScore),
      summary:
        romanceScore >= 68
          ? 'Strong natural affection, emotional warmth, and romantic pull across D1 & D9 Venus alignments.'
          : romanceScore >= 48
          ? 'Balanced romance — affection deepens steadily through intentional time and appreciation.'
          : 'Contrasting romantic expressions — open conversation about love languages prevents misunderstandings.',
      keyDrivers: [
        `Venus–Venus: ${venVen.detail}`,
        `Mars–Venus cross-pull: ${pVenPrMar.axis} & ${pMarPrVen.axis} axes`,
        `D9 Navamsa Venus: ${d9Ven.detail}`,
        `Yoni ${yoniPts}/4 · Vashya ${vashyaPts}/2 · 5th Lord: ${l5.label}`,
      ],
      confidence: makeConfidence(
        78 - cuspPenalty,
        'D1/D9 Venus & Mars synastry, 5th/7th lords, Yoni & Vashya Kootas',
        [
          ...sharedAuditNotes,
          'Classical Jyotish emphasizes D9 Navamsa for enduring marital affection; modern chemistry scoring is a synthesis.',
        ]
      ),
    },
    {
      id: 'finance',
      label: 'Finance & Prosperity',
      sanskritTerm: 'Dhana & Labha Samanya',
      score: financeScore,
      tone: toneFor(financeScore),
      summary:
        financeScore >= 68
          ? 'Supportive money mindset — aligned instincts around saving, investing, and building wealth together.'
          : financeScore >= 48
          ? 'Workable finances — agreeing on joint vs personal budgets smooths occasional differences.'
          : 'Divergent financial habits — intentional budgeting and clear spending boundaries are strongly advised.',
      keyDrivers: [
        `2nd Lord (Savings): ${l2.label}`,
        `11th Lord (Gains): ${l11.label}`,
        `Jupiter–Jupiter: ${jupJup.label}`,
        is212 ? `Bhakoot 2/12 axis (${bhakootCheck.cancelled ? 'mitigated' : 'active wealth-drain caution'})` : `Bhakoot ${bhakootPts}/7`,
      ],
      confidence: makeConfidence(
        74 - cuspPenalty,
        '2nd/11th house lords, Jupiter/Mercury/Saturn friendship & Bhakoot axis',
        [
          ...sharedAuditNotes,
          'Real-world wealth outcomes also depend heavily on running Dashas and career timing.',
        ]
      ),
    },
    {
      id: 'health',
      label: 'Health & Vitality',
      sanskritTerm: 'Arogya & Nadi Balance',
      score: healthScore,
      tone: toneFor(healthScore),
      summary:
        healthScore >= 68
          ? 'Complementary constitution and vitality rhythms support steady household well-being.'
          : healthScore >= 48
          ? 'Balanced energy — mindful rest and mutual wellness habits keep stamina resilient.'
          : 'Shared constitutional or stress sensitivities detected — prioritize sleep, preventive care & gentle pacing.',
      keyDrivers: [
        `Nadi Koota: ${nadiPts}/8 (${nadiCheck.summary})`,
        `Tara (Dina): ${taraPts}/3`,
        `Lagna Lord: ${l1.label} · Sun–Sun: ${sunSun.label}`,
        `Manglik balance: ${manglikCheck.summary}`,
      ],
      confidence: makeConfidence(
        72 - (anyMoonBoundary ? 18 : 0) - (anyLagnaCusp ? 8 : 0),
        'Nadi Koota (Vata/Pitta/Kapha), Tara, Lagna/Sun/Moon & Kuja balance',
        [
          ...sharedAuditNotes,
          'Astrological Nadi reflects traditional constitutional pairing — not medical diagnosis or genetic testing.',
        ]
      ),
    },
    {
      id: 'compatibility',
      label: 'Overall Compatibility',
      sanskritTerm: 'Samyojana & Maitri',
      score: compatScore,
      tone: toneFor(compatScore),
      summary:
        compatScore >= 68
          ? 'Strong core friendship, mental harmony, and aligned life direction.'
          : compatScore >= 48
          ? 'Good foundation in several areas alongside specific subjects needing conscious compromise.'
          : 'Distinct worldviews and conflict tempos — requires strong mutual empathy and honest alignment.',
      keyDrivers: [
        `Graha Maitri: ${maitriPts}/5 · Gana: ${ganaPts}/6`,
        `Lagna Lord: ${l1.label} · 7th Lord: ${l7.label}`,
        `Mercury (Talk): ${mercMerc.label}`,
        `Jupiter (Values): ${jupJup.label}`,
      ],
      confidence: makeConfidence(
        80 - cuspPenalty,
        'Ashtakoota (Graha Maitri, Gana, Bhakoot) + Lagna/7th/Mercury/Jupiter cross-lords',
        sharedAuditNotes
      ),
    },
  ];

  // Subject-by-Subject Agreement vs Disagreement Map
  const romSubjScore = clampScore(52 + venVen.score01 * 18 + marsVenAvg * 14 + (yoniPts - 2) * 5 + d9Ven.score01 * 10);
  const moneySubjScore = clampScore(54 + l2.val * 14 + l11.val * 12 + jupJup.score01 * 10 + (is212 && !bhakootCheck.cancelled ? -18 : 4));
  const commSubjScore = clampScore(52 + mercMerc.score01 * 22 + (maitriPts - 2.5) * 6 + l1.val * 6);
  const tempSubjScore = clampScore(52 + (ganaPts - 3) * 7 + marsMars.score01 * 12 + sunSun.score01 * 8);
  const homeSubjScore = clampScore(52 + moonMoon.score01 * 16 + l4.val * 14 + (is68 && !bhakootCheck.cancelled ? -14 : bhakootPts === 7 ? 8 : 0));
  const valuesSubjScore = clampScore(52 + jupJup.score01 * 18 + l9.val * 14 + (varnaPts === 1 ? 6 : -6));
  const dutySubjScore = clampScore(52 + satSat.score01 * 18 + l7.val * 14 + d9L7.val * 10);

  const subjects: SubjectDynamicsItem[] = [
    {
      id: 'subj-romance',
      subject: 'Romance & Intimacy',
      score: romSubjScore,
      status: subjectStatusFor(romSubjScore),
      basis: `Venus (${venVen.detail}) · Mars–Venus (${pVenPrMar.axis}/${pMarPrVen.axis}) · Yoni ${yoniPts}/4`,
      whyText:
        romSubjScore >= 66
          ? 'Natural warmth in giving and receiving affection; complementary romantic pacing.'
          : romSubjScore >= 46
          ? 'Affection is present, though one partner may express love practically while the other seeks romance.'
          : 'Contrasting romantic cues and intimacy rhythms can cause silent disappointment if unspoken.',
      exampleSymptoms:
        romSubjScore < 66
          ? [
              'One partner feels affection is shown through action/care while the other craves verbal reassurance or playful romance.',
              'Mismatched timing for closeness or personal space, especially after busy workdays.',
              'Small unvoiced expectations around anniversaries, gestures, or emotional warmth.',
            ]
          : ['Easy affection, playful chemistry, and strong recovery after minor misunderstandings.'],
      guidance: 'Schedule unhurried quality time and explicitly ask how each partner prefers to feel cherished.',
      confidence: makeConfidence(77 - cuspPenalty, 'Venus/Mars synastry, D9 Venus & Yoni Koota', sharedAuditNotes),
    },
    {
      id: 'subj-money',
      subject: 'Money & Financial Decisions',
      score: moneySubjScore,
      status: subjectStatusFor(moneySubjScore),
      basis: `2nd Lord (${l2.label}) · 11th Lord (${l11.label}) · Jupiter (${jupJup.label})${is212 ? ' · Bhakoot 2/12' : ''}`,
      whyText:
        moneySubjScore >= 66
          ? 'Aligned comfort with saving, spending, and long-term wealth goals.'
          : moneySubjScore >= 46
          ? 'Generally cooperative, with occasional debates over risk appetite or lifestyle spending.'
          : 'Strong contrast between saving vs spending instincts or attitudes toward financial risk.',
      exampleSymptoms:
        moneySubjScore < 66
          ? [
              'Debates over "save aggressively for security" vs "enjoy experiences and lifestyle now."',
              'Surprise tension around unplanned purchases, lending money to relatives, or big investments.',
              'Feeling judged over spending priorities or transparency about accounts.',
            ]
          : ['Shared comfort with budgeting, investment discipline, and long-term planning.'],
      guidance: 'Maintain a clear 3-bucket setup (Shared Bills, Joint Goals, No-Questions Personal Allowance).',
      confidence: makeConfidence(75 - cuspPenalty, '2nd/11th lords, Jupiter & Bhakoot 2/12 axis', sharedAuditNotes),
    },
    {
      id: 'subj-comm',
      subject: 'Communication & Logic',
      score: commSubjScore,
      status: subjectStatusFor(commSubjScore),
      basis: `Mercury (${mercMerc.detail}) · Graha Maitri ${maitriPts}/5`,
      whyText:
        commSubjScore >= 66
          ? 'Quick mutual understanding; thoughts and humor translate easily.'
          : commSubjScore >= 46
          ? 'Works well on calm topics; sensitive discussions need slightly slower listening.'
          : 'Different reasoning styles — misunderstandings can escalate rapidly over tone or wording.',
      exampleSymptoms:
        commSubjScore < 66
          ? [
              'Misinterpreting brief texts or blunt phrasing as criticism or coldness.',
              'One partner wanting to "fix the problem logically" while the other simply wants to be heard emotionally.',
              'Circular arguments where both think they said the same thing differently.',
            ]
          : ['Open dialogue, constructive debates, and shared problem-solving clarity.'],
      guidance: 'Mirror back what you heard ("So what matters most to you is…") before offering advice.',
      confidence: makeConfidence(78 - (anyMoonBoundary ? 10 : 0), 'Mercury–Mercury friendship & Graha Maitri', sharedAuditNotes),
    },
    {
      id: 'subj-temp',
      subject: 'Conflict Style & Temperament',
      score: tempSubjScore,
      status: subjectStatusFor(tempSubjScore),
      basis: `Gana ${ganaPts}/6 · Mars (${marsMars.label}) · Sun (${sunSun.label})`,
      whyText:
        tempSubjScore >= 66
          ? 'Compatible daily energy, assertiveness, and conflict-resolution tempo.'
          : tempSubjScore >= 46
          ? 'Moderate differences in how quickly anger rises or cools during disagreements.'
          : 'Sharp disagreement potential in how each handles pressure, ego, and confrontation.',
      exampleSymptoms:
        tempSubjScore < 66
          ? [
              'One partner prefers confronting issues immediately & bluntly while the other withdraws or avoids tension.',
              'Ego flare-ups over "who takes charge" or who gets the final word during stressful decisions.',
              'Small logistical irritations turning into disproportionate debates about respect.',
            ]
          : ['Balanced assertiveness, mutual respect, and fast de-escalation after friction.'],
      guidance: 'Agree on a 20-minute cool-off rule during heated moments and return to resolve without score-keeping.',
      confidence: makeConfidence(76 - (anyMoonBoundary ? 12 : 0), 'Gana Koota, Mars–Mars & Sun–Sun Naisargika Maitri', sharedAuditNotes),
    },
    {
      id: 'subj-home',
      subject: 'Emotions & Daily Home Life',
      score: homeSubjScore,
      status: subjectStatusFor(homeSubjScore),
      basis: `Moon (${moonMoon.detail}) · 4th Lord (${l4.label})${is68 ? ' · Bhakoot 6/8' : ''}`,
      whyText:
        homeSubjScore >= 66
          ? 'Comfortable emotional sanctuary; shared instincts about home rhythm and comfort.'
          : homeSubjScore >= 46
          ? 'Solid home base with occasional differences in tidiness, noise, or social energy.'
          : 'Different emotional recharge needs — risk of feeling unseen during tough weeks.',
      exampleSymptoms:
        homeSubjScore < 66
          ? [
              'Mismatched recharge habits (one needs quiet solitude at home; the other wants guests, chatter, or activity).',
              'Feeling emotionally "out of sync" during demanding work or family weeks (classic 6/8 Moon pattern).',
              'Accumulated tiny resentments around chores, sleep timings, or daily routines.',
            ]
          : ['Peaceful home rhythm, intuitive emotional support, and steady daily comfort.'],
      guidance: 'Hold a brief weekly check-in on energy levels, chores, and weekend rest expectations.',
      confidence: makeConfidence(77 - cuspPenalty, 'Moon–Moon axis, 4th lord & Bhakoot 6/8', sharedAuditNotes),
    },
    {
      id: 'subj-values',
      subject: 'Values, Family & Beliefs',
      score: valuesSubjScore,
      status: subjectStatusFor(valuesSubjScore),
      basis: `Jupiter (${jupJup.detail}) · 9th Lord (${l9.label}) · Varna ${varnaPts}/1`,
      whyText:
        valuesSubjScore >= 66
          ? 'Shared moral compass, outlook on growth, traditions, and parenting values.'
          : valuesSubjScore >= 46
          ? 'Respectful coexistence with modest differences in tradition vs modern flexibility.'
          : 'Noticeable philosophical differences regarding duty, elders, spirituality, or life goals.',
      exampleSymptoms:
        valuesSubjScore < 66
          ? [
              'Disagreements on how closely to follow family traditions, festivals, or elders’ advice.',
              'One partner prioritizing idealism/principle while the other favors pragmatic flexibility.',
              'Differing visions of "success," relocation, or long-term lifestyle priorities.',
            ]
          : ['Mutual respect for shared dharma, family warmth, and aligned life philosophy.'],
      guidance: 'Define shared non-negotiable values early and grant freedom on non-essential preferences.',
      confidence: makeConfidence(76 - cuspPenalty, 'Jupiter–Jupiter, 9th Bhagya lord & Varna', sharedAuditNotes),
    },
    {
      id: 'subj-duty',
      subject: 'Commitment & Responsibility',
      score: dutySubjScore,
      status: subjectStatusFor(dutySubjScore),
      basis: `Saturn (${satSat.label}) · 7th Lord (${l7.label}) · D9 7th Lord (${d9L7.label})`,
      whyText:
        dutySubjScore >= 66
          ? 'Strong endurance and reliability; mutual follow-through on long-term promises.'
          : dutySubjScore >= 46
          ? 'Dependable core with occasional friction over deadlines, structure, or perfectionism.'
          : 'Different pacing around responsibility, patience, and handling long-term pressure.',
      exampleSymptoms:
        dutySubjScore < 66
          ? [
              'One partner carrying mental load/planning while the other prefers spontaneous play-by-ear action.',
              'Friction when life gets heavy — feeling "all duty, little joy" or overwhelmed by expectations.',
              'Resentment over uneven follow-through on long-term commitments.',
            ]
          : ['Steady loyalty, resilient teamwork during hard years, and clear accountability.'],
      guidance: 'Explicitly divide ownership of major responsibilities instead of assuming expectations.',
      confidence: makeConfidence(75 - cuspPenalty, 'Saturn–Saturn, D1/D9 7th lords', sharedAuditNotes),
    },
  ];

  const agreements = subjects.filter((s) => s.status === 'agreement');
  const disagreements = subjects.filter((s) => s.status === 'disagreement');

  // Cross-Partner Dosha & Cancellation Matrix
  const crossDoshas: CrossPartnerDoshaItem[] = [];

  // A. Manglik (Kuja) Dosha with Cross-Partner Parihara
  const p1M = report.manglik.partner1.isManglikLagna;
  const p2M = report.manglik.partner2.isManglikLagna;
  const p1Soft = p1M ? marsIntrinsicSofteners(purush) : { soft: false, reasons: [] };
  const p2Soft = p2M ? marsIntrinsicSofteners(prakriti) : { soft: false, reasons: [] };
  const p1PartnerBal = p1M && !p2M ? partnerBalancesManglik(purush, prakriti) : null;
  const p2PartnerBal = p2M && !p1M ? partnerBalancesManglik(prakriti, purush) : null;

  let manglikStatus: CrossCancelStatus = 'clear';
  let manglikHolder: DoshaHolder = 'none';
  let manglikHolderLabel = 'Neither';
  let manglikCancelDetail = 'Mars is outside Houses 1, 2, 4, 7, 8, and 12 from Lagna in both charts.';
  if (p1M && p2M) {
    manglikStatus = 'cancelled_by_partner';
    manglikHolder = 'both';
    manglikHolderLabel = 'Both Purush & Prakriti';
    manglikCancelDetail = 'Classical mutual cancellation: both carry Kuja Dosha, balancing Mars energy between partners.';
  } else if (p1M || p2M) {
    manglikHolder = p1M ? 'purush' : 'prakriti';
    manglikHolderLabel = p1M ? 'Purush Only' : 'Prakriti Only';
    const partnerBal = p1PartnerBal ?? p2PartnerBal;
    const selfSoft = p1M ? p1Soft : p2Soft;
    if (partnerBal) {
      manglikStatus = 'cancelled_by_partner';
      manglikCancelDetail = partnerBal;
    } else if (selfSoft.soft) {
      manglikStatus = 'cancelled_classical';
      manglikCancelDetail = `Softened inside the holder's chart: ${selfSoft.reasons.join(' · ')}.`;
    } else {
      manglikStatus = 'active';
      manglikCancelDetail = 'No matching Mars/Saturn/Node Parihara found in the other chart — review D9 Navamsa & Jupiter aspects.';
    }
  }
  crossDoshas.push({
    id: 'cd-manglik',
    name: 'Manglik (Kuja) Dosha',
    holder: manglikHolder,
    holderLabel: manglikHolderLabel,
    status: manglikStatus,
    statusLabel:
      manglikStatus === 'clear'
        ? 'Not Present'
        : manglikStatus === 'cancelled_by_partner'
        ? 'Cancelled by Partner'
        : manglikStatus === 'cancelled_classical'
        ? 'Softened / Mitigated'
        : 'Active',
    present: p1M || p2M,
    summary: `Purush Mars H${report.manglik.partner1.marsHouseLagna}${p1M ? ' (Manglik)' : ''} · Prakriti Mars H${report.manglik.partner2.marsHouseLagna}${p2M ? ' (Manglik)' : ''}.`,
    cancellationDetail: manglikCancelDetail,
    exampleSymptoms:
      manglikStatus === 'active' || manglikStatus === 'cancelled_classical'
        ? [
            'Sudden flare-ups or impatience over minor household decisions or travel logistics.',
            'One partner pushing forward assertively while the other feels pressured or defensive.',
            'Heightened sensitivity around in-laws, personal autonomy, or sharing authority.',
          ]
        : ['Balanced assertiveness — neither partner carries uncountered Kuja imbalance.'],
    guidance:
      manglikStatus === 'active'
        ? 'Pause reactive arguments, channel Mars energy into shared fitness/goals, and verify D9 7th house.'
        : 'No major Kuja intervention needed beyond healthy anger-cooling habits.',
    confidence: makeConfidence(
      (manglikStatus === 'cancelled_by_partner' && !(p1M && p2M) ? 68 : 82) - cuspPenalty,
      'BPHS / Muhurta Chintamani Kuja Dosha & cross-partner Saturn/Node Parihara',
      [
        ...sharedAuditNotes,
        ...(manglikStatus === 'cancelled_by_partner' && !(p1M && p2M)
          ? ['Lineages vary on whether Saturn/Rahu/Ketu in matching houses fully cancels or partially buffers Manglik.']
          : []),
      ]
    ),
  });

  // B. Nadi Dosha
  crossDoshas.push({
    id: 'cd-nadi',
    name: 'Nadi Dosha',
    holder: nadiCheck.present ? 'shared_koota' : 'none',
    holderLabel: nadiCheck.present ? 'Shared Nakshatra Group' : 'None',
    status: !nadiCheck.present
      ? 'clear'
      : nadiCheck.cancelled
      ? 'cancelled_classical'
      : l1.val >= 0.5 && jupJup.score01 >= 0.4
      ? 'partially_buffered'
      : 'active',
    statusLabel: !nadiCheck.present
      ? 'Not Present'
      : nadiCheck.cancelled
      ? 'Cancelled (Exception)'
      : l1.val >= 0.5 && jupJup.score01 >= 0.4
      ? 'Partially Buffered'
      : 'Active',
    present: nadiCheck.present,
    summary: nadiCheck.detail,
    cancellationDetail: !nadiCheck.present
      ? 'Different Nadis provide natural Ayurvedic (Vata/Pitta/Kapha) complementarity.'
      : nadiCheck.cancelled
      ? `Classical Nadi Bhanga applies (${nadiCheck.detail}).`
      : l1.val >= 0.5 && jupJup.score01 >= 0.4
      ? 'No strict Nadi Bhanga, though strong Lagna-lord & Jupiter harmony soften practical stress.'
      : 'No classical Nadi Bhanga exception met — evaluate Jupiter, D9 & medical/health readiness.',
    exampleSymptoms:
      nadiCheck.present && !nadiCheck.cancelled
        ? [
            'Mirroring stress, burnout, or fatigue at the same time instead of one partner naturally anchoring the other.',
            'Similar constitutional tendencies (e.g., both over-stimulated/restless or both low-energy under pressure).',
            'Traditional caution advises standard premarital health screening when planning family/vitality.',
          ]
        : ['Complementary physical/energy rhythms help balance busy or stressful seasons.'],
    guidance: 'Prioritize regular medical check-ups, balanced sleep/diet routines, and alternating rest support.',
    confidence: makeConfidence(
      76 - (anyMoonBoundary ? 18 : 0),
      'Ashtakoota Nadi Koota & classical Nadi Bhanga exceptions',
      [
        ...sharedAuditNotes,
        'Nadi reflects classical Ayurvedic pairing, not clinical genetic risk.',
      ]
    ),
  });

  // C. Bhakoot Dosha
  crossDoshas.push({
    id: 'cd-bhakoot',
    name: 'Bhakoot Dosha',
    holder: bhakootCheck.present ? 'shared_koota' : 'none',
    holderLabel: bhakootCheck.present ? 'Shared Moon Axis' : 'None',
    status: !bhakootCheck.present
      ? 'clear'
      : bhakootCheck.cancelled
      ? 'cancelled_by_partner'
      : maitriPts >= 3
      ? 'partially_buffered'
      : 'active',
    statusLabel: !bhakootCheck.present
      ? 'Not Present'
      : bhakootCheck.cancelled
      ? 'Cancelled by Moon Lords'
      : maitriPts >= 3
      ? 'Partially Buffered'
      : 'Active',
    present: bhakootCheck.present,
    summary: bhakootCheck.detail,
    cancellationDetail: !bhakootCheck.present
      ? 'Harmonious Moon-sign axis supports emotional and financial flow.'
      : bhakootCheck.cancelled
      ? 'Moon-sign lords are identical or mutual natural friends — classical Bhakoot cancellation.'
      : maitriPts >= 3
      ? `Decent Graha Maitri (${maitriPts}/5) cushions emotional friction even without full cancellation.`
      : 'Uncancelled sensitive Moon axis — intentional money & communication rules matter.',
    exampleSymptoms:
      bhakootCheck.present && !bhakootCheck.cancelled
        ? is212
          ? [
              'Mismatched spending vs saving instincts (classic 2/12 Dwidwadash pattern).',
              'Unexpected joint expenses or friction over supporting extended family financially.',
            ]
          : is68
          ? [
              'Recurring "speaking past each other" emotionally during stressful periods (classic 6/8 Shadashtaka pattern).',
              'Both partners putting in effort yet still feeling misunderstood or unappreciated.',
            ]
          : [
              'Philosophical differences over life direction, family expectations, or timing (5/9 Navapancham pattern).',
            ]
        : ['Emotional pacing and financial expectations generally reinforce each other.'],
    guidance: 'Set transparent monthly money habits and avoid making major emotional conclusions during fatigue.',
    confidence: makeConfidence(79 - (anyMoonBoundary ? 12 : 0), 'Ashtakoota Bhakoot & Graha Maitri cancellation rule', sharedAuditNotes),
  });

  // D. Gana & Yoni Flags
  if (ganaPts <= 1) {
    const buffered = report.totalPoints >= 24 || maitriPts >= 4 || l1.val >= 0.5;
    crossDoshas.push({
      id: 'cd-gana',
      name: 'Gana Temperament Mismatch',
      holder: 'shared_koota',
      holderLabel: 'Shared Nakshatra Temperament',
      status: buffered ? 'partially_buffered' : 'active',
      statusLabel: buffered ? 'Buffered by Friendship' : 'Active',
      present: true,
      summary: `Purush: ${kootaById.gana?.partner1Value} · Prakriti: ${kootaById.gana?.partner2Value} (${ganaPts}/6).`,
      cancellationDetail: buffered
        ? 'Strong Graha Maitri, Lagna-lord harmony, or high total score softens day-to-day temperament differences.'
        : 'Distinct temperaments with limited neutralizing support in Graha Maitri.',
      exampleSymptoms: [
        'One partner reacts softly seeking reassurance while the other confronts issues bluntly and independently.',
        'Friction over social pace, spontaneity vs routine, or tone of humor.',
      ],
      guidance: 'Treat differing temperament as complementary strengths rather than personal slights.',
      confidence: makeConfidence(74 - (anyMoonBoundary ? 12 : 0), 'Ashtakoota Gana Koota', sharedAuditNotes),
    });
  }

  if (yoniPts === 0) {
    const buffered = venVen.score01 >= 0.4 || marsVenAvg >= 0.4;
    crossDoshas.push({
      id: 'cd-yoni',
      name: 'Yoni Vairam (Instinctive Friction)',
      holder: 'shared_koota',
      holderLabel: 'Shared Nakshatra Yoni',
      status: buffered ? 'partially_buffered' : 'active',
      statusLabel: buffered ? 'Buffered by Venus/Mars' : 'Active',
      present: true,
      summary: `${kootaById.yoni?.partner1Value} ↔ ${kootaById.yoni?.partner2Value} (0/4).`,
      cancellationDetail: buffered
        ? 'Cross-chart Venus/Mars affinity noticeably cushions classical Yoni friction.'
        : 'Direct enemy Yoni pairing without strong Venus/Mars counterbalance.',
      exampleSymptoms: [
        'Different instinctive needs for physical closeness, pace, or personal boundaries.',
        'Small lifestyle or comfort-zone irritations feeling amplified when stressed.',
      ],
      guidance: 'Build trust around honest, pressure-free preferences and mutual comfort.',
      confidence: makeConfidence(68 - (anyMoonBoundary ? 14 : 0), 'Ashtakoota Yoni Vairam table & Venus/Mars synastry', [
        ...sharedAuditNotes,
        'Modern astrologers weigh Venus/Mars/D9 harmony more heavily than animal Yoni alone.',
      ]),
    });
  }

  // E. Cross-Partner Natal Stress Buffering (Vish Yoga: Saturn+Moon, Shani-Mangal: Saturn+Mars)
  const vishP = checkNatalConj(purush, 'Saturn', 'Moon');
  const vishPr = checkNatalConj(prakriti, 'Saturn', 'Moon');
  if (vishP.present || vishPr.present) {
    const holder: DoshaHolder = vishP.present && vishPr.present ? 'both' : vishP.present ? 'purush' : 'prakriti';
    const holderLabel = holder === 'both' ? 'Both Partners' : holder === 'purush' ? 'Purush Only' : 'Prakriti Only';
    const pBuf = vishP.present ? partnerBeneficBlessesSign(prakriti, vishP.signIndex) : null;
    const prBuf = vishPr.present ? partnerBeneficBlessesSign(purush, vishPr.signIndex) : null;
    const bufText = pBuf ?? prBuf;
    crossDoshas.push({
      id: 'cd-vish',
      name: 'Saturn–Moon (Vish) Cross-Balance',
      holder,
      holderLabel,
      status: bufText ? 'cancelled_by_partner' : 'partially_buffered',
      statusLabel: bufText ? 'Cushioned by Partner' : 'Needs Emotional Care',
      present: true,
      summary: `${holderLabel} carries natal Saturn–Moon conjunction (heavier emotional self-criticism/reserve).`,
      cancellationDetail:
        bufText ??
        'No direct Jupiter/Venus sign-aspect from the other chart; steady reassurance & warmth help actively.',
      exampleSymptoms: [
        'One partner withdrawing quietly or assuming the worst during silences or delays.',
        'Carrying guilt or emotional heaviness long after a disagreement has ended.',
      ],
      guidance: 'Reassure explicitly rather than leaving tense conversations unresolved overnight.',
      confidence: makeConfidence(69, 'Cross-chart natal conjunction + partner Jupiter/Venus blessing check', [
        'Cross-chart planetary buffering is an interpretive synthesis used in relationship Jyotish.',
      ]),
    });
  }

  const smP = checkNatalConj(purush, 'Saturn', 'Mars');
  const smPr = checkNatalConj(prakriti, 'Saturn', 'Mars');
  if (smP.present || smPr.present) {
    const holder: DoshaHolder = smP.present && smPr.present ? 'both' : smP.present ? 'purush' : 'prakriti';
    const holderLabel = holder === 'both' ? 'Both Partners' : holder === 'purush' ? 'Purush Only' : 'Prakriti Only';
    const pBuf = smP.present ? partnerBeneficBlessesSign(prakriti, smP.signIndex) : null;
    const prBuf = smPr.present ? partnerBeneficBlessesSign(purush, smPr.signIndex) : null;
    const bufText = pBuf ?? prBuf;
    crossDoshas.push({
      id: 'cd-shani-mangal',
      name: 'Saturn–Mars Pressure Cross-Balance',
      holder,
      holderLabel,
      status: bufText ? 'cancelled_by_partner' : 'partially_buffered',
      statusLabel: bufText ? 'Cushioned by Partner' : 'Watch Pacing Friction',
      present: true,
      summary: `${holderLabel} has natal Saturn–Mars conjunction (internal push-pull between drive and restraint).`,
      cancellationDetail:
        bufText ??
        'Partner does not directly aspect this sign with Jupiter/Venus; patience with alternating bursts of urgency helps.',
      exampleSymptoms: [
        'Alternating between bottling frustration and sudden intense pushback.',
        'High expectations around perfection, speed, and work discipline spilling into home life.',
      ],
      guidance: 'Encourage healthy physical outlets and celebrate gradual progress instead of all-or-nothing standards.',
      confidence: makeConfidence(66, 'Cross-chart Saturn–Mars conjunction + partner benefic buffering', [
        'Cross-chart buffering is interpretive; verify degree closeness & D9 separation.',
      ]),
    });
  }

  const topAgreements = agreements.map((a) => a.subject);
  const topDisagreements = disagreements.map((d) => d.subject);
  const overallNarrative =
    topAgreements.length > 0 && topDisagreements.length > 0
      ? `Strong natural alignment shows in ${topAgreements.slice(0, 3).join(', ')}, while ${topDisagreements.slice(0, 3).join(', ')} show notable planetary friction requiring conscious agreements.`
      : topAgreements.length > 0
      ? `Purush and Prakriti align well across ${topAgreements.slice(0, 4).join(', ')} with manageable friction elsewhere.`
      : topDisagreements.length > 0
      ? `Several areas (${topDisagreements.slice(0, 3).join(', ')}) carry planetary tension — clear expectations and mutual patience are key.`
      : 'Compatibility is balanced across most life subjects without extreme highs or severe planetary clashes.';

  return {
    dimensions,
    subjects,
    agreements,
    disagreements,
    crossDoshas,
    overallNarrative,
    romanceHighlights: {
      venusHarmony: `Venus–Venus: ${venVen.detail} (${venVen.label})`,
      marsVenusSpark: `Purush Ve ↔ Prakriti Ma: ${pVenPrMar.axis} · Purush Ma ↔ Prakriti Ve: ${pMarPrVen.axis}`,
      d9Harmony: `D9 Navamsa Venus: ${d9Ven.detail} · D9 7th Lord: ${d9L7.label}`,
      yoniVashyaNote: `Yoni ${yoniPts}/4 (${kootaById.yoni?.partner1Value} ↔ ${kootaById.yoni?.partner2Value}) · Vashya ${vashyaPts}/2`,
    },
    auditNotes: Array.from(
      new Set([
        ...sharedAuditNotes,
        'Example symptoms illustrate traditional behavioral tendencies — never fixed destinies.',
        'Cross-partner scores combine D1/D9 lords, Naisargika Maitri, and Ashtakoota Kootas; always pair with real-life communication.',
      ])
    ),
  };
}
