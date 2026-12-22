import { describe, expect, it } from 'vitest';
import { analyzeNatalDoshas } from './doshas';
import { calculateKundali } from './kundali';
import { computeGregorianMonthTiming } from './nakshatraTiming';
import { buildRemedyIcsContent, buildRemedySchedule } from './remedySchedule';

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

describe('Personalized Remedy & Tithi Schedule', () => {
  it('schedules Pitra Dosha on Amavasya/Sundays and Guru Chandal on Thursdays for Mukesh', () => {
    const days = computeGregorianMonthTiming(MUKESH, 2026, 12);
    const natalDoshas = analyzeNatalDoshas(MUKESH);
    const schedule = buildRemedySchedule(MUKESH, days, natalDoshas.all);

    expect(schedule.length).toBeGreaterThan(0);
    // Pitra Dosha (partial) should appear on Sundays
    const hasPitraSunday = schedule.some(
      (d) => d.weekdayName === 'Sunday' && d.items.some((i) => i.doshaId === 'pitra')
    );
    expect(hasPitraSunday).toBe(true);

    // Guru Chandal (active) should appear on Thursdays
    const hasGuruThursday = schedule.some(
      (d) => d.weekdayName === 'Thursday' && d.items.some((i) => i.doshaId === 'guru_chandal')
    );
    expect(hasGuruThursday).toBe(true);

    // Every scheduled day includes Abhijit and Rahu Kaal windows
    for (const day of schedule) {
      expect(day.abhijitWindow).toMatch(/\d{2}:\d{2}–\d{2}:\d{2}/);
      expect(day.rahuKaalWindow).toMatch(/\d{2}:\d{2}–\d{2}:\d{2}/);
    }

    // Should include at least one key sacred tithi (Amavasya/Purnima/Ekadashi/Pradosh)
    expect(schedule.some((d) => d.isKeyTithi)).toBe(true);
  });

  it('produces valid RFC 5545 .ics calendar reminder output', () => {
    const days = computeGregorianMonthTiming(MUKESH, 2026, 12);
    const natalDoshas = analyzeNatalDoshas(MUKESH);
    const schedule = buildRemedySchedule(MUKESH, days, natalDoshas.all);
    const ics = buildRemedyIcsContent(schedule[0], 'Mukesh');
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('BEGIN:VEVENT');
    expect(ics).toContain('SUMMARY:VedicAstro Remedies (Mukesh)');
    expect(ics).toContain('END:VCALENDAR');
  });
});
