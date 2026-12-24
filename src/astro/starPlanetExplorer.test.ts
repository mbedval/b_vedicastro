import { describe, expect, it } from 'vitest';
import { calculateKundali } from './kundali';
import {
  computeNakshatraStudy,
  computePersonalPlanetProfile,
  computePersonalStarPractice,
  computePlanetStudy,
  NAKSHATRA_CATALOG,
} from './starPlanetExplorer';
import type { ExplorerLocation } from './starPlanetExplorer';

const DELHI_LOC: ExplorerLocation = {
  placeLabel: 'New Delhi, Delhi, India',
  latitude: 28.6139,
  longitude: 77.209,
  timezone: 'Asia/Kolkata',
  ayanamsha: 'lahiri',
  nodeType: 'mean',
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

describe('Stars & Planets independent explorer', () => {
  it('provides complete metadata for all 27 Nakshatras including Ardra', () => {
    expect(NAKSHATRA_CATALOG).toHaveLength(27);
    const ardra = NAKSHATRA_CATALOG[5];
    expect(ardra.name).toBe('Ardra');
    expect(ardra.lord).toBe('Rahu');
    expect(ardra.deity).toContain('Rudra');
    expect(ardra.zodiacSpan).toContain('Gemini');
  });

  it('finds Ardra running period on 2026-12-24 with 4 exact Pada transitions & day time slots', () => {
    const rep = computeNakshatraStudy(5, '2026-12-24', DELHI_LOC, {
      count: 4,
      activeChart: MUKESH,
      nowUtc: new Date('2026-12-24T06:00:00Z'),
    });

    expect(rep.occurrences).toHaveLength(4);
    expect(rep.personalRelation?.isJanmaStar).toBe(true);
    expect(rep.personalRelation?.tara.name).toBe('Janma');

    const first = rep.occurrences[0];
    expect(first.startLocal).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);
    expect(first.endLocal).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);
    expect(first.startLocal < first.endLocal).toBe(true);
    // 4 Padas contiguous from star entry to star exit
    expect(first.padas).toHaveLength(4);
    expect(first.padas[0].startLocal).toBe(first.startLocal);
    expect(first.padas[3].endLocal).toBe(first.endLocal);
    // Day slots include Brahma Muhurta, Abhijit, 8 Choghadiya, Rahu Kaal, Yamaganda, Gulika Kaal = 13 slots
    expect(first.daySlots).toHaveLength(13);
    expect(first.daySlots.some((s) => s.tone === 'favorable')).toBe(true);
    expect(first.daySlots.some((s) => s.tone === 'unfavorable')).toBe(true);
    expect(first.daySlots.some((s) => s.label === 'Abhijit Muhurta')).toBe(true);
    expect(first.daySlots.some((s) => s.label === 'Rahu Kaal')).toBe(true);
  });

  it('builds exact zodiac transit timeline tables for Sun, Jupiter, Saturn & opposite Rahu/Ketu', () => {
    const refDate = new Date('2026-12-24T06:00:00Z');

    const jup = computePlanetStudy('Jupiter', DELHI_LOC, { asOfDate: refDate, activeChart: MUKESH });
    expect(jup.timeline.length).toBeGreaterThanOrEqual(3);
    expect(jup.timeline[0].status).toBe('current');
    expect(jup.timeline[1].status).toBe('upcoming');
    expect(jup.timeline[0].startLocal < jup.timeline[0].endLocal).toBe(true);
    expect(jup.current.houseFromMoon).toBeGreaterThanOrEqual(1);
    expect(jup.current.houseFromMoon).toBeLessThanOrEqual(12);
    // Next sign starts exactly where current sign ends
    expect(jup.timeline[1].startLocal).toBe(jup.timeline[0].endLocal);

    const sun = computePlanetStudy('Sun', DELHI_LOC, { asOfDate: refDate });
    expect(sun.timeline.length).toBeGreaterThanOrEqual(4);
    expect(sun.current.isRetrograde).toBe(false);

    const rahu = computePlanetStudy('Rahu', DELHI_LOC, { asOfDate: refDate });
    const ketu = computePlanetStudy('Ketu', DELHI_LOC, { asOfDate: refDate });
    expect((rahu.current.signIndex + 6) % 12).toBe(ketu.current.signIndex);
    expect(rahu.current.isRetrograde).toBe(true);
  });

  it('produces personalized star practice and planet profile for Mukesh', () => {
    const starRep = computeNakshatraStudy(5, '2026-12-24', DELHI_LOC, {
      count: 2,
      activeChart: MUKESH,
      nowUtc: new Date('2026-12-24T06:00:00Z'),
    });
    const practice = computePersonalStarPractice(MUKESH, starRep, starRep.occurrences[0]);
    expect(practice.personName).toBe('Mukesh');
    expect(practice.starLordRelationLabel).toContain('Self');
    expect(practice.mantra.length).toBeGreaterThan(0);
    expect(practice.recommendedSteps.length).toBeGreaterThanOrEqual(2);

    const jupRep = computePlanetStudy('Jupiter', DELHI_LOC, {
      asOfDate: new Date('2026-12-24T06:00:00Z'),
      activeChart: MUKESH,
    });
    const prof = computePersonalPlanetProfile(MUKESH, jupRep);
    expect(prof.personName).toBe('Mukesh');
    expect(prof.housesRuled.length).toBe(2); // Jupiter rules Sagittarius & Pisces
    expect(prof.mantra).toContain('Gurave');
    expect(prof.suggestedPractice.length).toBeGreaterThan(0);
  });
});
