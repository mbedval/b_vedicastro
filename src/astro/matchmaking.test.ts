import { describe, expect, it } from 'vitest';
import { calculateMatchFromInputs, getNaturalRelation, matchKundalis } from './matchmaking';
import { calculateKundali } from './kundali';
import type { BirthInput } from './types';

const BASE_P1: BirthInput = {
  name: 'Purush',
  date: '1992-04-12',
  time: '09:15:00',
  placeLabel: 'New Delhi, Delhi, India',
  latitude: 28.6139,
  longitude: 77.209,
  timezone: 'Asia/Kolkata',
  ayanamsha: 'lahiri',
  nodeType: 'mean',
};

const BASE_P2: BirthInput = {
  name: 'Prakriti',
  date: '1994-08-22',
  time: '14:40:00',
  placeLabel: 'Mumbai, Maharashtra, India',
  latitude: 19.076,
  longitude: 72.8777,
  timezone: 'Asia/Kolkata',
  ayanamsha: 'lahiri',
  nodeType: 'mean',
};

describe('Ashtakoota matchmaking engine', () => {
  it('returns all 8 Kootas summing cleanly to totalPoints out of 36', () => {
    const report = calculateMatchFromInputs(BASE_P1, BASE_P2);
    expect(report.kootas).toHaveLength(8);
    const maxSum = report.kootas.reduce((s, k) => s + k.maxPoints, 0);
    const ptsSum = report.kootas.reduce((s, k) => s + k.points, 0);
    expect(maxSum).toBe(36);
    expect(report.totalPoints).toBe(ptsSum);
    expect(report.totalPoints).toBeGreaterThanOrEqual(0);
    expect(report.totalPoints).toBeLessThanOrEqual(36);
  });

  it('produces identical birth chart match with Nadi Dosha and full Varna/Vashya/Gana/Yoni/Maitri/Bhakoot', () => {
    const chart = calculateKundali(BASE_P1);
    const report = matchKundalis(chart, chart);
    const byId = Object.fromEntries(report.kootas.map((k) => [k.id, k]));

    expect(byId.varna.points).toBe(1);
    expect(byId.vashya.points).toBe(2);
    expect(byId.tara.points).toBe(3);
    expect(byId.yoni.points).toBe(4);
    expect(byId.maitri.points).toBe(5);
    expect(byId.gana.points).toBe(6);
    expect(byId.bhakoot.points).toBe(7);
    expect(byId.nadi.points).toBe(0); // same Nadi => Nadi Dosha
    expect(report.totalPoints).toBe(28);
    expect(report.doshas.find((d) => d.id === 'nadi')?.present).toBe(true);
    // All planets in same sign => none should be unfriendly
    expect(report.unfriendlySummary).toHaveLength(0);
  });

  it('implements classical Naisargika Maitri planetary relationships accurately', () => {
    expect(getNaturalRelation('Sun', 'Moon')).toBe('friend');
    expect(getNaturalRelation('Sun', 'Jupiter')).toBe('friend');
    expect(getNaturalRelation('Sun', 'Saturn')).toBe('enemy');
    expect(getNaturalRelation('Sun', 'Mercury')).toBe('neutral');
    expect(getNaturalRelation('Jupiter', 'Venus')).toBe('enemy');
    expect(getNaturalRelation('Mercury', 'Venus')).toBe('friend');
    expect(getNaturalRelation('Saturn', 'Mars')).toBe('enemy');
    expect(getNaturalRelation('Moon', 'Mercury')).toBe('friend');
    expect(getNaturalRelation('Mercury', 'Moon')).toBe('enemy'); // asymmetric classical rule!
  });

  it('populates key lords, all 9 planet comparisons, and summary buckets', () => {
    const report = calculateMatchFromInputs(BASE_P1, BASE_P2);
    expect(report.keyLordComparisons).toHaveLength(3);
    expect(report.planetComparisons).toHaveLength(9);
    const categorizedCount =
      report.friendlySummary.length +
      report.neutralSummary.length +
      report.unfriendlySummary.length;
    expect(categorizedCount).toBe(11); // 2 non-duplicate key lords + 9 planets
  });

  it('correctly reports Manglik balance when both partners have identical Manglik chart', () => {
    const report = calculateMatchFromInputs(BASE_P1, BASE_P1);
    const manglik = report.doshas.find((d) => d.id === 'manglik')!;
    if (manglik.present) {
      expect(manglik.cancelled).toBe(true);
    } else {
      expect(manglik.cancelled).toBe(false);
    }
  });
});
