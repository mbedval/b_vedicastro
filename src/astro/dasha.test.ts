import { describe, expect, it } from 'vitest';
import {
  computeVimshottariDasha,
  evaluateDoshaDashaTiming,
  formatDashaDate,
} from './dasha';
import { calculateKundali } from './kundali';

describe('Vimshottari Dasha engine', () => {
  it('computes exact balance, MD/AD/PD, and dosha timing for 1980 Nawalgarh chart on 2026-12-22', () => {
    const chart = calculateKundali({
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

    const dasha = computeVimshottariDasha(chart, {
      yearBasis: 'gregorian',
      asOfDate: new Date('2026-12-22T00:00:00Z'),
    });

    expect(dasha.birthNakshatraName).toBe('Ardra');
    expect(dasha.birthNakshatraLord).toBe('Rahu');
    expect(dasha.balanceYearsAtBirth).toBeCloseTo(16.4259, 2);
    expect(dasha.mahadashas).toHaveLength(9);
    expect(dasha.currentMahadasha?.lord).toBe('Saturn');
    expect(dasha.currentAntardasha?.lord).toBe('Rahu');
    expect(dasha.currentPratyantardasha?.lord).toBe('Jupiter');
    expect(formatDashaDate(dasha.currentMahadasha!.endDate)).toBe('2031-10-20');

    // Trigger checks
    expect(evaluateDoshaDashaTiming(['Jupiter', 'Rahu'], dasha).state).toBe('triggered');
    expect(evaluateDoshaDashaTiming(['Saturn', 'Mars'], dasha).state).toBe('triggered');
    expect(evaluateDoshaDashaTiming(['Jupiter'], dasha).state).toBe('sub_period');
    expect(evaluateDoshaDashaTiming(['Venus'], dasha).state).toBe('quiet');
  });

  it('supports Julian (365.25 d/yr) convention cleanly', () => {
    const chart = calculateKundali({
      name: 'Test',
      date: '1980-05-17',
      time: '08:50:00',
      placeLabel: 'Nawalgarh, Rajasthan, India',
      latitude: 27.8518,
      longitude: 75.274,
      timezone: 'Asia/Kolkata',
      ayanamsha: 'lahiri',
      nodeType: 'mean',
    });
    const greg = computeVimshottariDasha(chart, { yearBasis: 'gregorian' });
    const jul = computeVimshottariDasha(chart, { yearBasis: 'julian' });
    expect(jul.mahadashas[2].endDate.getTime()).toBeGreaterThan(
      greg.mahadashas[2].endDate.getTime()
    );
  });
});
