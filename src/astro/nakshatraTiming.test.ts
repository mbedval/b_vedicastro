import { describe, expect, it } from 'vitest';
import { calculateKundali } from './kundali';
import {
  buildPersonalNavatara,
  computeDailyTiming,
  computeGregorianMonthTiming,
  computeHinduPakshaCycle,
  computeNakshatraPlanetCompatibility,
  computeWeekTiming,
  computeWeeklyPlanetMatrix,
} from './nakshatraTiming';
import { computeVimshottariDasha } from './dasha';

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

describe('Nakshatra timing & Vedic Guru engine', () => {
  it('computes accurate daily Navatara, Paksha, Rahu Kaal, Abhijit & 24-hour pulse', () => {
    const day = computeDailyTiming(MUKESH_CHART, '2026-12-22');
    expect(day.weekdayName).toBe('Tuesday');
    expect(day.weekdayLord).toBe('Mars');
    expect(['Shukla', 'Krishna']).toContain(day.paksha);
    expect(day.tithiInPaksha).toBeGreaterThanOrEqual(1);
    expect(day.tithiInPaksha).toBeLessThanOrEqual(15);
    expect(day.chandraBalaHouse).toBeGreaterThanOrEqual(1);
    expect(day.chandraBalaHouse).toBeLessThanOrEqual(12);
    expect(day.hourlyPulse).toHaveLength(24);
    expect(day.scores.overall).toBeGreaterThanOrEqual(5);
    expect(day.scores.overall).toBeLessThanOrEqual(98);
    expect(day.scores.financial).toBeGreaterThanOrEqual(5);
    expect(day.scores.professional).toBeGreaterThanOrEqual(5);
    expect(day.scores.health).toBeGreaterThanOrEqual(5);
    // Abhijit window should sit cleanly between sunrise and sunset
    expect(day.abhijit.startMinutes).toBeLessThan(day.abhijit.endMinutes);
    expect(day.rahuKaal.startMinutes).toBeLessThan(day.rahuKaal.endMinutes);
    expect(day.bestFor.length).toBeGreaterThan(0);
    expect(day.avoidFor.length).toBeGreaterThan(0);
  });

  it('builds complete Gregorian month and 30-day Hindu Paksha cycles', () => {
    const greg = computeGregorianMonthTiming(MUKESH_CHART, 2026, 12);
    expect(greg).toHaveLength(31);
    const feb2024 = computeGregorianMonthTiming(MUKESH_CHART, 2024, 2);
    expect(feb2024).toHaveLength(29); // leap year

    const hindu = computeHinduPakshaCycle(MUKESH_CHART, '2026-12-22');
    expect(hindu.days).toHaveLength(30);
    expect(hindu.days.some((d) => d.paksha === 'Krishna')).toBe(true);
    expect(hindu.days.some((d) => d.paksha === 'Shukla')).toBe(true);

    const week = computeWeekTiming(MUKESH_CHART, '2026-12-22');
    expect(week).toHaveLength(7);
  });

  it('builds 9-planet Nakshatra compatibility table annotated with running Dasha', () => {
    const dasha = computeVimshottariDasha(MUKESH_CHART, {
      asOfDate: new Date('2026-12-22T00:00:00Z'),
    });
    const today = computeDailyTiming(MUKESH_CHART, '2026-12-22', dasha);
    const compat = computeNakshatraPlanetCompatibility(MUKESH_CHART, today, dasha);
    expect(compat).toHaveLength(9);
    expect(compat.find((c) => c.planet === 'Rahu')?.relationLabel).toContain('Self');
    expect(compat.find((c) => c.planet === 'Saturn')?.inCurrentDasha).toBe('MD');
    expect(compat.find((c) => c.planet === 'Rahu')?.inCurrentDasha).toBe('AD');
    expect(compat.find((c) => c.planet === 'Jupiter')?.inCurrentDasha).toBe('PD');

    // Personal Navatara from Ardra (index 5) maps all 27 nakshatras uniquely
    const nav = buildPersonalNavatara(5);
    expect(nav).toHaveLength(9);
    const flatNaks = nav.flatMap((row) => row.nakshatras);
    expect(new Set(flatNaks).size).toBe(27);
    expect(nav[0].tara.name).toBe('Janma');
    expect(nav[0].nakshatras).toEqual(['Ardra', 'Swati', 'Shatabhisha']);
    expect(nav[1].tara.name).toBe('Sampat');
    expect(nav[1].nakshatras).toEqual(['Punarvasu', 'Vishakha', 'Purva Bhadrapada']);
    expect(nav[6].tara.name).toBe('Naidhana');
    expect(nav[6].nakshatras).toEqual(['Uttara Phalguni', 'Uttara Ashadha', 'Krittika']);
  });

  it('builds a 9-planet × 7-day weekly Benefic/Neutral/Malefic matrix', () => {
    const dasha = computeVimshottariDasha(MUKESH_CHART, {
      asOfDate: new Date('2026-12-22T00:00:00Z'),
    });
    const matrix = computeWeeklyPlanetMatrix(MUKESH_CHART, '2026-12-21', dasha, '2026-12-22');
    expect(matrix.weekDays).toHaveLength(7);
    expect(matrix.weekDays.filter((d) => d.isToday)).toHaveLength(1);
    expect(matrix.rows).toHaveLength(9);
    for (const row of matrix.rows) {
      expect(row.cells).toHaveLength(7);
      for (const cell of row.cells) {
        expect(['benefic', 'neutral', 'malefic']).toContain(cell.polarity);
        expect(cell.houseFromMoon).toBeGreaterThanOrEqual(1);
        expect(cell.houseFromMoon).toBeLessThanOrEqual(12);
      }
    }
    expect(matrix.rows.find((r) => r.planet === 'Saturn')?.dashaTag).toBe('MD');
    expect(matrix.rows.find((r) => r.planet === 'Rahu')?.dashaTag).toBe('AD');
  });
});
