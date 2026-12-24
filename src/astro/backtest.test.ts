import { describe, expect, it } from 'vitest';
import {
  REFERENCE_PROFILES,
  runBacktest,
} from './backtest';
import type { ReferenceEvent } from './backtest';
import type { BirthInput } from './types';

const TEST_CHART: BirthInput = {
  name: 'Test Subject',
  date: '1990-05-15',
  time: '10:30:00',
  placeLabel: 'New Delhi, Delhi, India',
  latitude: 28.6139,
  longitude: 77.209,
  timezone: 'Asia/Kolkata',
  ayanamsha: 'lahiri',
  nodeType: 'mean',
};

const TEST_EVENTS: ReferenceEvent[] = [
  {
    id: 1,
    eventDate: '2012-06-01',
    title: 'Graduation',
    category: 'Career',
    actualRating: 'good',
    description: 'Completed degree.',
  },
  {
    id: 2,
    eventDate: '2020-03-15',
    title: 'Major Transition',
    category: 'Setback',
    actualRating: 'mixed',
    description: 'Role change.',
  },
];

describe('Backtest Lab engine', () => {
  it('ships with zero pre-populated celebrity profiles', () => {
    expect(REFERENCE_PROFILES).toEqual([]);
  });

  it('runs complete backtest cleanly on a chart with custom events', () => {
    const report = runBacktest(TEST_CHART, TEST_EVENTS, {
      asOfDate: new Date('2026-12-22T00:00:00Z'),
    });
    expect(report.mahadashaSpectrum).toHaveLength(9);
    expect(report.allPhases.length).toBeGreaterThan(50);
    expect(report.eventResults).toHaveLength(TEST_EVENTS.length);
    expect(report.metrics.hits + report.metrics.partials + report.metrics.misses).toBe(
      TEST_EVENTS.length
    );
    expect(report.metrics.hitRatePct).toBeGreaterThanOrEqual(0);
    expect(report.metrics.hitRatePct).toBeLessThanOrEqual(100);
    for (const r of report.eventResults) {
      expect(r.phase).not.toBeNull();
    }
  });

  it('classifies phases into Past, Current, and Future cleanly', () => {
    const report = runBacktest(TEST_CHART, [], {
      asOfDate: new Date('2026-12-22T00:00:00Z'),
    });
    expect(report.pastSummary.count).toBeGreaterThan(0);
    expect(report.currentPhase).not.toBeNull();
    expect(report.futureSummary.count).toBeGreaterThan(0);
    expect(report.pastSummary.count + 1 + report.futureSummary.count).toBe(report.allPhases.length);
  });
});
