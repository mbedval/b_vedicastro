import type { DetectedDosha } from './doshas';
import type { DailyTimingReport } from './nakshatraTiming';
import type { KundaliChart } from './types';

export interface ScheduledRemedyItem {
  id: string;
  source: 'dosha' | 'tithi';
  doshaId?: string;
  doshaName: string;
  state: 'active' | 'partial' | 'general';
  title: string;
  action: string;
  mantra?: string;
  triggerLabel: string; // e.g. 'Amavasya', 'Tuesday', 'Janma Nakshatra'
}

export interface ScheduledRemedyDay {
  dateStr: string;
  weekdayName: string;
  paksha: 'Shukla' | 'Krishna';
  tithiName: string;
  tithiInPaksha: number;
  moonNakshatraName: string;
  abhijitWindow: string;
  rahuKaalWindow: string;
  sunriseLocal: string;
  badges: string[]; // e.g. ['Amavasya', 'Janma Star', 'Remedy Day']
  isKeyTithi: boolean;
  hasDoshaRemedy: boolean;
  items: ScheduledRemedyItem[];
}

interface DoshaRuleSpec {
  weekdays?: string[]; // e.g. ['Sunday']
  tithis?: number[]; // 1..30 (30=Amavasya, 15=Purnima, 11/26=Ekadashi, 13/28=Pradosh, 5=Shukla Panchami)
  birthNakReturn?: boolean;
  title: string;
  action: string;
  mantra?: string;
}

const DOSHA_SCHEDULE_RULES: Record<string, DoshaRuleSpec[]> = {
  pitra: [
    {
      tithis: [30],
      title: 'Pitru Tarpan & Remembrance',
      action: 'Offer water (Tarpan), remember ancestors with gratitude, and share food (Annadaan).',
      mantra: 'Om Pitribhyo Namah',
    },
    {
      weekdays: ['Sunday'],
      title: 'Morning Sun Arghya',
      action: 'Offer clean water to the rising Sun and practice quiet gratitude toward elders.',
      mantra: 'Om Bhur Bhuvah Svah Tat Savitur Varenyam…',
    },
  ],
  kaal_sarp: [
    {
      weekdays: ['Monday'],
      title: 'Shiva Panchakshara Prayer',
      action: 'Offer water/calm prayers to Lord Shiva to steady nodal restlessness.',
      mantra: 'Om Namah Shivaya',
    },
    {
      tithis: [30],
      title: 'Amavasya Service & Grounding',
      action: 'Feed birds/stray animals or offer simple food to those in need.',
    },
  ],
  manglik: [
    {
      weekdays: ['Tuesday'],
      title: 'Mangal Calm & Daan',
      action: 'Recite Hanuman Chalisa or donate red lentils (masoor dal) / jaggery with sincerity.',
      mantra: 'Om Kram Kreem Kraum Sah Bhaumaya Namah',
    },
  ],
  angarak: [
    {
      weekdays: ['Tuesday'],
      title: 'Cool Mars–Node Intensity',
      action: 'Recite Hanuman Chalisa, exercise calmly, and avoid reactive arguments.',
      mantra: 'Om Ang Angarakaya Namah',
    },
  ],
  shrapit: [
    {
      weekdays: ['Saturday'],
      title: 'Shani Seva & Patience',
      action: 'Donate sesame, oil, or warm meals to laborers/elders; honor commitments strictly.',
      mantra: 'Om Pram Preem Praum Sah Shanaischaraya Namah',
    },
  ],
  vish: [
    {
      weekdays: ['Monday', 'Saturday'],
      title: 'Lighten Shani–Chandra',
      action: 'Chant Om Namah Shivaya calmly and prioritize uplifting company & morning sunlight.',
      mantra: 'Om Namah Shivaya',
    },
  ],
  guru_chandal: [
    {
      weekdays: ['Thursday'],
      title: 'Guru Clarity & Yellow Daan',
      action: 'Donate yellow grains/bananas or support students; recite Jupiter mantra calmly.',
      mantra: 'Om Gram Greem Graum Sah Gurave Namah',
    },
  ],
  kendradhipati: [
    {
      weekdays: ['Thursday'],
      title: 'Balanced Duty & Wisdom',
      action: 'Offer Thursday gratitude prayer and practice flexibility over rigid perfectionism.',
      mantra: 'Om Brihaspataye Namah',
    },
  ],
  grahan: [
    {
      tithis: [15, 30],
      title: 'Luminary Grounding',
      action: 'Quiet meditation, evening screen rest, and simple food/water charity.',
      mantra: 'Om Namah Shivaya / Om Som Somaya Namah',
    },
    {
      weekdays: ['Sunday'],
      title: 'Surya Clarity Practice',
      action: 'Morning sunlight and wheat/jaggery charity (especially if Sun–Node conjunct).',
    },
  ],
  kemadruma: [
    {
      weekdays: ['Monday'],
      title: 'Moon Steadiness & Water Daan',
      action: 'Offer rice/milk/drinking water to someone in need and connect with trusted friends.',
      mantra: 'Om Shram Shreem Shraum Sah Chandraya Namah',
    },
    {
      tithis: [15],
      title: 'Purnima Calm Reflection',
      action: 'Spend quiet moments under evening moonlight practicing gratitude.',
    },
  ],
  shakat: [
    {
      weekdays: ['Thursday'],
      title: 'Cycle-Steady Guru Prayer',
      action: 'Offer Thursday prayer and review savings/reserves calmly.',
      mantra: 'Om Brihaspataye Namah',
    },
  ],
  shani_mangal: [
    {
      weekdays: ['Tuesday', 'Saturday'],
      title: 'Hanuman Chalisa & Pacing',
      action: 'Traditional practice balancing Mars courage and Saturn discipline.',
    },
  ],
  surya_shani: [
    {
      weekdays: ['Sunday', 'Saturday'],
      title: 'Authority & Humility Balance',
      action: 'Morning Sun gratitude on Sunday; respect & service to elders/workers on Saturday.',
      mantra: 'Om Suryaya Namah',
    },
  ],
  papakartari: [
    {
      weekdays: ['Monday', 'Saturday'],
      title: 'Protective Peace Practice',
      action: 'Calm chanting and simplifying over-committed schedules to create breathing room.',
      mantra: 'Om Namah Shivaya',
    },
  ],
  gandmool: [
    {
      birthNakReturn: true,
      title: 'Birth Nakshatra Return (Gandmool)',
      action: 'Feed animals/birds, honor elders, or perform optional Nakshatra Shanti.',
    },
  ],
};

function getKeyTithiBadges(day: DailyTimingReport, birthNakIndex: number): {
  badges: string[];
  tithiItems: ScheduledRemedyItem[];
} {
  const badges: string[] = [];
  const tithiItems: ScheduledRemedyItem[] = [];

  if (day.tithiNumber === 30) {
    badges.push('Amavasya');
    tithiItems.push({
      id: `tithi-amavasya-${day.dateStr}`,
      source: 'tithi',
      doshaName: 'Sacred Tithi',
      state: 'general',
      title: 'Amavasya (New Moon)',
      action: 'Traditional day for ancestral remembrance (Tarpan), quiet reset & Annadaan.',
      triggerLabel: 'Amavasya',
    });
  } else if (day.tithiNumber === 15) {
    badges.push('Purnima');
    tithiItems.push({
      id: `tithi-purnima-${day.dateStr}`,
      source: 'tithi',
      doshaName: 'Sacred Tithi',
      state: 'general',
      title: 'Purnima (Full Moon)',
      action: 'Auspicious for meditation, gratitude, charity, and emotional clarity.',
      triggerLabel: 'Purnima',
    });
  }

  if (day.tithiNumber === 11 || day.tithiNumber === 26) {
    badges.push('Ekadashi');
    tithiItems.push({
      id: `tithi-ekadashi-${day.dateStr}`,
      source: 'tithi',
      doshaName: 'Sacred Tithi',
      state: 'general',
      title: `${day.paksha} Ekadashi`,
      action: 'Traditionally observed for light fasting, mental restraint & Vishnu prayers.',
      triggerLabel: 'Ekadashi',
    });
  }

  if (day.tithiNumber === 13 || day.tithiNumber === 28) {
    badges.push('Pradosh');
    tithiItems.push({
      id: `tithi-pradosh-${day.dateStr}`,
      source: 'tithi',
      doshaName: 'Sacred Tithi',
      state: 'general',
      title: `${day.paksha} Pradosh Vrat`,
      action: 'Evening dusk prayers to Lord Shiva for calm release of obstacles.',
      mantra: 'Om Namah Shivaya',
      triggerLabel: 'Pradosh',
    });
  }

  if (day.moonNakshatraIndex === birthNakIndex) {
    badges.push('Janma Star');
    tithiItems.push({
      id: `tithi-janma-${day.dateStr}`,
      source: 'tithi',
      doshaName: 'Personal Cycle',
      state: 'general',
      title: `Moon Returns to ${day.moonNakshatraName}`,
      action: 'Your monthly birth-star day — ideal for self-care, reflection & personal sankalp.',
      triggerLabel: 'Janma Nakshatra',
    });
  }

  return { badges, tithiItems };
}

/**
 * Generates a personalized remedy & sacred tithi practice schedule across
 * the supplied list of DailyTimingReport entries (Month, Week, or Day).
 */
export function buildRemedySchedule(
  chart: KundaliChart,
  days: DailyTimingReport[],
  natalDoshas: DetectedDosha[]
): ScheduledRemedyDay[] {
  const natalMoon = chart.planets.find((p) => p.id === 'Moon')!;
  const relevantDoshas = natalDoshas.filter(
    (d) => d.present && (d.effectiveState === 'active' || d.effectiveState === 'partial')
  );

  const schedule: ScheduledRemedyDay[] = [];

  for (const day of days) {
    const { badges, tithiItems } = getKeyTithiBadges(day, natalMoon.nakshatraIndex);
    const items: ScheduledRemedyItem[] = [];

    for (const d of relevantDoshas) {
      const rules = DOSHA_SCHEDULE_RULES[d.id] ?? [];
      for (let idx = 0; idx < rules.length; idx++) {
        const rule = rules[idx];
        const hitWeekday = rule.weekdays?.includes(day.weekdayName) ?? false;
        const hitTithi = rule.tithis?.includes(day.tithiNumber) ?? false;
        const hitBirthNak = Boolean(rule.birthNakReturn && day.moonNakshatraIndex === natalMoon.nakshatraIndex);

        if (hitWeekday || hitTithi || hitBirthNak) {
          const triggerLabel = hitTithi
            ? day.tithiNumber === 30
              ? 'Amavasya'
              : day.tithiNumber === 15
              ? 'Purnima'
              : `${day.paksha} ${day.tithiName}`
            : hitBirthNak
            ? 'Janma Nakshatra'
            : day.weekdayName;

          items.push({
            id: `${d.id}-${idx}-${day.dateStr}`,
            source: 'dosha',
            doshaId: d.id,
            doshaName: d.knowledge.name,
            state: d.effectiveState === 'active' ? 'active' : 'partial',
            title: rule.title,
            action: rule.action,
            mantra: rule.mantra,
            triggerLabel,
          });
        }
      }
    }

    const allItems = [...items, ...tithiItems];
    if (allItems.length === 0) continue;

    schedule.push({
      dateStr: day.dateStr,
      weekdayName: day.weekdayName,
      paksha: day.paksha,
      tithiName: day.tithiName,
      tithiInPaksha: day.tithiInPaksha,
      moonNakshatraName: day.moonNakshatraName,
      abhijitWindow: `${day.abhijit.startLocal}–${day.abhijit.endLocal}`,
      rahuKaalWindow: `${day.rahuKaal.startLocal}–${day.rahuKaal.endLocal}`,
      sunriseLocal: day.sunriseLocal,
      badges,
      isKeyTithi: tithiItems.length > 0,
      hasDoshaRemedy: items.length > 0,
      items: allItems,
    });
  }

  return schedule;
}

/**
 * Generates an RFC 5545 (.ics) calendar reminder file string for a scheduled remedy day
 * so users can import Amavasya, Ekadashi, or weekly remedy reminders directly into
 * Google, Apple, or Outlook Calendar.
 */
export function buildRemedyIcsContent(day: ScheduledRemedyDay, personName: string): string {
  const ymd = day.dateStr.replace(/-/g, '');
  const [y, m, d] = day.dateStr.split('-').map(Number);
  const nextDt = new Date(Date.UTC(y, m - 1, d + 1));
  const nextYmd = `${nextDt.getUTCFullYear()}${String(nextDt.getUTCMonth() + 1).padStart(2, '0')}${String(nextDt.getUTCDate()).padStart(2, '0')}`;
  const summary = `VedicAstro Remedies (${personName}): ${day.badges[0] ?? day.weekdayName}`;
  const descLines = [
    `${day.paksha} ${day.tithiName} · Moon in ${day.moonNakshatraName}`,
    `Best window (Abhijit): ${day.abhijitWindow} | Avoid Rahu Kaal: ${day.rahuKaalWindow}`,
    '',
    ...day.items.map((it) => `• [${it.doshaName}] ${it.title}: ${it.action}${it.mantra ? ` (Mantra: ${it.mantra})` : ''}`),
  ];
  const escapedDesc = descLines.join('\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
  const escapedSummary = summary.replace(/,/g, '\\,').replace(/;/g, '\\;');

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//VedicAstro//Remedy Schedule//EN',
    'BEGIN:VEVENT',
    `UID:vedicastro-${ymd}-${Math.random().toString(36).slice(2, 8)}@local`,
    `DTSTART;VALUE=DATE:${ymd}`,
    `DTEND;VALUE=DATE:${nextYmd}`,
    `SUMMARY:${escapedSummary}`,
    `DESCRIPTION:${escapedDesc}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}
