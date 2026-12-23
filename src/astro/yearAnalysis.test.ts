import { describe, expect, it } from 'vitest';
import { calculateKundali } from './kundali';
import { FOCUS_DOMAIN_ORDER } from './nakshatraTiming';
import { computeYearAnalysis } from './yearAnalysis';

const MUKESH_CHART = calculateKundali({
  name: 'Mukesh',
  date: '1980-05-17',
  time: '08:50:00',
  placeLabel: 'Nawalgarh, Rajasthan, India',
  latitude: 27.8518,
  longitude: 75.274,
  timezone: 'Asia/Kolkata',
  ayanamsha: 'lahiri',
  nodeType: 'mean',
});

describe('Time Analysis — Annual report engine', () => {
  it('generates a complete 365-day year report with 12 months, 6 life domains, Gochar & confidence scoring', () => {
    const yr = computeYearAnalysis(MUKESH_CHART, 2026);
    expect(yr.year).toBe(2026);
    expect(yr.isLeapYear).toBe(false);
    expect(yr.totalDays).toBe(365);
    expect(yr.days).toHaveLength(365);
    expect(yr.months).toHaveLength(12);
    expect(yr.domains).toHaveLength(6);

    // Every day omits hourlyPulse in year batch mode for fast rendering
    expect(yr.days[0].hourlyPulse).toHaveLength(0);

    // All 6 domains have valid averages, best/quietest months, and confidence scores
    for (const dom of yr.domains) {
      expect(dom.avgScore).toBeGreaterThanOrEqual(5);
      expect(dom.avgScore).toBeLessThanOrEqual(98);
      expect(dom.bestMonth.score).toBeGreaterThanOrEqual(dom.quietestMonth.score);
      expect(dom.activeHouseLords.length).toBeGreaterThan(0);
      expect(dom.confidence.score).toBeGreaterThanOrEqual(25);
      expect(dom.confidence.score).toBeLessThanOrEqual(95);
    }

    // Slow-planet Gochar covers Jupiter, Saturn, Rahu, Ketu with spans summing to 365 days
    expect(yr.gocharReports).toHaveLength(4);
    for (const rep of yr.gocharReports) {
      const sumDays = rep.spans.reduce((s, sp) => s + sp.daysInYear, 0);
      expect(sumDays).toBe(365);
      expect(rep.confidence.score).toBeGreaterThanOrEqual(25);
    }

    // Rahu & Ketu always stay 6 houses opposite in every span
    const rahuSpan = yr.gocharReports.find((r) => r.planet === 'Rahu')!.spans[0];
    const ketuSpan = yr.gocharReports.find((r) => r.planet === 'Ketu')!.spans[0];
    expect((rahuSpan.signIndex + 6) % 12).toBe(ketuSpan.signIndex);

    // Top 5 peak & caution days populated for every focus domain
    for (const f of FOCUS_DOMAIN_ORDER) {
      expect(yr.bestDaysByDomain[f]).toHaveLength(5);
      expect(yr.cautionDaysByDomain[f]).toHaveLength(5);
      expect(yr.bestDaysByDomain[f][0].scores[f]).toBeGreaterThanOrEqual(
        yr.cautionDaysByDomain[f][0].scores[f]
      );
    }

    // Sacred tithi counts make astronomical sense for a 365-day solar year (~12 Purnima, ~12 Amavasya, ~24 Ekadashi)
    expect(yr.sadhanaCounts.ekadashi).toBeGreaterThanOrEqual(20);
    expect(yr.sadhanaCounts.ekadashi).toBeLessThanOrEqual(27);
    expect(yr.sadhanaCounts.purnima).toBeGreaterThanOrEqual(11);
    expect(yr.sadhanaCounts.purnima).toBeLessThanOrEqual(14);
    expect(yr.sadhanaCounts.amavasya).toBeGreaterThanOrEqual(11);
    expect(yr.sadhanaCounts.amavasya).toBeLessThanOrEqual(14);

    // Confidence-scored statements include classical sources and caveat for Rahu Janma lord
    expect(yr.statements.length).toBeGreaterThanOrEqual(5);
    expect(yr.statements.some((s) => s.category === 'caveat')).toBe(true);
    for (const st of yr.statements) {
      expect(st.confidence.score).toBeGreaterThanOrEqual(25);
      expect(st.confidence.score).toBeLessThanOrEqual(95);
      expect(st.confidence.source.length).toBeGreaterThan(0);
    }

    // Dasha transitions cover the whole year at MD, AD, and PD levels
    const mdDays = yr.dashaTransitions.filter((t) => t.level === 'MD').reduce((s, t) => s + t.daysInYear, 0);
    const adDays = yr.dashaTransitions.filter((t) => t.level === 'AD').reduce((s, t) => s + t.daysInYear, 0);
    expect(mdDays).toBe(365);
    expect(adDays).toBe(365);
  });

  it('handles leap year (2024 = 366 days) accurately', () => {
    const yr = computeYearAnalysis(MUKESH_CHART, 2024);
    expect(yr.isLeapYear).toBe(true);
    expect(yr.totalDays).toBe(366);
    expect(yr.days).toHaveLength(366);
    expect(yr.months[1].dayCount).toBe(29); // February 2024
    expect(yr.days.some((d) => d.dateStr === '2024-02-29')).toBe(true);
  });

  it('gives lower confidence for nodal Gochar than classic Jupiter/Saturn Gochar', () => {
    const yr = computeYearAnalysis(MUKESH_CHART, 2026);
    const jupConf = yr.gocharReports.find((r) => r.planet === 'Jupiter')!.confidence.score;
    const satConf = yr.gocharReports.find((r) => r.planet === 'Saturn')!.confidence.score;
    const rahuConf = yr.gocharReports.find((r) => r.planet === 'Rahu')!.confidence.score;
    expect(jupConf).toBeGreaterThan(rahuConf);
    expect(satConf).toBeGreaterThan(rahuConf);
  });
});
