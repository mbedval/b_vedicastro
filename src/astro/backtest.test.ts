import { describe, expect, it } from 'vitest';
import {
  REFERENCE_PROFILES,
  referenceProfileToBirthInput,
  runBacktest,
} from './backtest';

describe('Historical Backtest Lab engine', () => {
  it('loads all 5 verified public-domain reference profiles with events from SQLite export', () => {
    expect(REFERENCE_PROFILES.length).toBe(5);
    for (const p of REFERENCE_PROFILES) {
      expect(p.events.length).toBeGreaterThanOrEqual(5);
      expect(['AA', 'A', 'B']).toContain(p.roddenRating);
    }
  });

  it('runs complete backtest cleanly across all 5 leaders including 1879 historical timezone (Einstein)', () => {
    for (const profile of REFERENCE_PROFILES) {
      const report = runBacktest(referenceProfileToBirthInput(profile), profile.events, {
        asOfDate: new Date('2026-12-22T00:00:00Z'),
      });
      expect(report.mahadashaSpectrum).toHaveLength(9);
      expect(report.allPhases.length).toBeGreaterThan(50);
      expect(report.eventResults).toHaveLength(profile.events.length);
      expect(report.metrics.hits + report.metrics.partials + report.metrics.misses).toBe(
        profile.events.length
      );
      expect(report.metrics.hitRatePct).toBeGreaterThanOrEqual(0);
      expect(report.metrics.hitRatePct).toBeLessThanOrEqual(100);
      // Every event should map to an actual MD–AD phase
      for (const r of report.eventResults) {
        expect(r.phase).not.toBeNull();
      }
    }
  });

  it('classifies phases into Past, Current, and Future cleanly', () => {
    const sachin = REFERENCE_PROFILES.find((p) => p.id === 'sachin-tendulkar')!;
    const report = runBacktest(referenceProfileToBirthInput(sachin), sachin.events, {
      asOfDate: new Date('2026-12-22T00:00:00Z'),
    });
    expect(report.pastSummary.count).toBeGreaterThan(0);
    expect(report.currentPhase).not.toBeNull();
    expect(report.futureSummary.count).toBeGreaterThan(0);
    expect(report.pastSummary.count + 1 + report.futureSummary.count).toBe(report.allPhases.length);
  });
});
