import { describe, expect, it } from 'vitest';
import { calculateKundali } from './kundali';
import { lookupTithiByDate } from './tithiLookup';
import type { TithiLookupLocation } from './tithiLookup';

const DELHI: TithiLookupLocation = {
  placeLabel: 'New Delhi, Delhi, India',
  latitude: 28.6139,
  longitude: 77.209,
  timezone: 'Asia/Kolkata',
  ayanamsha: 'lahiri',
};

const MUKESH = calculateKundali({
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

describe('Tithi Lookup engine (historical, present & future dates)', () => {
  it('resolves historical Krishna Ekadashi on 2026-12-04 accurately with exact start/end times', () => {
    const res = lookupTithiByDate('2026-12-04', DELHI, { todayRefStr: '2026-12-24' });
    expect(res.dateRelation).toBe('past');
    expect(res.paksha).toBe('Krishna');
    expect(res.tithiName).toBe('Ekadashi');
    expect(res.category).toBe('Nanda');
    expect(res.observances.some((o) => o.includes('Ekadashi'))).toBe(true);
    expect(res.tithiStartLocal).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);
    expect(res.tithiEndLocal).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);
    expect(res.tithiStartLocal < res.tithiEndLocal).toBe(true);
    expect(res.abhijitWindow).toMatch(/^\d{2}:\d{2}–\d{2}:\d{2}$/);
    expect(res.rahuKaalWindow).toMatch(/^\d{2}:\d{2}–\d{2}:\d{2}$/);
    expect(res.nityaYogaName.length).toBeGreaterThan(0);
    expect(res.karanaName.length).toBeGreaterThan(0);
    expect(res.nearbyKeyTithis.length).toBeGreaterThan(0);
  });

  it('classifies date relation cleanly as past, today, and upcoming', () => {
    expect(lookupTithiByDate('2026-12-23', DELHI, { todayRefStr: '2026-12-24' }).dateRelation).toBe('past');
    expect(lookupTithiByDate('2026-12-24', DELHI, { todayRefStr: '2026-12-24' }).dateRelation).toBe('today');
    expect(lookupTithiByDate('2026-12-25', DELHI, { todayRefStr: '2026-12-24' }).dateRelation).toBe('upcoming');
  });

  it('attaches personal Navatara & Chandra Bala overlay when active Kundali is provided', () => {
    const res = lookupTithiByDate('2026-12-04', DELHI, {
      activeChart: MUKESH,
      todayRefStr: '2026-12-24',
    });
    expect(res.personalOverlay).not.toBeNull();
    expect(res.personalOverlay?.personName).toBe('Mukesh');
    expect(res.personalOverlay?.chandraBalaHouse).toBeGreaterThanOrEqual(1);
    expect(res.personalOverlay?.chandraBalaHouse).toBeLessThanOrEqual(12);
    expect(res.personalOverlay?.tara.name.length).toBeGreaterThan(0);
  });

  it('works cleanly for older historical dates and different timezones', () => {
    const ny: TithiLookupLocation = {
      placeLabel: 'New York, United States',
      latitude: 40.7128,
      longitude: -74.006,
      timezone: 'America/New_York',
      ayanamsha: 'lahiri',
    };
    const res = lookupTithiByDate('1947-08-15', ny, { todayRefStr: '2026-12-24' });
    expect(res.dateRelation).toBe('past');
    expect(res.tithiNumber).toBeGreaterThanOrEqual(1);
    expect(res.tithiNumber).toBeLessThanOrEqual(30);
    expect(res.deity.length).toBeGreaterThan(0);
  });
});
