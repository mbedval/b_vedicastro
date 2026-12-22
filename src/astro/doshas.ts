import knowledgeRaw from '../data/doshaKnowledge.generated.json';
import { evaluateDoshaDashaTiming } from './dasha';
import type { VimshottariTimeline } from './dasha';
import type { MatchReport } from './matchmaking';
import { areSeparatedInD9 } from './navamsa';
import type { NavamsaChartResult } from './navamsa';
import type { GrahaId, GrahaPosition, KundaliChart } from './types';

export type DoshaScope = 'natal' | 'match' | 'both';
export type DoshaSeverity = 'low' | 'moderate' | 'high';
export type EffectiveDoshaState = 'clear' | 'cancelled' | 'partial' | 'active';
export type RemedyType =
  | 'mantra'
  | 'puja'
  | 'charity'
  | 'lifestyle'
  | 'fasting'
  | 'gemstone_note';

export interface DoshaImpactEntry {
  domain: string;
  text: string;
}

export interface DoshaCancellationEntry {
  ruleTitle: string;
  ruleDetail: string;
}

export interface DoshaRemedyEntry {
  type: RemedyType;
  title: string;
  description: string;
  timing: string | null;
  mantraText: string | null;
  cautionNote: string | null;
}

export interface DoshaSourceEntry {
  textName: string;
  referenceNote: string;
}

export interface DoshaKnowledgeEntry {
  id: string;
  name: string;
  sanskritName: string;
  scope: DoshaScope;
  category: string;
  severityDefault: DoshaSeverity;
  primaryPlanets: GrahaId[];
  shortSummary: string;
  formationRule: string;
  classicalContext: string;
  modernPerspective: string;
  lifeAreas: string[];
  impacts: DoshaImpactEntry[];
  cancellations: DoshaCancellationEntry[];
  remedies: DoshaRemedyEntry[];
  sources: DoshaSourceEntry[];
}

export interface KaalSarpVariant {
  rahuHouse: number;
  ketuHouse: number;
  name: string;
  focus: string;
}

interface DoshaKnowledgeBundle {
  version: string;
  kaalSarpVariants: KaalSarpVariant[];
  doshas: DoshaKnowledgeEntry[];
}

const KNOWLEDGE = knowledgeRaw as DoshaKnowledgeBundle;

export const DOSHA_KNOWLEDGE_VERSION = KNOWLEDGE.version;

export const DOSHA_BY_ID: Record<string, DoshaKnowledgeEntry> = Object.fromEntries(
  KNOWLEDGE.doshas.map((entry) => [entry.id, entry])
);

export const ALL_DOSHA_ENTRIES: readonly DoshaKnowledgeEntry[] = KNOWLEDGE.doshas;

export const KAAL_SARP_VARIANTS: readonly KaalSarpVariant[] = KNOWLEDGE.kaalSarpVariants;

export interface DetectedDosha {
  id: string;
  knowledge: DoshaKnowledgeEntry;
  present: boolean;
  cancelled: boolean;
  effectiveState: EffectiveDoshaState;
  statusLabel: string;
  conclusionHeadline: string;
  conclusionBody: string;
  actionHint: string;
  detectedReason: string;
  triggers: string[];
  cancellationMatches: string[];
  variantLabel?: string;
  orbDeg?: number;
  /** True when the D1 conjunction pair separates into different signs in D9 Navamsa */
  d9Protected?: boolean;
  /** Active Vimshottari Dasha trigger state for this dosha */
  timingState?: 'triggered' | 'sub_period' | 'quiet';
  timingLabel?: string;
  timingDetail?: string;
  /** Planets that actually formed this dosha in the specific chart */
  involvedPlanets?: GrahaId[];
}

export interface OverallDoshaSummary {
  tone: 'clear' | 'manageable' | 'review';
  headline: string;
  body: string;
  activeNames: string[];
  partialNames: string[];
  cancelledNames: string[];
  clearCount: number;
  triggeredNowCount: number;
  d9ProtectedCount: number;
}

export interface CombustionSummary {
  id: GrahaId;
  separationDeg: number;
}

export interface NatalDoshaReport {
  detected: DetectedDosha[];
  activeCount: number;
  partialCount: number;
  cancelledCount: number;
  mitigatedCount: number;
  clear: DetectedDosha[];
  all: DetectedDosha[];
  d9ProtectedCount: number;
  triggeredNowCount: number;
  combustPlanets: CombustionSummary[];
  summary: OverallDoshaSummary;
}

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

function getPlanet(chart: KundaliChart, id: GrahaId): GrahaPosition {
  return chart.planets.find((p) => p.id === id)!;
}

function houseDiff(fromSign: number, toSign: number): number {
  return ((toSign - fromSign + 12) % 12) + 1;
}

function angularSeparation(aDeg: number, bDeg: number): number {
  const diff = Math.abs(aDeg - bDeg) % 360;
  return diff > 180 ? 360 - diff : diff;
}

function jupiterAspectsOrJoins(jupiterSign: number, targetSign: number): boolean {
  const dist = houseDiff(jupiterSign, targetSign);
  return dist === 1 || dist === 5 || dist === 7 || dist === 9;
}

function planetAspectsOrJoins(planet: GrahaPosition, targetSign: number): boolean {
  const d = houseDiff(planet.signIndex, targetSign);
  if (d === 1 || d === 7) return true;
  if (planet.id === 'Mars' && (d === 4 || d === 8)) return true;
  if (planet.id === 'Jupiter' && (d === 5 || d === 9)) return true;
  if (planet.id === 'Saturn' && (d === 3 || d === 10)) return true;
  return false;
}

function isKendraHouse(house: number): boolean {
  return house === 1 || house === 4 || house === 7 || house === 10;
}

function stateLabel(state: EffectiveDoshaState): string {
  switch (state) {
    case 'clear':
      return 'Not Present';
    case 'cancelled':
      return 'Cancelled';
    case 'partial':
      return 'Partial / Mild';
    case 'active':
      return 'Fully Active';
  }
}

export function buildOverallDoshaSummary(
  items: DetectedDosha[],
  context: 'natal' | 'match'
): OverallDoshaSummary {
  const active = items.filter((d) => d.effectiveState === 'active');
  const partial = items.filter((d) => d.effectiveState === 'partial');
  const cancelled = items.filter((d) => d.effectiveState === 'cancelled');
  const clearCount = items.filter((d) => d.effectiveState === 'clear').length;
  const triggeredNowCount = items.filter(
    (d) =>
      d.present &&
      d.effectiveState !== 'cancelled' &&
      d.timingState === 'triggered'
  ).length;
  const d9ProtectedCount = items.filter((d) => d.present && d.d9Protected).length;

  const activeNames = active.map((d) => d.knowledge.name);
  const partialNames = partial.map((d) => d.knowledge.name);
  const cancelledNames = cancelled.map((d) => d.knowledge.name);

  if (active.length === 0 && partial.length === 0) {
    return {
      tone: 'clear',
      headline:
        cancelled.length > 0
          ? `All triggered doshas are cancelled — overall ${context === 'match' ? 'match' : 'chart'} looks clear.`
          : `No active doshas found — ${context === 'match' ? 'match' : 'chart'} looks clear.`,
      body:
        cancelled.length > 0
          ? `${cancelledNames.join(', ')} ${cancelled.length === 1 ? 'was' : 'were'} technically triggered, but classical cancellation (Bhanga) rules neutralize ${cancelled.length === 1 ? 'it' : 'them'} here. You do not need to worry about these.`
          : `None of the ${items.length} evaluated classical doshas are triggered here. No dosha-specific remedies are needed.`,
      activeNames,
      partialNames,
      cancelledNames,
      clearCount,
      triggeredNowCount,
      d9ProtectedCount,
    };
  }

  if (active.length === 0 && partial.length > 0) {
    return {
      tone: 'manageable',
      headline: `No fully active dosha — ${partial.length} partial/mild factor${partial.length === 1 ? '' : 's'} to be aware of.`,
      body: `${partialNames.join(', ')} ${partial.length === 1 ? 'is' : 'are'} softened by supporting placements in this ${context === 'match' ? 'match' : 'chart'}${
        cancelled.length > 0 ? `, while ${cancelledNames.join(', ')} ${cancelled.length === 1 ? 'is' : 'are'} cancelled` : ''
      }.${
        triggeredNowCount > 0
          ? ` Right now, ${triggeredNowCount} of these ${triggeredNowCount === 1 ? 'is' : 'are'} touched by your running Mahadasha–Antardasha.`
          : ''
      }`,
      activeNames,
      partialNames,
      cancelledNames,
      clearCount,
      triggeredNowCount,
      d9ProtectedCount,
    };
  }

  const highSeverityActive = active.some((d) => d.knowledge.severityDefault === 'high');
  return {
    tone: 'review',
    headline: `${active.length} fully active dosha${active.length === 1 ? '' : 's'} deserve${active.length === 1 ? 's' : ''} attention${
      partial.length > 0 ? ` (${partial.length} partial/mild)` : ''
    }${cancelled.length > 0 ? ` · ${cancelled.length} cancelled` : ''}.`,
    body: `Focus mainly on: ${activeNames.join(', ')}.${
      triggeredNowCount > 0
        ? ` In your current Vimshottari period, ${triggeredNowCount} non-cancelled dosha${triggeredNowCount === 1 ? ' is' : 's are'} Triggered Now.`
        : ''
    }${
      cancelled.length > 0
        ? ` Note that ${cancelledNames.join(', ')} ${cancelled.length === 1 ? 'is' : 'are'} already cancelled/neutralized here.`
        : ''
    }${
      highSeverityActive && context === 'match'
        ? ' Because a higher-weight matchmaking dosha is uncancelled, review the remedies below and consider a full Navamsa (D9) check with a qualified Jyotishi.'
        : ' Open each active card below to see practical remedies and context.'
    }`,
    activeNames,
    partialNames,
    cancelledNames,
    clearCount,
    triggeredNowCount,
    d9ProtectedCount,
  };
}

function finalizeDosha(params: {
  knowledge: DoshaKnowledgeEntry;
  present: boolean;
  effectiveState: EffectiveDoshaState;
  detectedReason: string;
  triggers: string[];
  cancellationMatches: string[];
  conclusionHeadline: string;
  conclusionBody: string;
  actionHint: string;
  variantLabel?: string;
  orbDeg?: number;
  d9Protected?: boolean;
  involvedPlanets?: GrahaId[];
  dasha?: VimshottariTimeline;
}): DetectedDosha {
  const planets = params.involvedPlanets ?? params.knowledge.primaryPlanets;
  const timing =
    params.present && params.dasha
      ? evaluateDoshaDashaTiming(planets, params.dasha)
      : undefined;

  return {
    id: params.knowledge.id,
    knowledge: params.knowledge,
    present: params.present,
    cancelled: params.effectiveState === 'cancelled' || params.effectiveState === 'partial',
    effectiveState: params.effectiveState,
    statusLabel: stateLabel(params.effectiveState),
    conclusionHeadline: params.conclusionHeadline,
    conclusionBody: params.conclusionBody,
    actionHint: params.actionHint,
    detectedReason: params.detectedReason,
    triggers: params.triggers,
    cancellationMatches: params.cancellationMatches,
    variantLabel: params.variantLabel,
    orbDeg: params.orbDeg,
    d9Protected: params.d9Protected,
    involvedPlanets: planets,
    timingState: timing?.state,
    timingLabel: timing?.label,
    timingDetail: timing?.detail,
  };
}

function isMarsSoftened(chart: KundaliChart): {
  strongCancel: boolean;
  softeners: string[];
} {
  const mars = getPlanet(chart, 'Mars');
  const jupiter = getPlanet(chart, 'Jupiter');
  const softeners: string[] = [];
  const ownOrExalted =
    mars.signName === 'Aries' || mars.signName === 'Scorpio' || mars.signName === 'Capricorn';
  if (mars.signName === 'Aries' || mars.signName === 'Scorpio') {
    softeners.push(`Mars is in its own sign (${mars.signName}).`);
  } else if (mars.signName === 'Capricorn') {
    softeners.push('Mars is exalted in Capricorn.');
  } else if (mars.signName === 'Leo' || mars.signName === 'Aquarius') {
    softeners.push(`Mars in ${mars.signName} is treated as a traditional softening exception.`);
  }
  const jupHelps = jupiterAspectsOrJoins(jupiter.signIndex, mars.signIndex);
  if (jupHelps) {
    softeners.push('Benefic Jupiter aspects or joins Mars.');
  }
  return { strongCancel: ownOrExalted && jupHelps, softeners };
}

const MANGLIK_HOUSES = new Set([1, 2, 4, 7, 8, 12]);
const CLASSICAL_SEVEN: readonly GrahaId[] = [
  'Sun',
  'Moon',
  'Mars',
  'Mercury',
  'Jupiter',
  'Venus',
  'Saturn',
];
const NON_LUMINARY_CLASSICAL: readonly GrahaId[] = [
  'Mars',
  'Mercury',
  'Jupiter',
  'Venus',
  'Saturn',
];
const NATURAL_MALEFICS = new Set<GrahaId>(['Sun', 'Mars', 'Saturn', 'Rahu', 'Ketu']);
const NATURAL_BENEFICS = new Set<GrahaId>(['Jupiter', 'Venus', 'Mercury']);
const GANDMOOL_NAKSHATRAS = new Set([
  'Ashwini',
  'Ashlesha',
  'Magha',
  'Jyeshtha',
  'Mula',
  'Revati',
]);
const GANDANTA_KEYS = new Set([
  'Ashwini:1',
  'Ashlesha:4',
  'Magha:1',
  'Jyeshtha:4',
  'Mula:1',
  'Revati:4',
]);

export interface AnalyzeNatalOptions {
  navamsa?: NavamsaChartResult;
  dasha?: VimshottariTimeline;
}

/* -------------------------------------------------------------------------- */
/* Natal Kundali Dosha Evaluation (15 classical checks)                       */
/* -------------------------------------------------------------------------- */

export function analyzeNatalDoshas(
  chart: KundaliChart,
  options?: AnalyzeNatalOptions
): NatalDoshaReport {
  const navamsa = options?.navamsa;
  const dasha = options?.dasha;

  const sun = getPlanet(chart, 'Sun');
  const moon = getPlanet(chart, 'Moon');
  const mars = getPlanet(chart, 'Mars');
  const mercury = getPlanet(chart, 'Mercury');
  const jupiter = getPlanet(chart, 'Jupiter');
  const venus = getPlanet(chart, 'Venus');
  const saturn = getPlanet(chart, 'Saturn');
  const rahu = getPlanet(chart, 'Rahu');
  const ketu = getPlanet(chart, 'Ketu');

  const results: DetectedDosha[] = [];

  const checkD9Pair = (a: GrahaId, b: GrahaId): { separated: boolean; note?: string } => {
    if (!navamsa) return { separated: false };
    if (areSeparatedInD9(navamsa, a, b)) {
      return {
        separated: true,
        note: `D9 Navamsa separation: ${a} (${navamsa.d9SignNameByGraha[a]}) vs ${b} (${navamsa.d9SignNameByGraha[b]}).`,
      };
    }
    return { separated: false };
  };

  // 1. Manglik (Kuja) Dosha
  {
    const k = DOSHA_BY_ID.manglik;
    const hLagna = mars.house;
    const hMoon = houseDiff(moon.signIndex, mars.signIndex);
    const hVenus = houseDiff(venus.signIndex, mars.signIndex);
    const present = MANGLIK_HOUSES.has(hLagna);
    const triggers: string[] = [];
    if (present) triggers.push(`Mars in H${hLagna} from Lagna (${mars.signName})`);
    if (MANGLIK_HOUSES.has(hMoon)) triggers.push(`Mars in H${hMoon} from Moon`);
    if (MANGLIK_HOUSES.has(hVenus)) triggers.push(`Mars in H${hVenus} from Venus`);

    const { strongCancel, softeners } = present
      ? isMarsSoftened(chart)
      : { strongCancel: false, softeners: [] };

    const effectiveState: EffectiveDoshaState = !present
      ? 'clear'
      : strongCancel
      ? 'cancelled'
      : softeners.length > 0 || hLagna === 2
      ? 'partial'
      : 'active';

    results.push(
      finalizeDosha({
        knowledge: k,
        present,
        effectiveState,
        involvedPlanets: ['Mars'],
        dasha,
        detectedReason: present
          ? `Mars occupies House ${hLagna} from Lagna (${mars.signName} ${mars.dmsInSign.short}).`
          : `Mars occupies House ${hLagna} from Lagna — outside the Manglik houses (1, 2, 4, 7, 8, 12).`,
        triggers,
        cancellationMatches: softeners,
        conclusionHeadline: !present
          ? 'Not Manglik from Lagna.'
          : effectiveState === 'cancelled'
          ? 'Manglik is effectively cancelled in this chart.'
          : effectiveState === 'partial'
          ? 'Partial / mild Manglik — softened in this chart.'
          : 'Active Manglik Dosha from Lagna.',
        conclusionBody: !present
          ? `Mars sits in House ${hLagna}, so Kuja Dosha is not triggered from Lagna.`
          : effectiveState === 'cancelled'
          ? `Mars is technically in H${hLagna}, but strong dignity and Jupiter's supportive influence neutralize harsher effects.`
          : effectiveState === 'partial'
          ? softeners.length > 0
            ? `Mars sits in H${hLagna}, but ${softeners.join(' ')} This noticeably reduces marital friction.`
            : `Mars sits in H2 (${mars.signName}), which many traditions treat as milder than H7/H8 Manglik.`
          : `Mars sits unsoftened in H${hLagna} (${mars.signName}). During matching, check whether the other chart also carries Manglik (mutual cancellation).`,
        actionHint: !present || effectiveState === 'cancelled'
          ? 'No special remedy required.'
          : 'Check mutual Manglik balance during matching and consider Tuesday prayers if desired.',
      })
    );
  }

  // 2. Kaal Sarp Dosha
  {
    const k = DOSHA_BY_ID.kaal_sarp;
    const rLon = rahu.siderealLongitude;
    let inFirstHalf = 0;
    let inSecondHalf = 0;
    for (const id of CLASSICAL_SEVEN) {
      const p = getPlanet(chart, id);
      const delta = (p.siderealLongitude - rLon + 360) % 360;
      if (delta > 0 && delta < 180) inFirstHalf += 1;
      else if (delta > 180 && delta < 360) inSecondHalf += 1;
    }
    const present = inFirstHalf === 7 || inSecondHalf === 7;
    const variant = KAAL_SARP_VARIANTS.find((v) => v.rahuHouse === rahu.house);
    const cancellations: string[] = [];
    if (present) {
      const kendraStrong = CLASSICAL_SEVEN.some((id) => {
        const p = getPlanet(chart, id);
        return isKendraHouse(p.house) && (p.dignity === 'Exalted' || p.dignity === 'Own Sign');
      });
      if (kendraStrong) {
        cancellations.push('Exalted or own-sign planet(s) occupy a Kendra (H1, H4, H7, H10), stabilizing the chart.');
      }
    }
    const effectiveState: EffectiveDoshaState = !present
      ? 'clear'
      : cancellations.length > 0
      ? 'partial'
      : 'active';

    results.push(
      finalizeDosha({
        knowledge: k,
        present,
        effectiveState,
        involvedPlanets: ['Rahu', 'Ketu'],
        dasha,
        variantLabel: present && variant ? `${variant.name} Kaal Sarp (H${variant.rahuHouse}–H${variant.ketuHouse})` : undefined,
        detectedReason: present && variant
          ? `All 7 classical planets lie strictly between Rahu (H${rahu.house}) and Ketu (H${ketu.house}) — ${variant.name} type (${variant.focus}).`
          : `Planets are distributed on both sides of the Rahu–Ketu axis (${inFirstHalf} on one side, ${inSecondHalf} on the other).`,
        triggers: present ? [`Rahu in H${rahu.house} (${rahu.signName}), Ketu in H${ketu.house} (${ketu.signName})`] : [],
        cancellationMatches: cancellations,
        conclusionHeadline: !present
          ? 'No Kaal Sarp Dosha.'
          : effectiveState === 'partial'
          ? 'Kaal Sarp is present, softened by strong Kendra support.'
          : `Full ${variant?.name ?? ''} Kaal Sarp is active.`,
        conclusionBody: !present
          ? 'Because planets appear on both sides of the Rahu–Ketu axis, strict Kaal Sarp does not apply here.'
          : `All 7 classical planets sit on one side of Rahu (H${rahu.house})–Ketu (H${ketu.house}), focusing effort around ${variant?.focus.toLowerCase() ?? 'this axis'}.`,
        actionHint: !present ? 'No remedy required.' : 'Stay grounded during Rahu/Ketu periods and consider calm Monday Shiva prayers.',
      })
    );
  }

  // 3. Pitra Dosha
  {
    const k = DOSHA_BY_ID.pitra;
    const ninthHouse = chart.houses[8];
    const ninthLord = getPlanet(chart, ninthHouse.signLord);
    const triggers: string[] = [];
    const involved = new Set<GrahaId>();

    if (sun.signIndex === rahu.signIndex) {
      triggers.push(`Sun conjunct Rahu in ${sun.signName} (H${sun.house})`);
      involved.add('Sun');
      involved.add('Rahu');
    }
    if (sun.signIndex === ketu.signIndex) {
      triggers.push(`Sun conjunct Ketu in ${sun.signName} (H${sun.house})`);
      involved.add('Sun');
      involved.add('Ketu');
    }
    if (sun.signIndex === saturn.signIndex) {
      triggers.push(`Sun conjunct Saturn in ${sun.signName} (H${sun.house})`);
      involved.add('Sun');
      involved.add('Saturn');
    }
    if (rahu.house === 9 || ketu.house === 9) {
      const nodeId: GrahaId = rahu.house === 9 ? 'Rahu' : 'Ketu';
      triggers.push(`${nodeId} occupies the 9th house`);
      involved.add(nodeId);
      involved.add(ninthLord.id);
    }
    if (ninthLord.signIndex === rahu.signIndex || ninthLord.signIndex === ketu.signIndex) {
      const nodeId: GrahaId = ninthLord.signIndex === rahu.signIndex ? 'Rahu' : 'Ketu';
      triggers.push(`9th lord (${ninthLord.id}) conjunct ${nodeId} in ${ninthLord.signName}`);
      involved.add(ninthLord.id);
      involved.add(nodeId);
    }

    const present = triggers.length > 0;
    const cancellations: string[] = [];
    if (present && jupiterAspectsOrJoins(jupiter.signIndex, ninthHouse.signIndex)) {
      cancellations.push('Benefic Jupiter aspects or occupies the 9th house.');
    }
    if (present && jupiterAspectsOrJoins(jupiter.signIndex, sun.signIndex)) {
      cancellations.push('Benefic Jupiter aspects or joins the Sun.');
    }
    const effectiveState: EffectiveDoshaState = !present
      ? 'clear'
      : cancellations.length > 0
      ? 'partial'
      : 'active';

    results.push(
      finalizeDosha({
        knowledge: k,
        present,
        effectiveState,
        involvedPlanets: Array.from(involved),
        dasha,
        detectedReason: present
          ? triggers.join(' · ')
          : 'No major Sun/9th-house affliction from Rahu, Ketu, or Saturn detected.',
        triggers,
        cancellationMatches: cancellations,
        conclusionHeadline: !present
          ? 'No Pitra Dosha detected.'
          : effectiveState === 'partial'
          ? 'Pitra Dosha indicators are softened by Jupiter.'
          : 'Active Pitra Dosha indicator found.',
        conclusionBody: !present
          ? 'The Sun and 9th house/lord are free of nodal or Saturn conjunctions here.'
          : effectiveState === 'partial'
          ? `Lineage/9th-house indicators are triggered, and Jupiter's supportive influence softens delays and friction.`
          : `Sun or 9th-house indicators align with Rahu/Ketu/Saturn (${triggers[0]}), inviting gratitude and ancestral remembrance practices.`,
        actionHint: !present ? 'No remedy required.' : 'Simple Tarpan/remembrance on Amavasya or Pitru Paksha and kindness to elders are traditional practices.',
      })
    );
  }

  // 4. Guru Chandal Dosha (Jupiter + Rahu/Ketu)
  {
    const k = DOSHA_BY_ID.guru_chandal;
    const withRahu = jupiter.signIndex === rahu.signIndex;
    const withKetu = jupiter.signIndex === ketu.signIndex;
    const present = withRahu || withKetu;
    const node = withRahu ? rahu : ketu;
    const orb = present ? angularSeparation(jupiter.siderealLongitude, node.siderealLongitude) : undefined;
    const d9 = present ? checkD9Pair('Jupiter', node.id) : { separated: false };
    const cancellations: string[] = [];
    if (present) {
      if (jupiter.dignity === 'Exalted' || jupiter.dignity === 'Own Sign') {
        cancellations.push(`Jupiter is strong (${jupiter.dignity}) in ${jupiter.signName}.`);
      }
      if (orb !== undefined && orb > 12) {
        cancellations.push(`Wide degree separation (${orb.toFixed(1)}°) weakens strict conjunction.`);
      }
      if (d9.separated && d9.note) cancellations.push(d9.note);
    }
    // Tight orb (< 10°) stays Active even if D9 separates, noting D9 protection; wide/dignified softens to Partial
    const effectiveState: EffectiveDoshaState = !present
      ? 'clear'
      : jupiter.dignity === 'Exalted' || jupiter.dignity === 'Own Sign' || (orb !== undefined && orb > 12)
      ? 'partial'
      : 'active';

    results.push(
      finalizeDosha({
        knowledge: k,
        present,
        effectiveState,
        orbDeg: orb,
        d9Protected: d9.separated,
        involvedPlanets: ['Jupiter', node.id],
        dasha,
        detectedReason: present
          ? `Jupiter conjunct ${node.id} in ${jupiter.signName} (H${jupiter.house}), separation ${orb!.toFixed(1)}°.`: 'Jupiter is not conjunct Rahu or Ketu.',
        triggers: present ? [`Jupiter + ${node.id} in ${jupiter.signName} (H${jupiter.house})`] : [],
        cancellationMatches: cancellations,
        conclusionHeadline: !present
          ? 'No Guru Chandal Dosha.'
          : d9.separated && effectiveState === 'active'
          ? 'Active Guru Chandal (partially cushioned by D9 separation).'
          : effectiveState === 'partial'
          ? 'Mild / partial Guru Chandal — reduced intensity.'
          : 'Active Guru Chandal conjunction.',
        conclusionBody: !present
          ? 'Jupiter does not share a sign with Rahu or Ketu.'
          : d9.separated
          ? `Jupiter and ${node.id} are ${orb!.toFixed(1)}° apart in D1 (${jupiter.signName}), but they separate in D9 Navamsa — softening longer-term impact while keeping judgment worth watching.`
          : `Jupiter and ${node.id} are paired (${orb!.toFixed(1)}° apart) in ${jupiter.signName}, emphasizing careful judgment on mentors and big financial decisions.`,
        actionHint: !present ? 'No remedy required.' : 'Keep decisions grounded with trusted mentors and optional Thursday Jupiter prayers.',
      })
    );
  }

  // 5. Grahan Dosha (Sun/Moon + Rahu/Ketu)
  {
    const k = DOSHA_BY_ID.grahan;
    const triggers: string[] = [];
    const involved = new Set<GrahaId>();
    let tightestOrb: number | undefined;
    let d9Sep = false;
    const cancellations: string[] = [];

    const checkLuminary = (lum: GrahaPosition, node: GrahaPosition, label: string) => {
      if (lum.signIndex === node.signIndex) {
        const orb = angularSeparation(lum.siderealLongitude, node.siderealLongitude);
        if (tightestOrb === undefined || orb < tightestOrb) tightestOrb = orb;
        triggers.push(`${label} (${lum.id} + ${node.id} in ${lum.signName}, H${lum.house}, orb ${orb.toFixed(1)}°)`);
        involved.add(lum.id);
        involved.add(node.id);
        const d9 = checkD9Pair(lum.id, node.id);
        if (d9.separated && d9.note) {
          d9Sep = true;
          cancellations.push(d9.note);
        }
      }
    };
    checkLuminary(sun, rahu, 'Surya Grahan');
    checkLuminary(sun, ketu, 'Surya Grahan');
    checkLuminary(moon, rahu, 'Chandra Grahan');
    checkLuminary(moon, ketu, 'Chandra Grahan');

    const present = triggers.length > 0;
    if (present && tightestOrb !== undefined && tightestOrb > 10) {
      cancellations.push(`Separation (${tightestOrb.toFixed(1)}°) is wider than a tight 10° eclipse orb.`);
    }
    if (present && (sun.signIndex === rahu.signIndex || sun.signIndex === ketu.signIndex) && jupiterAspectsOrJoins(jupiter.signIndex, sun.signIndex)) {
      cancellations.push('Jupiter supports the Sun by aspect or conjunction.');
    }
    if (present && (moon.signIndex === rahu.signIndex || moon.signIndex === ketu.signIndex) && jupiterAspectsOrJoins(jupiter.signIndex, moon.signIndex)) {
      cancellations.push('Jupiter supports the Moon by aspect or conjunction.');
    }
    const effectiveState: EffectiveDoshaState = !present
      ? 'clear'
      : cancellations.length > 0
      ? 'partial'
      : 'active';

    results.push(
      finalizeDosha({
        knowledge: k,
        present,
        effectiveState,
        orbDeg: tightestOrb,
        d9Protected: d9Sep,
        involvedPlanets: Array.from(involved),
        dasha,
        detectedReason: present ? triggers.join(' · ') : 'Neither Sun nor Moon shares a sign with Rahu or Ketu.',
        triggers,
        cancellationMatches: cancellations,
        conclusionHeadline: !present
          ? 'No Grahan Dosha.'
          : effectiveState === 'partial'
          ? 'Mild / partial Grahan influence.'
          : 'Active Grahan (eclipse-orb) conjunction.',
        conclusionBody: !present
          ? 'Both Sun and Moon are clear of Rahu and Ketu signs.'
          : effectiveState === 'partial'
          ? `A luminary shares a sign with the nodes, but ${cancellations[0]}`
          : `Tight conjunction (${tightestOrb!.toFixed(1)}°) amplifies sensitivity or self-doubt around the affected luminary.`,
        actionHint: !present ? 'No remedy required.' : 'Daily sunlight, steady sleep, and simple Sun/Moon prayers help keep clarity high.',
      })
    );
  }

  // 6. Vish Dosha (Moon–Saturn conjunction or 1/7 opposition)
  {
    const k = DOSHA_BY_ID.vish;
    const dist = houseDiff(moon.signIndex, saturn.signIndex);
    const present = dist === 1 || dist === 7;
    const orb = dist === 1 ? angularSeparation(moon.siderealLongitude, saturn.siderealLongitude) : undefined;
    const d9 = present ? checkD9Pair('Moon', 'Saturn') : { separated: false };
    const cancellations: string[] = [];
    if (present) {
      if (jupiterAspectsOrJoins(jupiter.signIndex, moon.signIndex)) {
        cancellations.push('Jupiter aspects or joins the Moon, softening heaviness.');
      }
      if (saturn.dignity === 'Own Sign' || saturn.dignity === 'Exalted') {
        cancellations.push(`Saturn is dignified (${saturn.dignity}) in ${saturn.signName}.`);
      }
      if (dist === 1 && d9.separated && d9.note) cancellations.push(d9.note);
    }
    const effectiveState: EffectiveDoshaState = !present
      ? 'clear'
      : cancellations.length > 0
      ? 'partial'
      : 'active';

    results.push(
      finalizeDosha({
        knowledge: k,
        present,
        effectiveState,
        orbDeg: orb,
        d9Protected: dist === 1 ? d9.separated : undefined,
        involvedPlanets: ['Moon', 'Saturn'],
        dasha,
        detectedReason: present
          ? dist === 1
            ? `Moon and Saturn are conjunct in ${moon.signName} (H${moon.house}), separation ${orb!.toFixed(1)}°.`
            : `Moon (${moon.signName}, H${moon.house}) and Saturn (${saturn.signName}, H${saturn.house}) are in direct 1/7 opposition.`
          : 'Moon and Saturn are neither conjunct nor mutually opposite.',
        triggers: present ? [`Moon H${moon.house} (${moon.signName}) & Saturn H${saturn.house} (${saturn.signName})`] : [],
        cancellationMatches: cancellations,
        conclusionHeadline: !present
          ? 'No Vish / Punarphoo Dosha.'
          : effectiveState === 'partial'
          ? 'Partial / softened Shani–Chandra influence.'
          : 'Active Vish (Shani–Chandra) influence.',
        conclusionBody: !present
          ? 'Moon and Saturn do not form a conjunction or 1/7 opposition.'
          : `Moon–Saturn alignment can bring periodic over-responsibility or delays; warmth and steady routine help balance it.`,
        actionHint: !present ? 'No remedy required.' : 'Balance discipline with regular rest, sunlight, and Monday Shiva prayers.',
      })
    );
  }

  // 7. Angarak Dosha (Mars + Rahu/Ketu)
  {
    const k = DOSHA_BY_ID.angarak;
    const withRahu = mars.signIndex === rahu.signIndex;
    const withKetu = mars.signIndex === ketu.signIndex;
    const present = withRahu || withKetu;
    const node = withRahu ? rahu : ketu;
    const orb = present ? angularSeparation(mars.siderealLongitude, node.siderealLongitude) : undefined;
    const d9 = present ? checkD9Pair('Mars', node.id) : { separated: false };
    const cancellations: string[] = [];
    if (present) {
      if (jupiterAspectsOrJoins(jupiter.signIndex, mars.signIndex)) {
        cancellations.push('Benefic Jupiter aspects or joins the Mars–Node conjunction.');
      }
      if (mars.dignity === 'Own Sign' || mars.dignity === 'Exalted') {
        cancellations.push(`Mars is dignified (${mars.dignity}) in ${mars.signName}.`);
      }
      if (orb !== undefined && orb > 12) {
        cancellations.push(`Wide degree separation (${orb.toFixed(1)}°) softens strict conjunction.`);
      }
      if (d9.separated && d9.note) cancellations.push(d9.note);
    }
    const effectiveState: EffectiveDoshaState = !present
      ? 'clear'
      : cancellations.length > 0
      ? 'partial'
      : 'active';

    results.push(
      finalizeDosha({
        knowledge: k,
        present,
        effectiveState,
        orbDeg: orb,
        d9Protected: d9.separated,
        involvedPlanets: ['Mars', node.id],
        dasha,
        detectedReason: present
          ? `Mars conjunct ${node.id} in ${mars.signName} (H${mars.house}), separation ${orb!.toFixed(1)}°.`
          : 'Mars is not conjunct Rahu or Ketu.',
        triggers: present ? [`Mars + ${node.id} in ${mars.signName} (H${mars.house})`] : [],
        cancellationMatches: cancellations,
        conclusionHeadline: !present
          ? 'No Angarak Dosha.'
          : effectiveState === 'partial'
          ? 'Partial / heavily softened Angarak energy.'
          : 'Active Angarak conjunction (high drive).',
        conclusionBody: !present
          ? 'Mars is separated from both Rahu and Ketu.'
          : effectiveState === 'partial'
          ? `Mars and ${node.id} share ${mars.signName} (${orb!.toFixed(1)}° apart), softened by: ${cancellations.join(' ')}`
          : `Mars and ${node.id} sit closely together (${orb!.toFixed(1)}°). Watch impatience or haste, and channel energy constructively.`,
        actionHint: !present ? 'No remedy required.' : 'Regular physical exercise, pausing before reacting, and optional Tuesday Hanuman prayers.',
      })
    );
  }

  // 8. Kemadruma Dosha
  {
    const k = DOSHA_BY_ID.kemadruma;
    const flankedBy = NON_LUMINARY_CLASSICAL.filter((id) => {
      const p = getPlanet(chart, id);
      const d = houseDiff(moon.signIndex, p.signIndex);
      return d === 2 || d === 12;
    });
    const present = flankedBy.length === 0;
    const cancellations: string[] = [];
    if (present) {
      const kendraFromLagna = NON_LUMINARY_CLASSICAL.some((id) =>
        isKendraHouse(getPlanet(chart, id).house)
      );
      if (kendraFromLagna) cancellations.push('Kemadruma Bhanga: classical planets occupy Kendra houses from Lagna.');
      const kendraFromMoon = NON_LUMINARY_CLASSICAL.some((id) =>
        isKendraHouse(houseDiff(moon.signIndex, getPlanet(chart, id).signIndex))
      );
      if (kendraFromMoon) cancellations.push('Kemadruma Bhanga: classical planets occupy Kendra houses from the Moon.');
      if (
        planetAspectsOrJoins(jupiter, moon.signIndex) ||
        planetAspectsOrJoins(venus, moon.signIndex) ||
        planetAspectsOrJoins(mercury, moon.signIndex)
      ) {
        cancellations.push('A natural benefic (Jupiter, Venus, or Mercury) aspects or joins the Moon.');
      }
    }
    const effectiveState: EffectiveDoshaState = !present
      ? 'clear'
      : cancellations.length > 0
      ? 'cancelled'
      : 'active';

    results.push(
      finalizeDosha({
        knowledge: k,
        present,
        effectiveState,
        involvedPlanets: ['Moon'],
        dasha,
        detectedReason: present
          ? 'No classical planet (Mars–Saturn) occupies the 2nd or 12th house from the Moon.'
          : `Moon is supported by flanking planet(s): ${flankedBy.join(', ')}.`,
        triggers: present ? [`Isolated Moon in ${moon.signName} (H${moon.house})`] : [],
        cancellationMatches: cancellations,
        conclusionHeadline: !present
          ? 'No Kemadruma Dosha.'
          : effectiveState === 'cancelled'
          ? 'Kemadruma is cancelled (Bhanga) in this chart.'
          : 'Active Kemadruma Yoga — cultivate steady support.',
        conclusionBody: !present
          ? `Planets flank the Moon (${flankedBy.join(', ')}), so Kemadruma does not form.`
          : effectiveState === 'cancelled'
          ? `Although the 2nd/12th from Moon are empty, classical cancellation applies (${cancellations[0]}).`
          : 'The Moon lacks flanking planets and Kendra/benefic cancellation.',
        actionHint: !present || effectiveState === 'cancelled' ? 'No remedy required.' : 'Consider Monday Moon/Shiva calming practices and nurturing trusted friendships.',
      })
    );
  }

  // 9. Shakat Dosha
  {
    const k = DOSHA_BY_ID.shakat;
    const relFromJupiter = houseDiff(jupiter.signIndex, moon.signIndex);
    const present = relFromJupiter === 6 || relFromJupiter === 8 || relFromJupiter === 12;
    const cancellations: string[] = [];
    let kendraBhanga = false;
    if (present) {
      if (isKendraHouse(moon.house)) {
        kendraBhanga = true;
        cancellations.push(`Shakat Bhanga: Moon sits in a Kendra (H${moon.house}) from Lagna.`);
      }
      if (jupiter.dignity === 'Exalted' || jupiter.dignity === 'Own Sign') {
        cancellations.push(`Jupiter is strong (${jupiter.dignity}) in ${jupiter.signName}.`);
      }
    }
    const effectiveState: EffectiveDoshaState = !present
      ? 'clear'
      : kendraBhanga
      ? 'cancelled'
      : cancellations.length > 0
      ? 'partial'
      : 'active';

    results.push(
      finalizeDosha({
        knowledge: k,
        present,
        effectiveState,
        involvedPlanets: ['Moon', 'Jupiter'],
        dasha,
        detectedReason: present
          ? `Moon (${moon.signName}) sits in house ${relFromJupiter} from Jupiter (${jupiter.signName}).`
          : `Moon sits in house ${relFromJupiter} from Jupiter — harmonious placement.`,
        triggers: present ? [`Moon H${relFromJupiter} from Jupiter`] : [],
        cancellationMatches: cancellations,
        conclusionHeadline: !present
          ? 'No Shakat Dosha.'
          : effectiveState === 'cancelled'
          ? 'Shakat Dosha is cancelled (Bhanga).'
          : effectiveState === 'partial'
          ? 'Partial Shakat — softened by strong Jupiter.'
          : 'Active Shakat cycle (manage highs & lows steadily).',
        conclusionBody: !present
          ? 'Moon and Jupiter are favorably placed relative to each other.'
          : effectiveState === 'cancelled'
          ? `Moon occupies Kendra H${moon.house} from Lagna, fulfilling classical Shakat Bhanga.`
          : `Moon sits H${relFromJupiter} from Jupiter — keep steady reserves through career/financial waves.`,
        actionHint: !present || effectiveState === 'cancelled' ? 'No remedy required.' : 'Maintain emergency savings and avoid over-reacting to slow phases.',
      })
    );
  }

  // 10. Shrapit Dosha (Saturn + Rahu)
  {
    const k = DOSHA_BY_ID.shrapit;
    const present = saturn.signIndex === rahu.signIndex;
    const orb = present ? angularSeparation(saturn.siderealLongitude, rahu.siderealLongitude) : undefined;
    const d9 = present ? checkD9Pair('Saturn', 'Rahu') : { separated: false };
    const cancellations: string[] = [];
    if (present) {
      if (jupiterAspectsOrJoins(jupiter.signIndex, saturn.signIndex)) {
        cancellations.push('Benefic Jupiter aspects or joins Saturn and Rahu.');
      }
      if (saturn.dignity === 'Own Sign' || saturn.dignity === 'Exalted') {
        cancellations.push(`Saturn is dignified (${saturn.dignity}) in ${saturn.signName}.`);
      }
      if (orb !== undefined && orb > 12) {
        cancellations.push(`Wide degree separation (${orb.toFixed(1)}°) weakens strict conjunction.`);
      }
      if (d9.separated && d9.note) cancellations.push(d9.note);
    }
    const veryWideAndProtected =
      present && orb !== undefined && orb > 20 && (d9.separated || jupiterAspectsOrJoins(jupiter.signIndex, saturn.signIndex));
    const effectiveState: EffectiveDoshaState = !present
      ? 'clear'
      : veryWideAndProtected
      ? 'cancelled'
      : cancellations.length > 0
      ? 'partial'
      : 'active';

    results.push(
      finalizeDosha({
        knowledge: k,
        present,
        effectiveState,
        orbDeg: orb,
        d9Protected: d9.separated,
        involvedPlanets: ['Saturn', 'Rahu'],
        dasha,
        detectedReason: present
          ? `Saturn and Rahu share ${saturn.signName} (H${saturn.house}), separation ${orb!.toFixed(1)}°.`
          : 'Saturn and Rahu are in different signs.',
        triggers: present ? [`Saturn + Rahu in ${saturn.signName} (H${saturn.house})`] : [],
        cancellationMatches: cancellations,
        conclusionHeadline: !present
          ? 'No Shrapit Dosha.'
          : effectiveState === 'cancelled'
          ? 'Shrapit is effectively cancelled (very wide orb + protection).'
          : effectiveState === 'partial'
          ? 'Partial / softened Shani–Rahu alignment.'
          : 'Active Shrapit (Shani–Rahu) conjunction.',
        conclusionBody: !present
          ? 'Saturn and Rahu do not share the same sign.'
          : effectiveState === 'cancelled'
          ? `Saturn and Rahu are ${orb!.toFixed(1)}° apart in ${saturn.signName}, cushioned by ${d9.separated ? 'D9 separation and ' : ''}benefic support — effectively neutralized.`
          : `Saturn–Rahu rewards patience, ethics, and consistent long-term effort over shortcuts.`,
        actionHint: !present || effectiveState === 'cancelled' ? 'No special remedy required.' : 'Keep commitments ethical and consider Saturday service or Hanuman Chalisa.',
      })
    );
  }

  // 11. Gandmool Dosha
  {
    const k = DOSHA_BY_ID.gandmool;
    const present = GANDMOOL_NAKSHATRAS.has(moon.nakshatraName);
    const isGandanta = GANDANTA_KEYS.has(`${moon.nakshatraName}:${moon.pada}`);
    const cancellations: string[] = [];
    if (present && !isGandanta) {
      cancellations.push(`Moon is in Pada ${moon.pada} (away from the sharp water–fire Gandanta edge).`);
    }
    if (present && jupiterAspectsOrJoins(jupiter.signIndex, moon.signIndex)) {
      cancellations.push('Benefic Jupiter aspects or joins the Moon.');
    }
    const effectiveState: EffectiveDoshaState = !present
      ? 'clear'
      : cancellations.length > 0
      ? 'partial'
      : 'active';

    results.push(
      finalizeDosha({
        knowledge: k,
        present,
        effectiveState,
        involvedPlanets: ['Moon', moon.nakshatraLord],
        dasha,
        variantLabel: present ? `${moon.nakshatraName} Pada ${moon.pada}` : undefined,
        detectedReason: present
          ? `Birth Moon is in ${moon.nakshatraName} Pada ${moon.pada}${isGandanta ? ' (sharp water–fire junction)' : ''}.`
          : `Birth Moon is in ${moon.nakshatraName} — not one of the six Gandmool nakshatras.`,
        triggers: present ? [`Moon in ${moon.nakshatraName} P${moon.pada}`] : [],
        cancellationMatches: cancellations,
        conclusionHeadline: !present
          ? 'No Gandmool Dosha.'
          : effectiveState === 'partial'
          ? 'Mild Gandmool (not on the sharpest boundary).'
          : 'Active Gandmool (Gandanta boundary pada).',
        conclusionBody: !present
          ? `Birth Moon is in ${moon.nakshatraName}, outside the 6 junction nakshatras.`
          : `Moon sits in a Gandmool nakshatra${isGandanta ? ' directly on a sharp water–fire boundary' : ''}.`,
        actionHint: !present ? 'No remedy required.' : 'If Gandmool Shanti was never performed, it can optionally be done on a Moon-return nakshatra day.',
      })
    );
  }

  // 12. Kendradhipati Dosha (BPHS: Jupiter/Venus owning two Kendras H4/H7/H10)
  {
    const k = DOSHA_BY_ID.kendradhipati;
    const kendraLords: { id: GrahaId; houses: number[] }[] = [];
    for (const benefic of ['Jupiter', 'Venus'] as const) {
      const ownedHouses = chart.houses
        .filter((h) => h.signLord === benefic)
        .map((h) => h.house);
      const ownedKendras = ownedHouses.filter((h) => h === 4 || h === 7 || h === 10);
      const ownsTrikona = ownedHouses.some((h) => h === 1 || h === 5 || h === 9);
      if (ownedKendras.length >= 2 && !ownsTrikona) {
        kendraLords.push({ id: benefic, houses: ownedKendras });
      }
    }
    const present = kendraLords.length > 0;
    const primary = kendraLords[0];
    const cancellations: string[] = [];
    if (present && primary) {
      const p = getPlanet(chart, primary.id);
      if (!isKendraHouse(p.house)) {
        cancellations.push(`${primary.id} sits outside the Kendras (in H${p.house}), softening the dosha.`);
      }
      if (p.dignity === 'Own Sign' || p.dignity === 'Exalted') {
        cancellations.push(`${primary.id} is strong (${p.dignity}) in ${p.signName}.`);
      }
    }
    const effectiveState: EffectiveDoshaState = !present
      ? 'clear'
      : cancellations.length > 0
      ? 'partial'
      : 'active';

    results.push(
      finalizeDosha({
        knowledge: k,
        present,
        effectiveState,
        involvedPlanets: present ? kendraLords.map((x) => x.id) : [],
        dasha,
        detectedReason: present && primary
          ? `${primary.id} is a natural benefic ruling two angular houses (H${primary.houses.join(' & H')}) for ${chart.lagna.signName} Lagna.`
          : `No natural benefic (Jupiter/Venus) holds strict dual-Kendra lordship for ${chart.lagna.signName} Lagna.`,
        triggers: present && primary ? [`${primary.id} rules H${primary.houses.join(' & H')}`] : [],
        cancellationMatches: cancellations,
        conclusionHeadline: !present
          ? 'No Kendradhipati Dosha.'
          : effectiveState === 'partial'
          ? `Mild Kendradhipati Dosha (${primary.id}).`
          : `Active Kendradhipati Dosha (${primary.id}).`,
        conclusionBody: !present
          ? `${chart.lagna.signName} Lagna does not trigger strict dual-Kendra benefic lordship.`
          : `${primary.id} rules H${primary.houses.join(' & H')}, shifting its natural grace toward duty and realism during its Mahadasha/Antardasha.${
              cancellations.length ? ` Softened because ${cancellations[0]}` : ''
            }`,
        actionHint: !present
          ? 'No remedy required.'
          : `Noticeable mainly during ${primary.id} periods; keep relationships and work balanced with flexibility.`,
      })
    );
  }

  // 13. Shani–Mangal Dosha (Saturn & Mars conjunction or 1/7 opposition)
  {
    const k = DOSHA_BY_ID.shani_mangal;
    const dist = houseDiff(saturn.signIndex, mars.signIndex);
    const present = dist === 1 || dist === 7;
    const orb = dist === 1 ? angularSeparation(saturn.siderealLongitude, mars.siderealLongitude) : undefined;
    const d9 = present ? checkD9Pair('Saturn', 'Mars') : { separated: false };
    const cancellations: string[] = [];
    if (present) {
      if (orb !== undefined && orb > 12) {
        cancellations.push(`Wide degree separation (${orb.toFixed(1)}°) eases push-pull tension.`);
      }
      if (d9.separated && d9.note) cancellations.push(d9.note);
      if (jupiterAspectsOrJoins(jupiter.signIndex, mars.signIndex)) {
        cancellations.push('Jupiter oversees Mars/Saturn, turning tension into disciplined strategy.');
      }
    }
    const effectiveState: EffectiveDoshaState = !present
      ? 'clear'
      : cancellations.length > 0
      ? 'partial'
      : 'active';

    results.push(
      finalizeDosha({
        knowledge: k,
        present,
        effectiveState,
        orbDeg: orb,
        d9Protected: dist === 1 ? d9.separated : undefined,
        involvedPlanets: ['Saturn', 'Mars'],
        dasha,
        detectedReason: present
          ? dist === 1
            ? `Saturn and Mars share ${saturn.signName} (H${saturn.house}), separation ${orb!.toFixed(1)}°.`
            : `Saturn (H${saturn.house}) and Mars (H${mars.house}) sit in 1/7 opposition.`
          : 'Saturn and Mars are neither conjunct nor opposite.',
        triggers: present ? [`Saturn (${saturn.signName}) & Mars (${mars.signName})`] : [],
        cancellationMatches: cancellations,
        conclusionHeadline: !present
          ? 'No Shani–Mangal Dosha.'
          : effectiveState === 'partial'
          ? 'Mild / partial Shani–Mangal push-pull.'
          : 'Active Shani–Mangal tension (high grit).',
        conclusionBody: !present
          ? 'Saturn and Mars do not form a conjunction or direct opposition.'
          : effectiveState === 'partial'
          ? `Saturn–Mars is present, softened by: ${cancellations[0]}`
          : 'Saturn and Mars pull in opposite tempos (patience vs urgency); structured pacing helps tremendously.',
        actionHint: !present ? 'No remedy required.' : 'Break ambitious goals into steady steps and avoid rushing under frustration.',
      })
    );
  }

  // 14. Surya–Shani Dosha (Sun & Saturn conjunction or 1/7 opposition)
  {
    const k = DOSHA_BY_ID.surya_shani;
    const dist = houseDiff(sun.signIndex, saturn.signIndex);
    const present = dist === 1 || dist === 7;
    const orb = dist === 1 ? angularSeparation(sun.siderealLongitude, saturn.siderealLongitude) : undefined;
    const d9 = present ? checkD9Pair('Sun', 'Saturn') : { separated: false };
    const cancellations: string[] = [];
    if (present) {
      if (orb !== undefined && orb > 12) {
        cancellations.push(`Wide degree separation (${orb.toFixed(1)}°) eases polarity.`);
      }
      if (d9.separated && d9.note) cancellations.push(d9.note);
      if (jupiterAspectsOrJoins(jupiter.signIndex, sun.signIndex)) {
        cancellations.push('Jupiter supports the Sun–Saturn axis.');
      }
    }
    const effectiveState: EffectiveDoshaState = !present
      ? 'clear'
      : cancellations.length > 0
      ? 'partial'
      : 'active';

    results.push(
      finalizeDosha({
        knowledge: k,
        present,
        effectiveState,
        orbDeg: orb,
        d9Protected: dist === 1 ? d9.separated : undefined,
        involvedPlanets: ['Sun', 'Saturn'],
        dasha,
        detectedReason: present
          ? dist === 1
            ? `Sun and Saturn share ${sun.signName} (H${sun.house}), separation ${orb!.toFixed(1)}°.`
            : `Sun (H${sun.house}) and Saturn (H${saturn.house}) sit in 1/7 opposition.`
          : 'Sun and Saturn are neither conjunct nor opposite.',
        triggers: present ? [`Sun (${sun.signName}) & Saturn (${saturn.signName})`] : [],
        cancellationMatches: cancellations,
        conclusionHeadline: !present
          ? 'No Surya–Shani Dosha.'
          : effectiveState === 'partial'
          ? 'Partial / softened Surya–Shani polarity.'
          : 'Active Surya–Shani polarity.',
        conclusionBody: !present
          ? 'Sun and Saturn are cleanly separated.'
          : 'Points to self-earned authority and balancing pride with patience toward mentors/elders.',
        actionHint: !present ? 'No remedy required.' : 'Morning sunlight gratitude and patient dialogue with authority figures help smooth this.',
      })
    );
  }

  // 15. Paap Kartari Dosha (Lagna or Moon hemmed strictly by natural malefics)
  {
    const k = DOSHA_BY_ID.papakartari;
    const isHemmedByMalefics = (centerSign: number) => {
      const h2Sign = (centerSign + 1) % 12;
      const h12Sign = (centerSign + 11) % 12;
      const p2 = chart.planets.filter((p) => p.signIndex === h2Sign);
      const p12 = chart.planets.filter((p) => p.signIndex === h12Sign);
      const hasMal2 = p2.some((p) => NATURAL_MALEFICS.has(p.id));
      const hasMal12 = p12.some((p) => NATURAL_MALEFICS.has(p.id));
      const hasBen2 = p2.some((p) => NATURAL_BENEFICS.has(p.id));
      const hasBen12 = p12.some((p) => NATURAL_BENEFICS.has(p.id));
      return {
        hemmed: hasMal2 && hasMal12 && !hasBen2 && !hasBen12,
        flanking: [...p2, ...p12].filter((p) => NATURAL_MALEFICS.has(p.id)).map((p) => p.id),
      };
    };
    const lagnaCheck = isHemmedByMalefics(chart.lagna.signIndex);
    const moonCheck = isHemmedByMalefics(moon.signIndex);
    const present = lagnaCheck.hemmed || moonCheck.hemmed;
    const triggers: string[] = [];
    const involved = new Set<GrahaId>();
    const cancellations: string[] = [];

    if (lagnaCheck.hemmed) {
      triggers.push(`Lagna (H1) hemmed by ${lagnaCheck.flanking.join(', ')}`);
      lagnaCheck.flanking.forEach((id) => involved.add(id));
      const beneficInH1 = chart.planets.some((p) => p.house === 1 && NATURAL_BENEFICS.has(p.id));
      if (beneficInH1) cancellations.push('A natural benefic occupies Lagna (H1), shielding it.');
      if (jupiterAspectsOrJoins(jupiter.signIndex, chart.lagna.signIndex)) {
        cancellations.push('Jupiter aspects or occupies Lagna (H1).');
      }
    }
    if (moonCheck.hemmed) {
      triggers.push(`Moon (H${moon.house}) hemmed by ${moonCheck.flanking.join(', ')}`);
      involved.add('Moon');
      moonCheck.flanking.forEach((id) => involved.add(id));
      if (jupiterAspectsOrJoins(jupiter.signIndex, moon.signIndex)) {
        cancellations.push('Jupiter aspects or joins the Moon.');
      }
    }
    const effectiveState: EffectiveDoshaState = !present
      ? 'clear'
      : cancellations.length > 0
      ? 'partial'
      : 'active';

    results.push(
      finalizeDosha({
        knowledge: k,
        present,
        effectiveState,
        involvedPlanets: Array.from(involved),
        dasha,
        detectedReason: present ? triggers.join(' · ') : 'Neither Lagna nor Moon is hemmed strictly by malefics.',
        triggers,
        cancellationMatches: cancellations,
        conclusionHeadline: !present
          ? 'No Paap Kartari Dosha.'
          : effectiveState === 'partial'
          ? 'Paap Kartari is softened by benefic protection.'
          : 'Active Paap Kartari hemming.',
        conclusionBody: !present
          ? 'Both Lagna and Moon have open or benefic-supported flanking houses.'
          : effectiveState === 'partial'
          ? `Malefics flank the point, but ${cancellations[0]}`
          : 'External obligations may occasionally feel constricting — steady boundaries keep momentum clear.',
        actionHint: !present ? 'No remedy required.' : 'Protect quiet rest time and avoid over-committing during demanding periods.',
      })
    );
  }

  const combustPlanets: CombustionSummary[] = chart.planets
    .filter((p) => p.isCombust)
    .map((p) => ({
      id: p.id,
      separationDeg: Number(angularSeparation(p.siderealLongitude, sun.siderealLongitude).toFixed(2)),
    }));

  const detected = results.filter((r) => r.present);
  const clear = results.filter((r) => !r.present);
  const activeCount = detected.filter((r) => r.effectiveState === 'active').length;
  const partialCount = detected.filter((r) => r.effectiveState === 'partial').length;
  const cancelledCount = detected.filter((r) => r.effectiveState === 'cancelled').length;
  const d9ProtectedCount = detected.filter((r) => r.d9Protected).length;
  const triggeredNowCount = detected.filter(
    (r) => r.effectiveState !== 'cancelled' && r.timingState === 'triggered'
  ).length;

  return {
    detected,
    activeCount,
    partialCount,
    cancelledCount,
    mitigatedCount: partialCount + cancelledCount,
    clear,
    all: results,
    d9ProtectedCount,
    triggeredNowCount,
    combustPlanets,
    summary: buildOverallDoshaSummary(results, 'natal'),
  };
}

/* -------------------------------------------------------------------------- */
/* Match Making Dosha Enrichment (uses Purush / Prakriti terminology)         */
/* -------------------------------------------------------------------------- */

export function enrichMatchDoshas(report: MatchReport): DetectedDosha[] {
  const kootaById = Object.fromEntries(report.kootas.map((k) => [k.id, k]));
  const items: DetectedDosha[] = [];

  const nadiCheck = report.doshas.find((d) => d.id === 'nadi')!;
  {
    const k = DOSHA_BY_ID.nadi;
    const effectiveState: EffectiveDoshaState = !nadiCheck.present
      ? 'clear'
      : nadiCheck.cancelled
      ? 'cancelled'
      : 'active';
    items.push(
      finalizeDosha({
        knowledge: k,
        present: nadiCheck.present,
        effectiveState,
        detectedReason: nadiCheck.detail,
        triggers: nadiCheck.present ? [nadiCheck.summary] : [],
        cancellationMatches: nadiCheck.cancelled ? [nadiCheck.detail] : [],
        conclusionHeadline: !nadiCheck.present
          ? 'No Nadi Dosha — full 8/8 points awarded.'
          : nadiCheck.cancelled
          ? 'Nadi Dosha is cancelled by a classical exception.'
          : 'Nadi Dosha is fully active for this match (0/8).',
        conclusionBody: !nadiCheck.present
          ? 'Purush and Prakriti have different Nadis, which is ideal for constitutional vitality balance.'
          : nadiCheck.cancelled
          ? `Although both share the same Nadi, a recognized classical exception applies here (${nadiCheck.detail}). Many astrologers treat this as neutralized.`
          : `Purush and Prakriti share the same Nadi and none of the three classical Nadi Bhanga exceptions are met.`,
        actionHint: !nadiCheck.present || nadiCheck.cancelled
          ? 'No urgent concern — standard health care is sufficient.'
          : 'Review Navamsa (D9), Jupiter/5th house strength, routine premarital health checks, and the traditional remedies below.',
      })
    );
  }

  const bhakootCheck = report.doshas.find((d) => d.id === 'bhakoot')!;
  const maitriPts = kootaById.maitri?.points ?? 0;
  {
    const k = DOSHA_BY_ID.bhakoot;
    const is68 = bhakootCheck.detail.includes('6/8');
    const effectiveState: EffectiveDoshaState = !bhakootCheck.present
      ? 'clear'
      : bhakootCheck.cancelled
      ? 'cancelled'
      : !is68 && maitriPts >= 3
      ? 'partial'
      : 'active';
    items.push(
      finalizeDosha({
        knowledge: k,
        present: bhakootCheck.present,
        effectiveState,
        detectedReason: bhakootCheck.detail,
        triggers: bhakootCheck.present ? [bhakootCheck.summary] : [],
        cancellationMatches: bhakootCheck.cancelled
          ? ['Moon sign lords are the same planet or mutual natural friends (classical Bhakoot cancellation).']
          : !is68 && maitriPts >= 3
          ? [`Supportive Graha Maitri (${maitriPts}/5) softens the axis.`]
          : [],
        conclusionHeadline: !bhakootCheck.present
          ? 'No Bhakoot Dosha — harmonious 7/7 points.'
          : effectiveState === 'cancelled'
          ? 'Bhakoot Dosha is cancelled by strong Moon-lord friendship.'
          : effectiveState === 'partial'
          ? 'Partial Bhakoot friction — softened by decent Graha Maitri.'
          : 'Active Bhakoot Dosha (0/7) — watch emotional & financial alignment.',
        conclusionBody: !bhakootCheck.present
          ? bhakootCheck.detail
          : effectiveState === 'cancelled'
          ? 'Even though the Moon signs form a sensitive axis, the ruling lords harmonize classically, neutralizing Bhakoot Dosha for Purush and Prakriti.'
          : effectiveState === 'partial'
          ? `${bhakootCheck.detail} Reasonable Graha Maitri (${maitriPts}/5) makes this much easier to bridge.`
          : `${bhakootCheck.detail} Without strong lord friendship, differing expectations may appear during stressful phases.`,
        actionHint: !bhakootCheck.present || effectiveState === 'cancelled'
          ? 'No special remedy required.'
          : 'Practice transparent budgeting and calm communication agreements; see optional remedies below.',
      })
    );
  }

  const manglikCheck = report.doshas.find((d) => d.id === 'manglik')!;
  {
    const k = DOSHA_BY_ID.manglik;
    const p1Soft = report.manglik.partner1.isManglikLagna ? isMarsSoftened(report.partner1) : null;
    const p2Soft = report.manglik.partner2.isManglikLagna ? isMarsSoftened(report.partner2) : null;
    const singleSofteners = p1Soft?.softeners ?? p2Soft?.softeners ?? [];
    const singleStrongCancel = p1Soft?.strongCancel ?? p2Soft?.strongCancel ?? false;

    const effectiveState: EffectiveDoshaState = !manglikCheck.present
      ? 'clear'
      : manglikCheck.cancelled || singleStrongCancel
      ? 'cancelled'
      : singleSofteners.length > 0
      ? 'partial'
      : 'active';

    items.push(
      finalizeDosha({
        knowledge: k,
        present: manglikCheck.present,
        effectiveState,
        detectedReason: manglikCheck.detail,
        triggers: manglikCheck.present ? [manglikCheck.summary] : [],
        cancellationMatches: manglikCheck.cancelled
          ? ['Both Purush and Prakriti are Manglik — classical mutual cancellation applies.']
          : singleSofteners,
        conclusionHeadline: !manglikCheck.present
          ? 'Neither Purush nor Prakriti is Manglik.'
          : manglikCheck.cancelled
          ? 'Manglik Dosha is mutually cancelled (both are Manglik).'
          : effectiveState === 'cancelled'
          ? 'Manglik is neutralized by Mars dignity & Jupiter support.'
          : effectiveState === 'partial'
          ? 'Partial / mild Manglik on one side — softened.'
          : `Active uncancelled Manglik (${manglikCheck.summary}).`,
        conclusionBody: !manglikCheck.present
          ? manglikCheck.detail
          : manglikCheck.cancelled
          ? 'Because both Purush and Prakriti carry Kuja Dosha, classical tradition treats their Mars intensity as balanced and cancelled.'
          : effectiveState === 'partial' || effectiveState === 'cancelled'
          ? `${manglikCheck.detail} Softening factors apply: ${singleSofteners.join(' ')}`
          : `Only one chart carries unsoftened Kuja Dosha (${manglikCheck.summary}). Evaluate 7th-house strength and Navamsa (D9) before deciding.`,
        actionHint: !manglikCheck.present || effectiveState === 'cancelled'
          ? 'No special remedy required.'
          : effectiveState === 'partial'
          ? 'Mild difference — simple patience and optional Tuesday remedies are plenty.'
          : 'Review 7th-house Jupiter support / Navamsa with a Jyotishi and consider Tuesday remedies below.',
      })
    );
  }

  const gana = kootaById.gana;
  if (gana && gana.points <= 1) {
    const highSupport = report.totalPoints >= 24 || maitriPts >= 4;
    items.push(
      finalizeDosha({
        knowledge: DOSHA_BY_ID.gana,
        present: true,
        effectiveState: highSupport ? 'partial' : 'active',
        detectedReason: gana.explanation,
        triggers: [`Purush: ${gana.partner1Value}, Prakriti: ${gana.partner2Value} (${gana.points}/6)`],
        cancellationMatches: highSupport
          ? ['Strong overall Guna score (24+) or favorable Graha Maitri softens temperament friction.']
          : [],
        conclusionHeadline: highSupport
          ? 'Gana mismatch is softened by strong overall support.'
          : 'Active Gana temperament mismatch.',
        conclusionBody: highSupport
          ? `Purush (${gana.partner1Value}) and Prakriti (${gana.partner2Value}) have contrasting styles, balanced by high compatibility elsewhere.`
          : `Purush (${gana.partner1Value}) and Prakriti (${gana.partner2Value}) differ noticeably in conflict and lifestyle tempo.`,
        actionHint: 'Discuss daily routines and communication styles openly before marriage.',
      })
    );
  }

  const yoni = kootaById.yoni;
  if (yoni && yoni.points === 0) {
    const highScore = report.totalPoints >= 25;
    items.push(
      finalizeDosha({
        knowledge: DOSHA_BY_ID.yoni,
        present: true,
        effectiveState: highScore ? 'partial' : 'active',
        detectedReason: yoni.explanation,
        triggers: [`${yoni.partner1Value} ↔ ${yoni.partner2Value} (0/4)`],
        cancellationMatches: highScore
          ? ['Overall Ashtakoota score (25+/36) provides strong emotional counterbalance.']
          : [],
        conclusionHeadline: highScore
          ? 'Yoni mismatch is softened by a strong total Guna score.'
          : 'Yoni Vairam (0/4) — minor-to-moderate flag.',
        conclusionBody: highScore
          ? `Although Yoni scored 0/4, the high overall score (${report.totalPoints}/36) strongly offsets this.`
          : `Yoni scored 0/4 (${yoni.partner1Value} vs ${yoni.partner2Value}). Check Venus harmony and mutual comfort.`,
        actionHint: 'Prioritize mutual respect for personal comfort boundaries.',
      })
    );
  }

  const tara = kootaById.tara;
  const maitri = kootaById.maitri;
  if ((tara && tara.points === 0) || (maitri && maitri.points <= 0.5)) {
    const triggers: string[] = [];
    if (tara && tara.points === 0) triggers.push(`Tara 0/3 (${tara.partner1Value} / ${tara.partner2Value})`);
    if (maitri && maitri.points <= 0.5) triggers.push(`Graha Maitri ${maitri.points}/5 (${maitri.partner1Value} / ${maitri.partner2Value})`);
    items.push(
      finalizeDosha({
        knowledge: DOSHA_BY_ID.tara_maitri,
        present: true,
        effectiveState: 'partial',
        detectedReason: triggers.join(' · '),
        triggers,
        cancellationMatches: [],
        conclusionHeadline: 'Mental friendship / daily timing friction (partial factor).',
        conclusionBody: `Low scores in ${triggers.join(' and ')} mean Purush and Prakriti may approach daily stress differently.`,
        actionHint: 'Cultivate shared weekly routines and check Lagna-lord friendship in the table below.',
      })
    );
  }

  return items;
}
