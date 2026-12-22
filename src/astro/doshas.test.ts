import { describe, expect, it } from 'vitest';
import { computeVimshottariDasha } from './dasha';
import {
  ALL_DOSHA_ENTRIES,
  DOSHA_BY_ID,
  KAAL_SARP_VARIANTS,
  analyzeNatalDoshas,
  buildOverallDoshaSummary,
  enrichMatchDoshas,
} from './doshas';
import { calculateKundali } from './kundali';
import { calculateMatchFromInputs } from './matchmaking';
import { computeNavamsaChart } from './navamsa';
import type { BirthInput } from './types';

const INDIA_1947: BirthInput = {
  name: 'India Independence',
  date: '1947-08-15',
  time: '00:00:00',
  placeLabel: 'New Delhi, Delhi, India',
  latitude: 28.6139,
  longitude: 77.209,
  timezone: 'Asia/Kolkata',
  ayanamsha: 'lahiri',
  nodeType: 'mean',
};

const NAWALGARH_1980: BirthInput = {
  name: 'Nawalgarh Ref',
  date: '1980-05-17',
  time: '08:50:00',
  placeLabel: 'Nawalgarh, Rajasthan, India',
  latitude: 27.8518,
  longitude: 75.274,
  timezone: 'Asia/Kolkata',
  ayanamsha: 'lahiri',
  nodeType: 'mean',
};

describe('SQLite-exported Dosha knowledge base', () => {
  it('contains all 20 core doshas and all 12 Kaal Sarp variants with impacts and remedies', () => {
    expect(ALL_DOSHA_ENTRIES.length).toBe(20);
    expect(KAAL_SARP_VARIANTS.length).toBe(12);
    for (const d of ALL_DOSHA_ENTRIES) {
      expect(d.impacts.length).toBeGreaterThan(0);
      expect(d.remedies.length).toBeGreaterThan(0);
      expect(d.sources.length).toBeGreaterThan(0);
    }
    expect(DOSHA_BY_ID.nadi).toBeDefined();
    expect(DOSHA_BY_ID.kaal_sarp).toBeDefined();
    expect(DOSHA_BY_ID.manglik).toBeDefined();
    expect(DOSHA_BY_ID.kendradhipati).toBeDefined();
    expect(DOSHA_BY_ID.shani_mangal).toBeDefined();
    expect(DOSHA_BY_ID.surya_shani).toBeDefined();
    expect(DOSHA_BY_ID.papakartari).toBeDefined();
  });
});

describe('Natal dosha detection engine', () => {
  it('evaluates all 15 natal doshas cleanly for the India Independence chart', () => {
    const chart = calculateKundali(INDIA_1947);
    const report = analyzeNatalDoshas(chart);
    expect(report.all).toHaveLength(15);
    expect(report.activeCount + report.mitigatedCount).toBe(report.detected.length);
    const manglik = report.all.find((d) => d.id === 'manglik')!;
    expect(manglik.present).toBe(true);
    const shrapit = report.all.find((d) => d.id === 'shrapit')!;
    expect(shrapit.present).toBe(false);
    const gandmool = report.all.find((d) => d.id === 'gandmool')!;
    expect(gandmool.present).toBe(false);
    const kaalSarp = report.all.find((d) => d.id === 'kaal_sarp')!;
    expect(kaalSarp.present).toBe(true);
    expect(kaalSarp.variantLabel).toContain('Anant');
  });

  it('detects Guru Chandal, Angarak, Shrapit, Kendradhipati, Shani–Mangal, D9 protection & Dasha timing for 1980 Nawalgarh', () => {
    const chart = calculateKundali(NAWALGARH_1980);
    const navamsa = computeNavamsaChart(chart);
    const dasha = computeVimshottariDasha(chart, {
      yearBasis: 'gregorian',
      asOfDate: new Date('2026-12-22T00:00:00Z'),
    });
    const report = analyzeNatalDoshas(chart, { navamsa, dasha });

    expect(report.all.find((d) => d.id === 'guru_chandal')?.present).toBe(true);
    expect(report.all.find((d) => d.id === 'angarak')?.present).toBe(true);
    expect(report.all.find((d) => d.id === 'shrapit')?.effectiveState).toBe('cancelled');
    expect(report.all.find((d) => d.id === 'kendradhipati')?.present).toBe(true);
    expect(report.all.find((d) => d.id === 'kendradhipati')?.timingState).toBe('sub_period');
    expect(report.all.find((d) => d.id === 'shani_mangal')?.present).toBe(true);
    expect(report.all.find((d) => d.id === 'shani_mangal')?.timingState).toBe('triggered');
    expect(report.d9ProtectedCount).toBe(4);
    expect(report.combustPlanets).toEqual([{ id: 'Mercury', separationDeg: 4.55 }]);
    expect(report.all.find((d) => d.id === 'gandmool')?.present).toBe(false);
  });

  it('enriches Match Making doshas using Purush / Prakriti terminology', () => {
    const match = calculateMatchFromInputs(INDIA_1947, NAWALGARH_1980);
    const enriched = enrichMatchDoshas(match);
    expect(enriched.length).toBeGreaterThanOrEqual(3);
    for (const item of enriched) {
      expect(item.knowledge.remedies.length).toBeGreaterThan(0);
      expect(item.detectedReason).not.toMatch(/Partner 1|Partner 2|Groom|Bride/i);
      expect(['clear', 'cancelled', 'partial', 'active']).toContain(item.effectiveState);
      expect(item.conclusionHeadline.length).toBeGreaterThan(5);
      expect(item.actionHint.length).toBeGreaterThan(5);
    }
    const summary = buildOverallDoshaSummary(enriched, 'match');
    expect(['clear', 'manageable', 'review']).toContain(summary.tone);
    expect(summary.headline.length).toBeGreaterThan(10);
  });

  it('produces unambiguous cancelled vs active verdicts for mutual Manglik and identical-chart Nadi', () => {
    // Same Manglik chart matched against itself => Manglik mutually cancelled, Nadi active!
    const selfMatch = calculateMatchFromInputs(INDIA_1947, INDIA_1947);
    const enriched = enrichMatchDoshas(selfMatch);
    const manglik = enriched.find((d) => d.id === 'manglik')!;
    const nadi = enriched.find((d) => d.id === 'nadi')!;
    expect(manglik.effectiveState).toBe('cancelled');
    expect(manglik.statusLabel).toBe('Cancelled');
    expect(nadi.effectiveState).toBe('active');
    expect(nadi.statusLabel).toBe('Fully Active');
    const summary = buildOverallDoshaSummary(enriched, 'match');
    expect(summary.tone).toBe('review');
    expect(summary.cancelledNames).toContain('Manglik (Kuja) Dosha');
    expect(summary.activeNames).toContain('Nadi Dosha');
  });
});
