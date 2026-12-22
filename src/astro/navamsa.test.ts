import { describe, expect, it } from 'vitest';
import { calculateKundali } from './kundali';
import { areSeparatedInD9, computeNavamsaChart, getNavamsaSignIndex } from './navamsa';

describe('D9 Navamsa calculation engine', () => {
  it('maps zodiac signs to exact Parashari Navamsa starting points', () => {
    // 0° Aries (Fire) -> Aries (0)
    expect(getNavamsaSignIndex(0.1)).toBe(0);
    // 0° Taurus (Earth) -> Capricorn (9)
    expect(getNavamsaSignIndex(30.1)).toBe(9);
    // 0° Gemini (Air) -> Libra (6)
    expect(getNavamsaSignIndex(60.1)).toBe(6);
    // 0° Cancer (Water) -> Cancer (3)
    expect(getNavamsaSignIndex(90.1)).toBe(3);
    // 29.9° Pisces -> Pisces (11) (Vargottama)
    expect(getNavamsaSignIndex(359.9)).toBe(11);
  });

  it('matches all 4 D9 separations in the 1980 Nawalgarh reference chart', () => {
    const d1 = calculateKundali({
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
    const d9 = computeNavamsaChart(d1);

    expect(d9.chart.lagna.signName).toBe('Pisces');
    expect(d9.d9SignNameByGraha.Jupiter).toBe('Gemini');
    expect(d9.d9SignNameByGraha.Mars).toBe('Cancer');
    expect(d9.d9SignNameByGraha.Saturn).toBe('Scorpio');
    expect(d9.d9SignNameByGraha.Rahu).toBe('Aries');
    expect(d9.d9SignNameByGraha.Ketu).toBe('Libra');

    expect(areSeparatedInD9(d9, 'Jupiter', 'Rahu')).toBe(true);
    expect(areSeparatedInD9(d9, 'Mars', 'Rahu')).toBe(true);
    expect(areSeparatedInD9(d9, 'Saturn', 'Rahu')).toBe(true);
    expect(areSeparatedInD9(d9, 'Saturn', 'Mars')).toBe(true);
    // Whole-sign house count consistency
    expect(d9.chart.houses.reduce((s, h) => s + h.planets.length, 0)).toBe(9);
  });
});
