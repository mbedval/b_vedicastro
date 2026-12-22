import { computeDignity, RASHIS } from './constants';
import { formatDms, normalizeDeg } from './ayanamsha';
import type { GrahaId, GrahaPosition, KundaliChart, LagnaInfo } from './types';

const NAVAMSA_SPAN_DEG = 30 / 9; // 3° 20′ = 3.333333...°

/**
 * Computes the D9 Navamsa sign index (0=Aries .. 11=Pisces) for any sidereal longitude.
 * Classical continuous division: 108 navamsas across 360° (Fire starts Aries,
 * Earth starts Capricorn, Air starts Libra, Water starts Cancer).
 */
export function getNavamsaSignIndex(siderealDeg: number): number {
  const norm = normalizeDeg(siderealDeg);
  return Math.floor(norm / NAVAMSA_SPAN_DEG) % 12;
}

/**
 * Computes the effective longitude inside the D9 sign (0..30°) so DMS display
 * and chart badges remain meaningful inside the Navamsa chart.
 */
export function getNavamsaDegreeInSign(siderealDeg: number): number {
  const norm = normalizeDeg(siderealDeg);
  const offset = norm % NAVAMSA_SPAN_DEG;
  return offset * 9;
}

export interface VargottamaInfo {
  lagna: boolean;
  planets: GrahaId[];
}

export interface NavamsaChartResult {
  /** Synthetic KundaliChart representing D9 positions so North/South Indian SVGs reuse cleanly */
  chart: KundaliChart;
  vargottama: VargottamaInfo;
  d9SignByGraha: Record<GrahaId, number>;
  d9SignNameByGraha: Record<GrahaId, string>;
}

/**
 * Builds the complete D9 Navamsa chart from an existing D1 KundaliChart.
 */
export function computeNavamsaChart(d1: KundaliChart): NavamsaChartResult {
  const lagnaD9Index = getNavamsaSignIndex(d1.lagna.siderealLongitude);
  const lagnaD9Deg = getNavamsaDegreeInSign(d1.lagna.siderealLongitude);
  const lagnaD9Rashi = RASHIS[lagnaD9Index];

  const lagna: LagnaInfo = {
    ...d1.lagna,
    siderealLongitude: lagnaD9Index * 30 + lagnaD9Deg,
    signIndex: lagnaD9Index,
    signName: lagnaD9Rashi.name,
    signSanskrit: lagnaD9Rashi.sanskrit,
    signLord: lagnaD9Rashi.lord,
    degreeInSign: lagnaD9Deg,
    dmsInSign: formatDms(lagnaD9Deg),
  };

  const vargottamaPlanets: GrahaId[] = [];
  const d9SignByGraha = {} as Record<GrahaId, number>;
  const d9SignNameByGraha = {} as Record<GrahaId, string>;

  const planets: GrahaPosition[] = d1.planets.map((p) => {
    const signIndex = getNavamsaSignIndex(p.siderealLongitude);
    const degreeInSign = getNavamsaDegreeInSign(p.siderealLongitude);
    const rashi = RASHIS[signIndex];
    const house = ((signIndex - lagnaD9Index + 12) % 12) + 1;
    const dignity = computeDignity(p.id, signIndex, degreeInSign);

    d9SignByGraha[p.id] = signIndex;
    d9SignNameByGraha[p.id] = rashi.name;
    if (signIndex === p.signIndex) {
      vargottamaPlanets.push(p.id);
    }

    return {
      ...p,
      siderealLongitude: signIndex * 30 + degreeInSign,
      signIndex,
      signName: rashi.name,
      signSanskrit: rashi.sanskrit,
      signLord: rashi.lord,
      degreeInSign,
      dmsInSign: formatDms(degreeInSign),
      house,
      dignity,
    };
  });

  const houses = Array.from({ length: 12 }, (_, idx) => {
    const house = idx + 1;
    const signIndex = (lagnaD9Index + idx) % 12;
    const rashi = RASHIS[signIndex];
    return {
      house,
      signIndex,
      signNumber: rashi.number,
      signName: rashi.name,
      signSanskrit: rashi.sanskrit,
      signLord: rashi.lord,
      planets: planets.filter((p) => p.house === house),
    };
  });

  const rashis = RASHIS.map((rashi) => ({
    signIndex: rashi.index,
    signNumber: rashi.number,
    signName: rashi.name,
    signSanskrit: rashi.sanskrit,
    isLagna: rashi.index === lagnaD9Index,
    planets: planets.filter((p) => p.signIndex === rashi.index),
  }));

  return {
    chart: {
      ...d1,
      lagna,
      planets,
      houses,
      rashis,
    },
    vargottama: {
      lagna: lagnaD9Index === d1.lagna.signIndex,
      planets: vargottamaPlanets,
    },
    d9SignByGraha,
    d9SignNameByGraha,
  };
}

/**
 * Returns true if two planets occupy different signs in D9 Navamsa
 * (commonly checked as a softening/protection factor for D1 conjunction doshas).
 */
export function areSeparatedInD9(
  navamsa: NavamsaChartResult,
  a: GrahaId,
  b: GrahaId
): boolean {
  return navamsa.d9SignByGraha[a] !== navamsa.d9SignByGraha[b];
}
