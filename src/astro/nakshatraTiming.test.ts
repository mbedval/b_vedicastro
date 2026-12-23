import { describe, expect, it } from 'vitest';
import { calculateKundali } from './kundali';
import {
  assessChartSensitivity,
  buildPersonalNavatara,
  computeDailyTiming,
  computeGregorianMonthTiming,
  computeHinduPakshaCycle,
  computeNakshatraPlanetCompatibility,
  computeWeekTiming,
  computeWeeklyPlanetMatrix,
  FOCUS_DOMAIN_ORDER,
  getPlanetTransitSign,
  resolveDashaAtDate,
  SADHANA_TITHIS,
  VIVAHA_NAKSHATRAS,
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

describe('Nakshatra timing & Time Analysis engine', () => {
  it('computes accurate daily Navatara, Paksha, Rahu Kaal, Abhijit, all 6 domains, confidence & true 24h Hora', () => {
    const day = computeDailyTiming(MUKESH_CHART, '2026-12-22');
    expect(day.weekdayName).toBe('Tuesday');
    expect(day.weekdayLord).toBe('Mars');
    expect(['Shukla', 'Krishna']).toContain(day.paksha);
    expect(day.tithiInPaksha).toBeGreaterThanOrEqual(1);
    expect(day.tithiInPaksha).toBeLessThanOrEqual(15);
    expect(day.chandraBalaHouse).toBeGreaterThanOrEqual(1);
    expect(day.chandraBalaHouse).toBeLessThanOrEqual(12);
    expect(day.hourlyPulse).toHaveLength(24);

    // Every focus domain score and confidence assessment stays cleanly bounded
    for (const dom of FOCUS_DOMAIN_ORDER) {
      expect(day.scores[dom]).toBeGreaterThanOrEqual(5);
      expect(day.scores[dom]).toBeLessThanOrEqual(98);
      expect(day.confidence[dom].score).toBeGreaterThanOrEqual(25);
      expect(day.confidence[dom].score).toBeLessThanOrEqual(95);
      expect(['high', 'moderate', 'caution']).toContain(day.confidence[dom].level);
      expect(day.confidence[dom].source.length).toBeGreaterThan(0);
    }

    // First Hora begins at local sunrise and 13th Hora (index 12) begins at local sunset (true unequal Horas)
    expect(day.hourlyPulse[0].startLocal).toBe(day.sunriseLocal);
    expect(day.hourlyPulse[12].startLocal).toBe(day.sunsetLocal);
    // Abhijit window sits cleanly between sunrise and sunset
    expect(day.abhijit.startMinutes).toBeLessThan(day.abhijit.endMinutes);
    expect(day.rahuKaal.startMinutes).toBeLessThan(day.rahuKaal.endMinutes);
    expect(day.bestFor.length).toBeGreaterThan(0);
    expect(day.avoidFor.length).toBeGreaterThan(0);
  });

  it('distinguishes Sadhana tithis (Ekadashi/Purnima/Amavasya) & Vivaha Nakshatras canonically', () => {
    const dec = computeGregorianMonthTiming(MUKESH_CHART, 2026, 12);
    const sadhanaDays = dec.filter((d) => SADHANA_TITHIS.has(d.tithiNumber));
    expect(sadhanaDays.length).toBeGreaterThan(0);
    for (const sd of sadhanaDays) {
      expect(sd.isSadhanaTithi).toBe(true);
    }
    const vivahaDays = dec.filter((d) => VIVAHA_NAKSHATRAS.has(d.moonNakshatraIndex));
    expect(vivahaDays.length).toBeGreaterThan(0);
    for (const vd of vivahaDays) {
      expect(vd.isVivahaNakshatra).toBe(true);
    }
  });

  it('resolves Vimshottari Dasha dynamically per date instead of freezing at asOfDate', () => {
    const timeline = computeVimshottariDasha(MUKESH_CHART, {
      asOfDate: new Date('2026-01-01T12:00:00Z'),
    });
    const early2026 = resolveDashaAtDate(timeline, new Date('2026-01-15T12:00:00Z'));
    const late2026 = resolveDashaAtDate(timeline, new Date('2026-12-22T12:00:00Z'));
    expect(early2026.md?.lord).toBe('Saturn');
    expect(late2026.md?.lord).toBe('Saturn');
    expect(early2026.ad?.lord).toBeDefined();
    expect(late2026.ad?.lord).toBeDefined();
    // Over 11 months, Pratyantardasha must change
    expect(
      early2026.ad?.lord !== late2026.ad?.lord || early2026.pd?.lord !== late2026.pd?.lord
    ).toBe(true);
  });

  it('respects True vs Mean node setting in planetary transit sign lookup', () => {
    const d = new Date('2026-12-22T12:00:00Z');
    const rahuMean = getPlanetTransitSign(d, 'Rahu', 'lahiri', 'mean');
    const ketuMean = getPlanetTransitSign(d, 'Ketu', 'lahiri', 'mean');
    expect((rahuMean + 6) % 12).toBe(ketuMean);

    const rahuTrue = getPlanetTransitSign(d, 'Rahu', 'lahiri', 'true');
    const ketuTrue = getPlanetTransitSign(d, 'Ketu', 'lahiri', 'true');
    expect((rahuTrue + 6) % 12).toBe(ketuTrue);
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

  it('flags chart sensitivity honestly when Janma lord is a node or True node is chosen', () => {
    // Mukesh Moon is in Ardra (lord Rahu)
    const sensMean = assessChartSensitivity(MUKESH_CHART);
    expect(sensMean.janmaLordIsNode).toBe(true);
    expect(sensMean.usesTrueNode).toBe(false);
    expect(sensMean.notes.length).toBeGreaterThan(0);

    const trueNodeChart = calculateKundali({ ...MUKESH_CHART.input, nodeType: 'true' });
    const sensTrue = assessChartSensitivity(trueNodeChart);
    expect(sensTrue.usesTrueNode).toBe(true);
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

    // Personal Navatara from Ardra (index 5) maps all 27 nakshatras uniquely & includes new tips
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
    expect(nav[5].tara.luckTip.length).toBeGreaterThan(0);
    expect(nav[5].tara.romanceTip.length).toBeGreaterThan(0);
    expect(nav[5].tara.spiritualityTip.length).toBeGreaterThan(0);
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
