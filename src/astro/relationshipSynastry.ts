import { RASHIS } from './constants';
import { getNaturalRelation } from './matchmaking';
import { assessChartSensitivity, clampScore, getHouseLord, makeConfidence } from './nakshatraTiming';
import type { ConfidenceAssessment } from './nakshatraTiming';
import { formatProfileName } from './naming';
import type { GrahaId, KundaliChart } from './types';

export type RelationshipMode = 'father_child' | 'mother_child' | 'sibling' | 'friend';

export type AspectKind = 'conjunction' | 'opposition_7' | 'mars_4' | 'mars_8' | 'jupiter_5' | 'jupiter_9' | 'saturn_3' | 'saturn_10' | 'node_5' | 'node_9';
export type AspectTone = 'supportive' | 'complex' | 'friction';

export interface RelationshipMeta {
  id: RelationshipMode;
  label: string;
  sanskritLabel: string;
  roleALabel: string;
  roleBLabel: string;
  isDirectional: boolean;
  primaryHouse: number; // e.g., 9=Father, 4=Mother, 3=Sibling, 11=Friend
  secondaryHouse: number; // e.g., 5=Child for parent-child, 11=Elder Sibling for sibling, 7=Partnership for friend
  karakas: GrahaId[];
  focusSummary: string;
}

export const RELATIONSHIP_META: Record<RelationshipMode, RelationshipMeta> = {
  father_child: {
    id: 'father_child',
    label: 'Father & Child',
    sanskritLabel: 'Pitru–Putra / Putri (9th / 5th)',
    roleALabel: 'Father',
    roleBLabel: 'Child',
    isDirectional: true,
    primaryHouse: 9,
    secondaryHouse: 5,
    karakas: ['Sun', 'Jupiter'],
    focusSummary: '9th house (Pitru Bhava) in Child chart, 5th house (Putra Bhava) in Father chart, plus Sun & Jupiter aspects.',
  },
  mother_child: {
    id: 'mother_child',
    label: 'Mother & Child',
    sanskritLabel: 'Matru–Putra / Putri (4th / 5th)',
    roleALabel: 'Mother',
    roleBLabel: 'Child',
    isDirectional: true,
    primaryHouse: 4,
    secondaryHouse: 5,
    karakas: ['Moon', 'Venus'],
    focusSummary: '4th house (Matru Bhava) in Child chart, 5th house (Putra Bhava) in Mother chart, plus Moon emotional aspects.',
  },
  sibling: {
    id: 'sibling',
    label: 'Sibling',
    sanskritLabel: 'Sahaja / Bhratru (3rd / 11th)',
    roleALabel: 'Sibling A',
    roleBLabel: 'Sibling B',
    isDirectional: false,
    primaryHouse: 3,
    secondaryHouse: 11,
    karakas: ['Mars', 'Mercury'],
    focusSummary: '3rd house (courage/siblings) and 11th house (elder sibling/shared network) in both charts, plus Mars & Mercury.',
  },
  friend: {
    id: 'friend',
    label: 'Friend',
    sanskritLabel: 'Mitra / Labha (11th / 7th)',
    roleALabel: 'Friend A',
    roleBLabel: 'Friend B',
    isDirectional: false,
    primaryHouse: 11,
    secondaryHouse: 7,
    karakas: ['Jupiter', 'Mercury'],
    focusSummary: '11th house (gains/friendships/goals) and 7th house (mutual exchange) in both charts, plus Jupiter & Mercury.',
  },
};

export interface HouseOverlayEntry {
  fromPlanet: GrahaId;
  fromSign: string;
  fromHouseOwn: number;
  intoHouseOther: number;
  intoSignLord: GrahaId;
  isFocusHouse: boolean;
  tone: AspectTone;
  interpretation: string;
}

export interface CrossPlanetAspect {
  id: string;
  direction: 'AtoB' | 'BtoA' | 'mutual_conj';
  fromName: string;
  fromPlanet: GrahaId;
  fromSign: string;
  toName: string;
  toPlanet: GrahaId;
  toSign: string;
  aspectKind: AspectKind;
  aspectLabel: string;
  orbDeg: number; // exact shortest angular separation (for conjunctions: 0..30; for aspects: distance from exact aspect angle)
  strength: 'exact' | 'tight' | 'moderate' | 'sign_only';
  tone: AspectTone;
  isNodeSpecialAspect: boolean;
  summary: string;
  bluntNote: string;
  confidence: ConfidenceAssessment;
}

export interface RelationshipSubScore {
  id: 'trust' | 'communication' | 'friction' | 'support';
  label: string;
  score: number; // 0..100 (for 'friction', HIGHER = MORE conflict/control risk!)
  invertedMeaning: boolean;
  tone: 'good' | 'mixed' | 'bad';
  detail: string;
}

export interface RelationshipSynastryReport {
  mode: RelationshipMode;
  meta: RelationshipMeta;
  nameA: string;
  nameB: string;
  chartA: KundaliChart;
  chartB: KundaliChart;
  overallScore: number; // 5..98
  verdictLabel: string;
  verdictTone: 'strong' | 'mixed' | 'caution';
  bluntVerdict: string;
  subScores: RelationshipSubScore[];
  overlaysAInB: HouseOverlayEntry[]; // A's planets placed in B's houses
  overlaysBInA: HouseOverlayEntry[]; // B's planets placed in A's houses
  focusHouseSummary: string[];
  aspects: CrossPlanetAspect[]; // sorted strongest / most significant first
  frictionAspects: CrossPlanetAspect[];
  supportiveAspects: CrossPlanetAspect[];
  hardTruths: string[]; // blunt friction risks & observable patterns (no diplomacy)
  realStrengths: string[]; // concrete working dynamics
  lordComparisons: {
    label: string;
    lordA: GrahaId;
    lordB: GrahaId;
    relationLabel: string;
    tone: AspectTone;
  }[];
  overallConfidence: ConfidenceAssessment;
  auditNotes: string[];
}

const BENEFICS = new Set<GrahaId>(['Jupiter', 'Venus', 'Mercury', 'Moon']);
const MALEFICS = new Set<GrahaId>(['Saturn', 'Mars', 'Rahu', 'Ketu', 'Sun']);

function shortestAngleDiff(a: number, b: number): number {
  let d = Math.abs(a - b) % 360;
  if (d > 180) d = 360 - d;
  return d;
}

/**
 * Computes Parashari Graha Drishti aspects cast from `fromPlanet` sign to `toPlanet` sign.
 * House distance = 1 (same sign), 3 (3rd), 4 (4th), 5 (5th), 7 (7th), 8 (8th), 9 (9th), 10 (10th).
 */
function getParashariAspect(
  fromId: GrahaId,
  fromLon: number,
  toLon: number,
  fromSign: number,
  toSign: number
): { kind: AspectKind; label: string; exactAngle: number; isNodeSpecial: boolean } | null {
  const houseDist = ((toSign - fromSign + 12) % 12) + 1;
  if (houseDist === 1) {
    return { kind: 'conjunction', label: 'Conjunction (1st)', exactAngle: 0, isNodeSpecial: false };
  }
  if (houseDist === 7) {
    return { kind: 'opposition_7', label: '7th Full Aspect', exactAngle: 180, isNodeSpecial: false };
  }
  if (fromId === 'Mars' && houseDist === 4) {
    return { kind: 'mars_4', label: 'Mars 4th Aspect', exactAngle: 90, isNodeSpecial: false };
  }
  if (fromId === 'Mars' && houseDist === 8) {
    return { kind: 'mars_8', label: 'Mars 8th Aspect', exactAngle: 210, isNodeSpecial: false };
  }
  if (fromId === 'Jupiter' && houseDist === 5) {
    return { kind: 'jupiter_5', label: 'Jupiter 5th Aspect', exactAngle: 120, isNodeSpecial: false };
  }
  if (fromId === 'Jupiter' && houseDist === 9) {
    return { kind: 'jupiter_9', label: 'Jupiter 9th Aspect', exactAngle: 240, isNodeSpecial: false };
  }
  if (fromId === 'Saturn' && houseDist === 3) {
    return { kind: 'saturn_3', label: 'Saturn 3rd Aspect', exactAngle: 60, isNodeSpecial: false };
  }
  if (fromId === 'Saturn' && houseDist === 10) {
    return { kind: 'saturn_10', label: 'Saturn 10th Aspect', exactAngle: 270, isNodeSpecial: false };
  }
  if ((fromId === 'Rahu' || fromId === 'Ketu') && houseDist === 5) {
    return { kind: 'node_5', label: `${fromId} 5th Aspect*`, exactAngle: 120, isNodeSpecial: true };
  }
  if ((fromId === 'Rahu' || fromId === 'Ketu') && houseDist === 9) {
    return { kind: 'node_9', label: `${fromId} 9th Aspect*`, exactAngle: 240, isNodeSpecial: true };
  }
  void fromLon;
  void toLon;
  return null;
}

function aspectOrb(fromLon: number, toLon: number, exactAngle: number): number {
  const fwd = ((toLon - fromLon) % 360 + 360) % 360;
  return Number(shortestAngleDiff(fwd, exactAngle).toFixed(2));
}

function classifyAspectTone(fromId: GrahaId, toId: GrahaId, kind: AspectKind): AspectTone {
  const natRel = getNaturalRelation(fromId, toId);
  const revRel = getNaturalRelation(toId, fromId);
  const fromMal = MALEFICS.has(fromId);
  const toMal = MALEFICS.has(toId);

  if (fromId === 'Jupiter' && toId !== 'Rahu' && toId !== 'Ketu') return 'supportive';
  if (fromId === 'Venus' && !['Saturn', 'Rahu', 'Ketu', 'Mars'].includes(toId)) return 'supportive';
  if (fromId === 'Saturn' && ['Moon', 'Sun', 'Mars', 'Venus', 'Mercury'].includes(toId)) {
    return 'friction';
  }
  if (fromId === 'Mars' && ['Moon', 'Saturn', 'Mercury', 'Sun'].includes(toId)) {
    return 'friction';
  }
  if ((fromId === 'Rahu' || fromId === 'Ketu') && ['Sun', 'Moon', 'Jupiter', 'Venus'].includes(toId)) {
    return kind === 'conjunction' || kind === 'opposition_7' ? 'friction' : 'complex';
  }
  if (natRel === 'friend' && revRel === 'friend' && !fromMal) return 'supportive';
  if (natRel === 'enemy' && revRel === 'enemy') return 'friction';
  if ((fromMal && !toMal) || (!fromMal && toMal)) return 'complex';
  return BENEFICS.has(fromId) && BENEFICS.has(toId) ? 'supportive' : 'complex';
}

function bluntAspectExplanation(
  mode: RelationshipMode,
  fromName: string,
  fromId: GrahaId,
  toName: string,
  toId: GrahaId,
  kind: AspectKind,
  tone: AspectTone
): { summary: string; bluntNote: string } {
  const relPair = `${fromName}'s ${fromId} → ${toName}'s ${toId}`;

  if (fromId === 'Saturn' && toId === 'Moon') {
    return {
      summary: `${relPair} puts emotional weight, restraint, or criticism onto ${toName}'s mind.`,
      bluntNote:
        mode === 'father_child' || mode === 'mother_child'
          ? `${toName} may frequently feel judged, conditionally praised, or unable to relax emotionally around ${fromName}.`
          : `Emotional openness stalls easily — ${toName} can feel guarded, unheard, or scrutinized by ${fromName}.`,
    };
  }
  if (fromId === 'Saturn' && toId === 'Sun') {
    return {
      summary: `${relPair} creates authority friction and mutual rigidity over ego or control.`,
      bluntNote: `Power struggles or silent resentment arise when ${fromName} pushes rules/delays while ${toName} wants autonomy.`,
    };
  }
  if (fromId === 'Saturn' && toId === 'Mars') {
    return {
      summary: `${relPair} pits restriction directly against drive — classic frustration pattern.`,
      bluntNote: `${fromName} feels like a brake on ${toName}'s plans; repeated delays can trigger sudden blow-ups or cold distance.`,
    };
  }
  if (fromId === 'Mars' && toId === 'Moon') {
    return {
      summary: `${relPair} injects sharp emotional reactivity, impatience, or blunt speech.`,
      bluntNote: `Small irritations escalate fast; ${toName} can feel rushed, provoked, or emotionally overwhelmed by ${fromName}'s tone.`,
    };
  }
  if (fromId === 'Mars' && toId === 'Mercury') {
    return {
      summary: `${relPair} sharpens debates into arguments over who is right.`,
      bluntNote: `Conversations turn combative, sarcastic, or overly defensive under stress.`,
    };
  }
  if (fromId === 'Rahu' && ['Sun', 'Moon'].includes(toId)) {
    return {
      summary: `${relPair} creates intensity, confusion, or unrealistic expectations.`,
      bluntNote: `Hard to see each other clearly; cycles of over-idealization followed by sharp disappointment or anxiety.`,
    };
  }
  if (fromId === 'Ketu' && ['Sun', 'Moon'].includes(toId)) {
    return {
      summary: `${relPair} brings emotional detachment, distance, or feeling unseen.`,
      bluntNote: `One side pulls inward or feels misunderstood despite proximity — cold silence replaces confrontation.`,
    };
  }
  if (fromId === 'Jupiter' && ['Moon', 'Sun', 'Mercury', 'Venus', 'Jupiter'].includes(toId)) {
    return {
      summary: `${relPair} expands trust, wisdom, forgiveness, and constructive guidance.`,
      bluntNote: `One of the strongest stabilizing bonds — ${fromName} naturally cushions ${toName}'s blind spots and stress.`,
    };
  }
  if (fromId === 'Venus' && ['Moon', 'Venus', 'Mercury', 'Jupiter'].includes(toId)) {
    return {
      summary: `${relPair} brings genuine warmth, affection, tact, and ease of enjoyment.`,
      bluntNote: `Softens hard edges in daily life; makes forgiving small mistakes noticeably easier.`,
    };
  }
  if (kind === 'conjunction') {
    return tone === 'friction'
      ? {
          summary: `Direct ${fromId}–${toId} conjunction triggers raw, unavoidable friction in the same life area.`,
          bluntNote: `Both push directly on the same theme without much buffer — expect repeated direct clashes unless boundaries are explicit.`,
        }
      : tone === 'supportive'
      ? {
          summary: `Direct ${fromId}–${toId} conjunction fuses similar instincts naturally.`,
          bluntNote: `Strong mutual reinforcement — easy to get on the same page quickly.`,
        }
      : {
          summary: `Direct ${fromId}–${toId} conjunction mixes strengths and competing agendas.`,
          bluntNote: `Magnetic and intense, not passive: works when roles are clear, grates when either tries to dominate.`,
        };
  }
  return tone === 'friction'
    ? {
        summary: `${fromId} pressures ${toId} via ${kind.replace('_', ' ')} — notable incompatibility signal.`,
        bluntNote: `Recurring friction on ${fromId}/${toId} themes; do not assume goodwill alone erases structural tension.`,
      }
    : tone === 'supportive'
    ? {
        summary: `${fromId} supports ${toId} constructively.`,
        bluntNote: `Reliable helper aspect during difficult seasons.`,
      }
    : {
        summary: `${fromId} interacts with ${toId} with mixed results.`,
        bluntNote: `Neither automatic harmony nor automatic hostility — outcome depends on maturity and direct dialogue.`,
      };
}

function houseOverlayToneAndMeaning(
  house: number,
  planet: GrahaId,
  isFocusHouse: boolean,
  targetName: string,
  sourceName: string
): { tone: AspectTone; interpretation: string } {
  const isMal = MALEFICS.has(planet);
  const labelMap: Record<number, string> = {
    1: 'identity & self-confidence',
    2: 'family values, money & speech',
    3: 'courage, siblings & daily communication',
    4: 'home peace, mother & emotional security',
    5: 'joy, children, creativity & pride',
    6: 'daily friction, critique, debts & service',
    7: 'give-and-take, fairness & open rivalry/partnership',
    8: 'hidden tension, control, crisis & deep transformation',
    9: 'father, beliefs, guidance & luck/dharma',
    10: 'career, reputation & authority',
    11: 'friendship, shared gains & social circles',
    12: 'distance, drains, unspoken sacrifice & solitude',
  };
  const theme = labelMap[house] ?? `house ${house}`;

  if (house === 6 || house === 8 || house === 12) {
    return {
      tone: isMal ? 'friction' : 'complex',
      interpretation: isMal
        ? `${sourceName}'s ${planet} lands in ${targetName}'s H${house} (${theme}) — blunt pressure/drain risk.`
        : `${sourceName}'s ${planet} lands in ${targetName}'s H${house} (${theme}) — supportive intent mixed with sensitivity.`,
    };
  }
  if (isFocusHouse) {
    return {
      tone: isMal && planet !== 'Sun' ? 'complex' : 'supportive',
      interpretation: `${sourceName}'s ${planet} directly activates ${targetName}'s key H${house} (${theme})${isMal ? ' — intense, demanding focus.' : ' — constructive, direct bond.'}`,
    };
  }
  return {
    tone: planet === 'Jupiter' || planet === 'Venus' ? 'supportive' : isMal ? 'complex' : 'supportive',
    interpretation: `${sourceName}'s ${planet} falls in ${targetName}'s H${house} (${theme}).`,
  };
}

function pairRelationTone(a: GrahaId, b: GrahaId): { val: number; label: string; tone: AspectTone } {
  if (a === b) return { val: 1, label: `Same lord (${a})`, tone: 'supportive' };
  const r1 = getNaturalRelation(a, b);
  const r2 = getNaturalRelation(b, a);
  if (r1 === 'friend' && r2 === 'friend') return { val: 0.9, label: `Mutual friends (${a}–${b})`, tone: 'supportive' };
  if ((r1 === 'friend' && r2 === 'neutral') || (r1 === 'neutral' && r2 === 'friend')) {
    return { val: 0.45, label: `Supportive (${a}→${r1}, ${b}→${r2})`, tone: 'supportive' };
  }
  if (r1 === 'neutral' && r2 === 'neutral') return { val: 0, label: `Neutral (${a}–${b})`, tone: 'complex' };
  if ((r1 === 'friend' && r2 === 'enemy') || (r1 === 'enemy' && r2 === 'friend')) {
    return { val: -0.4, label: `One-sided friction (${a}→${r1}, ${b}→${r2})`, tone: 'complex' };
  }
  if ((r1 === 'neutral' && r2 === 'enemy') || (r1 === 'enemy' && r2 === 'neutral')) {
    return { val: -0.7, label: `Strained (${a}→${r1}, ${b}→${r2})`, tone: 'friction' };
  }
  return { val: -1, label: `Mutual enemies (${a}–${b})`, tone: 'friction' };
}

/**
 * Computes direct, unvarnished Vedic Relationship Synastry (Whole-Sign House Overlays
 * + Parashari Graha Drishti aspects + Focus House Lord comparisons) for:
 * - Father & Child (H9 / H5 + Sun)
 * - Mother & Child (H4 / H5 + Moon)
 * - Sibling (H3 / H11 + Mars)
 * - Friend (H11 / H7 + Jupiter / Mercury)
 */
export function computeRelationshipSynastry(
  chartA: KundaliChart,
  chartB: KundaliChart,
  mode: RelationshipMode
): RelationshipSynastryReport {
  const meta = RELATIONSHIP_META[mode];
  const nameA = formatProfileName(chartA.input.name) || meta.roleALabel;
  const nameB = formatProfileName(chartB.input.name) || meta.roleBLabel;

  const sensA = assessChartSensitivity(chartA);
  const sensB = assessChartSensitivity(chartB);
  const anyLagnaCusp = sensA.lagnaNearCusp || sensB.lagnaNearCusp;
  const anyMoonBoundary = sensA.moonNearNakBoundary || sensB.moonNearNakBoundary;
  const lagnaPenalty = anyLagnaCusp ? 18 : 0;

  // 1. House Overlays (Whole-Sign)
  const overlaysAInB: HouseOverlayEntry[] = chartA.planets.map((pa) => {
    const intoHouse = ((pa.signIndex - chartB.lagna.signIndex + 12) % 12) + 1;
    const isFocus =
      meta.isDirectional
        ? intoHouse === meta.primaryHouse
        : intoHouse === meta.primaryHouse || intoHouse === meta.secondaryHouse;
    const info = houseOverlayToneAndMeaning(intoHouse, pa.id, isFocus, nameB, nameA);
    return {
      fromPlanet: pa.id,
      fromSign: pa.signName,
      fromHouseOwn: pa.house,
      intoHouseOther: intoHouse,
      intoSignLord: RASHIS[pa.signIndex].lord,
      isFocusHouse: isFocus,
      tone: info.tone,
      interpretation: info.interpretation,
    };
  });

  const overlaysBInA: HouseOverlayEntry[] = chartB.planets.map((pb) => {
    const intoHouse = ((pb.signIndex - chartA.lagna.signIndex + 12) % 12) + 1;
    const isFocus =
      meta.isDirectional
        ? intoHouse === meta.secondaryHouse
        : intoHouse === meta.primaryHouse || intoHouse === meta.secondaryHouse;
    const info = houseOverlayToneAndMeaning(intoHouse, pb.id, isFocus, nameA, nameB);
    return {
      fromPlanet: pb.id,
      fromSign: pb.signName,
      fromHouseOwn: pb.house,
      intoHouseOther: intoHouse,
      intoSignLord: RASHIS[pb.signIndex].lord,
      isFocusHouse: isFocus,
      tone: info.tone,
      interpretation: info.interpretation,
    };
  });

  // 2. Focus House Highlights
  const focusHouseSummary: string[] = [];
  const aInBFocus = overlaysAInB.filter((o) => o.isFocusHouse);
  const bInAFocus = overlaysBInA.filter((o) => o.isFocusHouse);

  if (aInBFocus.length > 0) {
    focusHouseSummary.push(
      `${nameA}'s ${aInBFocus.map((o) => `${o.fromPlanet} (H${o.intoHouseOther})`).join(', ')} directly occupy ${nameB}'s key relationship house.`
    );
  } else {
    focusHouseSummary.push(
      `None of ${nameA}'s planets directly occupy ${nameB}'s H${meta.primaryHouse} — the bond operates more via aspects & house lords than direct overlay.`
    );
  }

  if (bInAFocus.length > 0) {
    focusHouseSummary.push(
      `${nameB}'s ${bInAFocus.map((o) => `${o.fromPlanet} (H${o.intoHouseOther})`).join(', ')} directly occupy ${nameA}'s key relationship house.`
    );
  } else {
    focusHouseSummary.push(
      `None of ${nameB}'s planets directly occupy ${nameA}'s H${meta.isDirectional ? meta.secondaryHouse : meta.primaryHouse}.`
    );
  }

  // 3. Parashari Graha Drishti Cross-Chart Aspects (Focus on meaningful classical planets & tight orbs)
  const aspects: CrossPlanetAspect[] = [];
  const seenPairs = new Set<string>();

  for (const pa of chartA.planets) {
    for (const pb of chartB.planets) {
      const aspAB = getParashariAspect(pa.id, pa.siderealLongitude, pb.siderealLongitude, pa.signIndex, pb.signIndex);
      if (aspAB) {
        const orb = aspectOrb(pa.siderealLongitude, pb.siderealLongitude, aspAB.exactAngle);
        const key = aspAB.kind === 'conjunction' ? `conj-${pa.id}-${pb.id}` : `ab-${pa.id}-${pb.id}-${aspAB.kind}`;
        if (!seenPairs.has(key)) {
          seenPairs.add(key);
          const tone = classifyAspectTone(pa.id, pb.id, aspAB.kind);
          const strength = orb <= 2 ? 'exact' : orb <= 6 ? 'tight' : orb <= 12 ? 'moderate' : 'sign_only';
          const expl = bluntAspectExplanation(mode, nameA, pa.id, nameB, pb.id, aspAB.kind, tone);
          const baseConf = aspAB.isNodeSpecial ? 60 : strength === 'exact' || strength === 'tight' ? 86 : 74;
          aspects.push({
            id: key,
            direction: aspAB.kind === 'conjunction' ? 'mutual_conj' : 'AtoB',
            fromName: nameA,
            fromPlanet: pa.id,
            fromSign: pa.signName,
            toName: nameB,
            toPlanet: pb.id,
            toSign: pb.signName,
            aspectKind: aspAB.kind,
            aspectLabel: aspAB.label,
            orbDeg: orb,
            strength,
            tone,
            isNodeSpecialAspect: aspAB.isNodeSpecial,
            summary: expl.summary,
            bluntNote: expl.bluntNote,
            confidence: makeConfidence(
              baseConf - (aspAB.kind === 'conjunction' || aspAB.isNodeSpecial ? 0 : 0) - (anyMoonBoundary && (pa.id === 'Moon' || pb.id === 'Moon') ? 10 : 0),
              aspAB.isNodeSpecial ? 'Parashari nodal 5/9 aspect commentary (school-dependent)' : 'BPHS Parashari Graha Drishti (sign-based full aspects)',
              [
                ...(aspAB.isNodeSpecial ? ['Not all Vedic lineages accept Rahu/Ketu 5th & 9th aspects.'] : []),
                `Orb from exact aspect degree: ${orb.toFixed(2)}° (${strength}).`,
              ]
            ),
          });
        }
      }

      // Skip reverse if same-sign conjunction already captured symmetrically
      if (pa.signIndex !== pb.signIndex) {
        const aspBA = getParashariAspect(pb.id, pb.siderealLongitude, pa.siderealLongitude, pb.signIndex, pa.signIndex);
        if (aspBA) {
          const orb = aspectOrb(pb.siderealLongitude, pa.siderealLongitude, aspBA.exactAngle);
          const key = `ba-${pb.id}-${pa.id}-${aspBA.kind}`;
          if (!seenPairs.has(key)) {
            seenPairs.add(key);
            const tone = classifyAspectTone(pb.id, pa.id, aspBA.kind);
            const strength = orb <= 2 ? 'exact' : orb <= 6 ? 'tight' : orb <= 12 ? 'moderate' : 'sign_only';
            const expl = bluntAspectExplanation(mode, nameB, pb.id, nameA, pa.id, aspBA.kind, tone);
            const baseConf = aspBA.isNodeSpecial ? 60 : strength === 'exact' || strength === 'tight' ? 86 : 74;
            aspects.push({
              id: key,
              direction: 'BtoA',
              fromName: nameB,
              fromPlanet: pb.id,
              fromSign: pb.signName,
              toName: nameA,
              toPlanet: pa.id,
              toSign: pa.signName,
              aspectKind: aspBA.kind,
              aspectLabel: aspBA.label,
              orbDeg: orb,
              strength,
              tone,
              isNodeSpecialAspect: aspBA.isNodeSpecial,
              summary: expl.summary,
              bluntNote: expl.bluntNote,
              confidence: makeConfidence(
                baseConf - (anyMoonBoundary && (pa.id === 'Moon' || pb.id === 'Moon') ? 10 : 0),
                aspBA.isNodeSpecial ? 'Parashari nodal 5/9 aspect commentary (school-dependent)' : 'BPHS Parashari Graha Drishti (sign-based full aspects)',
                [
                  ...(aspBA.isNodeSpecial ? ['Not all Vedic lineages accept Rahu/Ketu 5th & 9th aspects.'] : []),
                  `Orb from exact aspect degree: ${orb.toFixed(2)}° (${strength}).`,
                ]
              ),
            });
          }
        }
      }
    }
  }

  // Sort aspects: key karakas & tight orbs & friction/supportive first
  const karakaSet = new Set<GrahaId>([...meta.karakas, 'Moon', 'Sun', 'Saturn', 'Mars', 'Jupiter']);
  const priorityScore = (a: CrossPlanetAspect) =>
    (a.strength === 'exact' ? 40 : a.strength === 'tight' ? 28 : a.strength === 'moderate' ? 14 : 4) +
    (karakaSet.has(a.fromPlanet) && karakaSet.has(a.toPlanet) ? 16 : 0) +
    (a.aspectKind === 'conjunction' ? 12 : 0) +
    (a.tone === 'friction' ? 10 : a.tone === 'supportive' ? 8 : 0) -
    (a.isNodeSpecialAspect ? 10 : 0);

  aspects.sort((a, b) => priorityScore(b) - priorityScore(a));
  const frictionAspects = aspects.filter((a) => a.tone === 'friction');
  const supportiveAspects = aspects.filter((a) => a.tone === 'supportive');

  // 4. Key Functional House Lord Comparisons
  const lagnaA = getHouseLord(chartA, 1);
  const lagnaB = getHouseLord(chartB, 1);
  const moonLordA = RASHIS[chartA.planets.find((p) => p.id === 'Moon')!.signIndex].lord;
  const moonLordB = RASHIS[chartB.planets.find((p) => p.id === 'Moon')!.signIndex].lord;
  const primA = getHouseLord(chartA, meta.primaryHouse);
  const primB = getHouseLord(chartB, meta.primaryHouse);
  const secA = getHouseLord(chartA, meta.secondaryHouse);
  const secB = getHouseLord(chartB, meta.secondaryHouse);

  const lLagna = pairRelationTone(lagnaA, lagnaB);
  const lMoon = pairRelationTone(moonLordA, moonLordB);
  const lPrimary = pairRelationTone(meta.isDirectional ? secA : primA, primB);
  const lSecondary = pairRelationTone(primA, meta.isDirectional ? lagnaB : secB);

  const lordComparisons = [
    { label: 'Lagna Lord (Core Self)', lordA: lagnaA, lordB: lagnaB, relationLabel: lLagna.label, tone: lLagna.tone },
    { label: 'Moon Sign Lord (Mind)', lordA: moonLordA, lordB: moonLordB, relationLabel: lMoon.label, tone: lMoon.tone },
    {
      label: meta.isDirectional
        ? `${meta.roleALabel} H${meta.secondaryHouse} ↔ ${meta.roleBLabel} H${meta.primaryHouse}`
        : `H${meta.primaryHouse} Lords (${meta.label})`,
      lordA: meta.isDirectional ? secA : primA,
      lordB: primB,
      relationLabel: lPrimary.label,
      tone: lPrimary.tone,
    },
    {
      label: meta.isDirectional
        ? `${meta.roleALabel} H${meta.primaryHouse} ↔ ${meta.roleBLabel} Lagna`
        : `H${meta.secondaryHouse} Lords (Support)`,
      lordA: primA,
      lordB: meta.isDirectional ? lagnaB : secB,
      relationLabel: lSecondary.label,
      tone: lSecondary.tone,
    },
  ];

  // 5. Blunt Quantitative Sub-Scores
  const tightSupport = supportiveAspects.filter((a) => a.strength === 'exact' || a.strength === 'tight').length;
  const tightFriction = frictionAspects.filter((a) => a.strength === 'exact' || a.strength === 'tight').length;
  const dusthanaMalefics = [...overlaysAInB, ...overlaysBInA].filter(
    (o) => [6, 8, 12].includes(o.intoHouseOther) && MALEFICS.has(o.fromPlanet)
  ).length;
  const focusSupport = [...aInBFocus, ...bInAFocus].filter((o) => o.tone === 'supportive').length;

  const trust = clampScore(54 + lMoon.val * 16 + lPrimary.val * 10 + tightSupport * 4.5 - tightFriction * 5.5 - dusthanaMalefics * 2.5);
  const communication = clampScore(52 + lLagna.val * 14 + pairRelationTone(RASHIS[chartA.planets.find((p) => p.id === 'Mercury')!.signIndex].lord, RASHIS[chartB.planets.find((p) => p.id === 'Mercury')!.signIndex].lord).val * 18 + tightSupport * 3 - tightFriction * 4);
  const friction = clampScore(26 + tightFriction * 11 + dusthanaMalefics * 6 + (lMoon.val < 0 ? 12 : 0) + (lLagna.val < 0 ? 10 : 0) - tightSupport * 3.5);
  const support = clampScore(52 + focusSupport * 10 + lPrimary.val * 12 + lSecondary.val * 10 + tightSupport * 4 - dusthanaMalefics * 3.5);

  const overallScore = clampScore(trust * 0.28 + communication * 0.22 + support * 0.28 + (100 - friction) * 0.22);

  const subScores: RelationshipSubScore[] = [
    {
      id: 'trust',
      label: 'Trust & Emotional Bond',
      score: trust,
      invertedMeaning: false,
      tone: trust >= 65 ? 'good' : trust >= 46 ? 'mixed' : 'bad',
      detail: trust >= 65 ? 'Strong emotional goodwill and comfort.' : trust >= 46 ? 'Conditional trust — holds in calm periods, tested under stress.' : 'Low emotional safety; guardedness or skepticism runs high.',
    },
    {
      id: 'communication',
      label: 'Communication',
      score: communication,
      invertedMeaning: false,
      tone: communication >= 65 ? 'good' : communication >= 46 ? 'mixed' : 'bad',
      detail: communication >= 65 ? 'Direct understanding with minimal distortion.' : communication >= 46 ? 'Functional practically, awkward emotionally.' : 'Frequent misinterpretation, sharp tone, or talking past each other.',
    },
    {
      id: 'friction',
      label: 'Clash / Control Risk',
      score: friction,
      invertedMeaning: true,
      tone: friction >= 62 ? 'bad' : friction >= 42 ? 'mixed' : 'good',
      detail: friction >= 62 ? 'High conflict or power-struggle load (higher = worse).' : friction >= 42 ? 'Moderate friction points that flare under pressure.' : 'Low structural clash load — easy recovery.',
    },
    {
      id: 'support',
      label: 'Practical Support',
      score: support,
      invertedMeaning: false,
      tone: support >= 65 ? 'good' : support >= 46 ? 'mixed' : 'bad',
      detail: support >= 65 ? 'Reliable tangible backing & shared upside.' : support >= 46 ? 'Selective help — works when expectations stay clear.' : 'Effort feels one-sided or drains more than it gives.',
    },
  ];

  // 6. Blunt Hard Truths & Concrete Strengths (No Diplomacy!)
  const hardTruths: string[] = [];
  for (const fa of frictionAspects.slice(0, 4)) {
    hardTruths.push(`${fa.fromName}'s ${fa.fromPlanet} ${fa.aspectLabel} → ${fa.toName}'s ${fa.toPlanet} (${fa.orbDeg}° orb): ${fa.bluntNote}`);
  }
  if (dusthanaMalefics >= 3) {
    hardTruths.push(
      `${dusthanaMalefics} cross-chart malefic overlays land in Dusthana houses (6th/8th/12th) — expect recurring irritation, hidden expectations, or energy drain if boundaries are loose.`
    );
  }
  if (lMoon.val < 0) {
    hardTruths.push(
      `Moon-sign lords (${moonLordA} & ${moonLordB}) are unfriendly — fundamentally different emotional needs under stress.`
    );
  }
  if (lLagna.val < 0) {
    hardTruths.push(
      `Lagna lords (${lagnaA} & ${lagnaB}) clash naturally — core life temperaments pull in different directions.`
    );
  }
  if (hardTruths.length === 0) {
    hardTruths.push('No harsh tight malefic cross-aspects detected — friction will stem mainly from real-life choices or transit Dashas rather than core chart hostility.');
  }

  const realStrengths: string[] = [];
  for (const sa of supportiveAspects.slice(0, 4)) {
    realStrengths.push(`${sa.fromName}'s ${sa.fromPlanet} ${sa.aspectLabel} → ${sa.toName}'s ${sa.toPlanet} (${sa.orbDeg}° orb): ${sa.summary}`);
  }
  if (focusSupport > 0) {
    realStrengths.push(`${focusSupport} supportive planet overlay(s) land directly in the core ${meta.label} house (H${meta.primaryHouse}/H${meta.secondaryHouse}).`);
  }
  if (lMoon.val >= 0.45) {
    realStrengths.push(`Moon-sign lords (${moonLordA} & ${moonLordB}) cooperate naturally, easing day-to-day mood recovery.`);
  }
  if (realStrengths.length === 0) {
    realStrengths.push('Very few automatic benefic links — this bond requires deliberate effort, respect, and clear boundaries rather than effortless chemistry.');
  }

  const verdictTone: RelationshipSynastryReport['verdictTone'] =
    overallScore >= 68 && friction < 55
      ? 'strong'
      : overallScore >= 48
      ? 'mixed'
      : 'caution';

  const verdictLabel =
    verdictTone === 'strong'
      ? 'Structurally Strong Bond'
      : verdictTone === 'mixed'
      ? 'Mixed — Clear Tradeoffs'
      : 'High Friction — Guard Boundaries';

  const bluntVerdict =
    verdictTone === 'strong'
      ? `Overall score ${overallScore}/100. Strong structural support outweighs the friction points below — still review any specific clash aspects honestly.`
      : verdictTone === 'mixed'
      ? `Overall score ${overallScore}/100. Neither effortless nor broken: real strengths exist alongside sharp planetary pressure points listed below. Manage the hard aspects directly.`
      : `Overall score ${overallScore}/100. Significant classical friction (clash risk ${friction}/100). Expect recurring misunderstandings or control struggles unless expectations and space are managed firmly.`;

  const auditNotes: string[] = [
    ...sensA.notes.map((n) => `${nameA}: ${n}`),
    ...sensB.notes.map((n) => `${nameB}: ${n}`),
    'Whole-Sign house overlays & BPHS Parashari Graha Drishti (not Western orb-only synastry).',
    'Research output — intentionally blunt with no diplomatic softening. Charts show structural tendencies, not fixed destiny.',
  ];

  const overallConfidence = makeConfidence(
    80 - lagnaPenalty - (anyMoonBoundary ? 10 : 0),
    'BPHS Whole-Sign House Overlays, Parashari Graha Drishti & Naisargika Maitri',
    auditNotes
  );

  return {
    mode,
    meta,
    nameA,
    nameB,
    chartA,
    chartB,
    overallScore,
    verdictLabel,
    verdictTone,
    bluntVerdict,
    subScores,
    overlaysAInB,
    overlaysBInA,
    focusHouseSummary,
    aspects,
    frictionAspects,
    supportiveAspects,
    hardTruths,
    realStrengths,
    lordComparisons,
    overallConfidence,
    auditNotes,
  };
}
