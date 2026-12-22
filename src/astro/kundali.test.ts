import { describe, expect, it } from 'vitest';
import * as Astronomy from 'astronomy-engine';
import { computeAyanamsha, computeMeanAyanamsha, formatDms } from './ayanamsha';
import { localDateTimeToUtc } from './timezone';
import { calculateKundali } from './kundali';

describe('Ayanamsha accuracy', () => {
  it('matches Indian Astronomical Ephemeris anchor on 1956-03-21 (~23° 15′)', () => {
    const time = Astronomy.MakeTime(new Date('1956-03-21T00:00:00Z'));
    const lahiri = computeAyanamsha(time, 'lahiri');
    // Anchor: 23° 15′ 00.658″ = 23.25018° (allow ±30″ tolerance for precession/nutation model)
    expect(lahiri).toBeCloseTo(23.25018, 2);
  });

  it('matches Lahiri at J2000.0 (23° 51′ 25.5″ mean, ~23° 51′ 11.6″ true)', () => {
    const time = Astronomy.MakeTime(new Date('2000-01-01T12:00:00Z'));
    const mean = computeMeanAyanamsha(time, 'lahiri');
    const trueVal = computeAyanamsha(time, 'lahiri');
    expect(mean).toBeCloseTo(23 + 51 / 60 + 25.53 / 3600, 3);
    expect(trueVal).toBeCloseTo(23 + 51 / 60 + 11.6 / 3600, 2);
  });

  it('matches Lahiri in 2025 (~24° 12′) and 2026 (~24° 13′)', () => {
    const t2025 = Astronomy.MakeTime(new Date('2025-01-01T00:00:00Z'));
    const t2026 = Astronomy.MakeTime(new Date('2026-01-01T00:00:00Z'));
    const a2025 = computeAyanamsha(t2025, 'lahiri');
    const a2026 = computeAyanamsha(t2026, 'lahiri');
    expect(a2025).toBeGreaterThan(24.19);
    expect(a2025).toBeLessThan(24.22);
    expect(a2026).toBeGreaterThan(a2025);
    expect(a2026 - a2025).toBeCloseTo(50.29 / 3600, 2);
  });

  it('orders Raman < KP < Lahiri consistently', () => {
    const t = Astronomy.MakeTime(new Date('2025-06-15T12:00:00Z'));
    const lahiri = computeAyanamsha(t, 'lahiri');
    const kp = computeAyanamsha(t, 'kp');
    const raman = computeAyanamsha(t, 'raman');
    expect(raman).toBeLessThan(kp);
    expect(kp).toBeLessThan(lahiri);
    // KP is ~5.5 arcmin below Lahiri; Raman is ~1° 26′ below Lahiri
    expect((lahiri - kp) * 60).toBeCloseTo(5.4, 0);
    expect(lahiri - raman).toBeCloseTo(1.44, 1);
  });

  it('formats DMS cleanly with rollover', () => {
    expect(formatDms(14 + 59 / 60 + 59.9 / 3600).formatted).toBe('15° 00′ 00″');
    expect(formatDms(0).formatted).toBe('0° 00′ 00″');
    expect(formatDms(29.5).short).toBe('29°30′');
  });
});

describe('Timezone and historical DST conversion', () => {
  it('converts IST (Asia/Kolkata) accurately', () => {
    const res = localDateTimeToUtc('1995-08-15', '10:30', 'Asia/Kolkata');
    expect(res.utcDate.toISOString()).toBe('1995-08-15T05:00:00.000Z');
    expect(res.offsetLabel).toBe('UTC+05:30');
  });

  it('handles US Daylight Saving Time (EDT vs EST)', () => {
    const summer = localDateTimeToUtc('2020-07-04', '12:00', 'America/New_York');
    expect(summer.utcDate.toISOString()).toBe('2020-07-04T16:00:00.000Z');
    expect(summer.offsetLabel).toBe('UTC-04:00');

    const winter = localDateTimeToUtc('2020-01-15', '12:00', 'America/New_York');
    expect(winter.utcDate.toISOString()).toBe('2020-01-15T17:00:00.000Z');
    expect(winter.offsetLabel).toBe('UTC-05:00');
  });

  it('handles UK BST vs GMT', () => {
    const bst = localDateTimeToUtc('2018-06-21', '09:00', 'Europe/London');
    expect(bst.offsetLabel).toBe('UTC+01:00');
    const gmt = localDateTimeToUtc('2018-12-21', '09:00', 'Europe/London');
    expect(gmt.offsetLabel).toBe('UTC+00:00');
  });

  it('rejects invalid calendar dates', () => {
    expect(() => localDateTimeToUtc('2023-02-29', '10:00', 'Asia/Kolkata')).toThrow();
  });
});

describe('Kundali calculation engine', () => {
  it('accurately calculates the famous India Independence Chart (1947-08-15 00:00 IST, New Delhi)', () => {
    // Classic reference Kundali used in almost every Vedic astrology textbook:
    // Taurus Lagna (~7°–8°), Moon in Cancer (Pushya), Sun in Cancer,
    // Rahu in Taurus, Ketu in Scorpio, Mars in Gemini, Jupiter in Libra,
    // Mercury/Venus/Saturn in Cancer!
    const chart = calculateKundali({
      name: 'India Independence',
      date: '1947-08-15',
      time: '00:00:00',
      placeLabel: 'New Delhi, India',
      latitude: 28.6139,
      longitude: 77.209,
      timezone: 'Asia/Kolkata',
      ayanamsha: 'lahiri',
      nodeType: 'mean',
    });

    expect(chart.lagna.signName).toBe('Taurus');
    expect(chart.lagna.degreeInSign).toBeGreaterThan(6.5);
    expect(chart.lagna.degreeInSign).toBeLessThan(9.0);

    const byId = Object.fromEntries(chart.planets.map((p) => [p.id, p]));
    expect(byId.Sun.signName).toBe('Cancer');
    expect(byId.Sun.degreeInSign).toBeCloseTo(28.0, 0);
    expect(byId.Moon.signName).toBe('Cancer');
    expect(byId.Moon.nakshatraName).toBe('Pushya');
    expect(byId.Mars.signName).toBe('Gemini');
    expect(byId.Mercury.signName).toBe('Cancer');
    expect(byId.Jupiter.signName).toBe('Libra');
    expect(byId.Venus.signName).toBe('Cancer');
    expect(byId.Saturn.signName).toBe('Cancer');
    expect(byId.Rahu.signName).toBe('Taurus');
    expect(byId.Ketu.signName).toBe('Scorpio');

    // Rahu and Ketu must be exactly 180° apart
    const diff = Math.abs(byId.Ketu.siderealLongitude - byId.Rahu.siderealLongitude);
    expect(Math.min(diff, 360 - diff)).toBeCloseTo(180, 6);

    // Whole-sign house consistency: Lagna is Taurus (signIndex 1), so Cancer (3) is House 3
    expect(byId.Sun.house).toBe(3);
    expect(byId.Rahu.house).toBe(1);
    expect(byId.Ketu.house).toBe(7);
  });

  it('computes True Rahu close to Mean Rahu (within ~2°) and keeps Ketu exactly opposite', () => {
    const chart = calculateKundali({
      name: 'Node Check',
      date: '2025-05-01',
      time: '12:00',
      placeLabel: 'Mumbai, India',
      latitude: 19.076,
      longitude: 72.8777,
      timezone: 'Asia/Kolkata',
      ayanamsha: 'lahiri',
      nodeType: 'true',
    });
    const meanChart = calculateKundali({
      ...chart.input,
      nodeType: 'mean',
    });

    const trueRahu = chart.planets.find((p) => p.id === 'Rahu')!;
    const trueKetu = chart.planets.find((p) => p.id === 'Ketu')!;
    const meanRahu = meanChart.planets.find((p) => p.id === 'Rahu')!;

    const rahuDiff = Math.abs(trueRahu.siderealLongitude - meanRahu.siderealLongitude);
    expect(Math.min(rahuDiff, 360 - rahuDiff)).toBeLessThan(2.0);

    const oppDiff = Math.abs(trueKetu.siderealLongitude - trueRahu.siderealLongitude);
    expect(Math.min(oppDiff, 360 - oppDiff)).toBeCloseTo(180, 6);
  });

  it('places all 9 planets into exactly one house and one rashi bucket', () => {
    const chart = calculateKundali({
      name: 'Consistency',
      date: '1992-11-08',
      time: '06:45',
      placeLabel: 'London, UK',
      latitude: 51.5074,
      longitude: -0.1278,
      timezone: 'Europe/London',
      ayanamsha: 'lahiri',
      nodeType: 'mean',
    });

    const houseTotal = chart.houses.reduce((sum, h) => sum + h.planets.length, 0);
    const rashiTotal = chart.rashis.reduce((sum, r) => sum + r.planets.length, 0);
    expect(houseTotal).toBe(9);
    expect(rashiTotal).toBe(9);
    expect(chart.houses[0].signIndex).toBe(chart.lagna.signIndex);
    expect(chart.rashis.filter((r) => r.isLagna)).toHaveLength(1);
  });
});
