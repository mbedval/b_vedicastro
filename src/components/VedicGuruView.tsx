import { useMemo, useState } from 'react';
import {
  Activity,
  Briefcase,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Compass,
  HeartPulse,
  Moon,
  ShieldAlert,
  Sparkles,
  Sun,
  TrendingUp,
} from 'lucide-react';
import { computeVimshottariDasha } from '../astro/dasha';
import { analyzeNatalDoshas } from '../astro/doshas';
import { computeNavamsaChart } from '../astro/navamsa';
import { buildRemedySchedule } from '../astro/remedySchedule';
import {
  addDaysToDateStr,
  buildPersonalNavatara,
  computeDailyTiming,
  computeGregorianMonthTiming,
  computeHinduPakshaCycle,
  computeNakshatraPlanetCompatibility,
  computeWeekTiming,
  scoreToZone,
} from '../astro/nakshatraTiming';
import type {
  ActionZone,
  CalendarMode,
  DailyTimingReport,
  FocusDomain,
} from '../astro/nakshatraTiming';
import { calculateKundali } from '../astro/kundali';
import type { KundaliChart } from '../astro/types';
import { profileToBirthInput } from '../data/savedProfiles';
import type { SavedProfile } from '../data/savedProfiles';
import { useDisplayLang } from '../context/DisplayLangContext';
import { PulseWaveform } from './PulseWaveform';
import type { PulsePoint } from './PulseWaveform';
import { RemedyScheduleCard } from './RemedyScheduleCard';
import { YantraHeatMap } from './YantraHeatMap';

interface VedicGuruViewProps {
  activeChart: KundaliChart | null;
  savedProfiles: SavedProfile[];
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function todayStr(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function zoneBadgeClass(zone: ActionZone): string {
  if (zone === 'peak' || zone === 'supportive') return 'badge badge-exalted';
  if (zone === 'neutral') return 'badge badge-own';
  return 'badge badge-debilitated';
}

export function VedicGuruView({ activeChart, savedProfiles }: VedicGuruViewProps) {
  const { planet, planetSub, sign } = useDisplayLang();
  const [selectedProfileId, setSelectedProfileId] = useState<string>('');
  const [calendarMode, setCalendarMode] = useState<CalendarMode>('gregorian');
  const [timeframe, setTimeframe] = useState<'month' | 'week' | 'day'>('month');
  const [focus, setFocus] = useState<FocusDomain>('overall');
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [navataraOpen, setNavataraOpen] = useState(false);
  const [navataraFilter, setNavataraFilter] = useState<'all' | 'auspicious' | 'mixed' | 'caution'>('all');

  const [viewYear, setViewYear] = useState<number>(() => Number(todayStr().slice(0, 4)));
  const [viewMonth, setViewMonth] = useState<number>(() => Number(todayStr().slice(5, 7)));

  // Use selected saved user if chosen, otherwise fall back to current active Kundali chart
  const chart = useMemo(() => {
    if (selectedProfileId) {
      const profile = savedProfiles.find((p) => p.id === selectedProfileId);
      if (profile) {
        try {
          return calculateKundali(profileToBirthInput(profile));
        } catch {
          return activeChart;
        }
      }
    }
    return activeChart;
  }, [selectedProfileId, savedProfiles, activeChart]);

  const dasha = useMemo(
    () =>
      chart
        ? computeVimshottariDasha(chart, { asOfDate: new Date(`${selectedDate}T12:00:00Z`) })
        : null,
    [chart, selectedDate]
  );

  const monthDays = useMemo(() => {
    if (!chart || !dasha) return [];
    if (calendarMode === 'hindu') {
      return computeHinduPakshaCycle(chart, selectedDate, dasha).days;
    }
    return computeGregorianMonthTiming(chart, viewYear, viewMonth, dasha);
  }, [chart, dasha, calendarMode, viewYear, viewMonth, selectedDate]);

  const weekDays = useMemo(() => {
    if (!chart || !dasha) return [];
    // Anchor week starting from Monday of selectedDate's week
    const [y, m, d] = selectedDate.split('-').map(Number);
    const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    const mondayOffset = dow === 0 ? -6 : 1 - dow;
    return computeWeekTiming(chart, addDaysToDateStr(selectedDate, mondayOffset), dasha);
  }, [chart, dasha, selectedDate]);

  const dayReport = useMemo<DailyTimingReport | null>(() => {
    if (!chart || !dasha) return null;
    const hit =
      monthDays.find((d) => d.dateStr === selectedDate) ??
      weekDays.find((d) => d.dateStr === selectedDate);
    return hit ?? computeDailyTiming(chart, selectedDate, dasha);
  }, [chart, dasha, monthDays, weekDays, selectedDate]);

  const compatRows = useMemo(() => {
    if (!chart || !dayReport || !dasha) return [];
    return computeNakshatraPlanetCompatibility(chart, dayReport, dasha);
  }, [chart, dayReport, dasha]);

  const personalNavatara = useMemo(() => {
    if (!chart) return [];
    const moon = chart.planets.find((p) => p.id === 'Moon')!;
    return buildPersonalNavatara(moon.nakshatraIndex);
  }, [chart]);

  const remedySchedule = useMemo(() => {
    if (!chart || !dasha || !dayReport) return [];
    const navamsa = computeNavamsaChart(chart);
    const natalDoshas = analyzeNatalDoshas(chart, { navamsa, dasha });
    const targetDays =
      timeframe === 'day'
        ? [dayReport]
        : timeframe === 'week'
        ? weekDays
        : monthDays;
    return buildRemedySchedule(chart, targetDays, natalDoshas.all);
  }, [chart, dasha, timeframe, dayReport, weekDays, monthDays]);

  const filteredNavatara = useMemo(() => {
    if (navataraFilter === 'all') return personalNavatara;
    return personalNavatara.filter((row) => row.tara.quality === navataraFilter);
  }, [personalNavatara, navataraFilter]);

  function handleNavataraFilter(next: 'all' | 'auspicious' | 'mixed' | 'caution') {
    setNavataraFilter(next);
    setNavataraOpen(true);
  }

  if (!chart || !dayReport || !dasha) {
    return (
      <div className="empty-state">
        <p>Generate a Kundali first to unlock your personal <strong>Vedic Guru</strong> timing report.</p>
      </div>
    );
  }

  const natalMoon = chart.planets.find((p) => p.id === 'Moon')!;
  const personName = chart.input.name.trim() || 'Janma Kundali';

  function shiftMonth(delta: number) {
    if (calendarMode === 'hindu') {
      setSelectedDate((prev) => addDaysToDateStr(prev, delta * 30));
      return;
    }
    let nextM = viewMonth + delta;
    let nextY = viewYear;
    if (nextM < 1) {
      nextM = 12;
      nextY -= 1;
    } else if (nextM > 12) {
      nextM = 1;
      nextY += 1;
    }
    setViewYear(nextY);
    setViewMonth(nextM);
    setSelectedDate(`${nextY}-${String(nextM).padStart(2, '0')}-01`);
  }

  function handleSelectDay(dateStr: string) {
    setSelectedDate(dateStr);
    const y = Number(dateStr.slice(0, 4));
    const m = Number(dateStr.slice(5, 7));
    if (y !== viewYear || m !== viewMonth) {
      setViewYear(y);
      setViewMonth(m);
    }
  }

  // Prepare pulse waveform datasets
  const monthPulsePoints: PulsePoint[] = monthDays.map((d) => {
    const score = d.scores[focus];
    return {
      key: d.dateStr,
      label:
        calendarMode === 'hindu'
          ? `${d.paksha === 'Krishna' ? 'K' : 'S'}${d.tithiInPaksha}`
          : String(Number(d.dateStr.slice(8))),
      score,
      zone: scoreToZone(score).zone,
      isSelected: d.dateStr === selectedDate,
      tooltip: `${d.dateStr} (${d.weekdayName.slice(0, 3)}) · ${d.paksha} ${d.tithiName} · ${d.tara.name} Tara\n${focus.toUpperCase()}: ${score}/100 · Fin ${d.scores.financial} · Prof ${d.scores.professional} · Health ${d.scores.health}`,
    };
  });

  const weekPulsePoints: PulsePoint[] = weekDays.map((d) => {
    const score = d.scores[focus];
    return {
      key: d.dateStr,
      label: `${d.weekdayName.slice(0, 3)} ${Number(d.dateStr.slice(8))}`,
      score,
      zone: scoreToZone(score).zone,
      isSelected: d.dateStr === selectedDate,
      tooltip: `${d.dateStr} · ${d.tara.name} Tara · ${d.paksha} ${d.tithiName}\n${focus.toUpperCase()}: ${score}/100`,
    };
  });

  const dayPulsePoints: PulsePoint[] = dayReport.hourlyPulse.map((h) => {
    const score = h.scores[focus];
    return {
      key: String(h.hourIndex),
      label: h.startLocal,
      score,
      zone: scoreToZone(score).zone,
      tag: h.inRahuKaal ? 'rahu' : h.inAbhijit ? 'abhijit' : h.inYamaganda ? 'yamaganda' : undefined,
      tooltip: `${h.startLocal}–${h.endLocal} · ${h.lord} Hora (${h.relationToJanma})\n${focus.toUpperCase()}: ${score}/100${h.inAbhijit ? ' · Abhijit Muhurta' : ''}${h.inRahuKaal ? ' · Rahu Kaal' : ''}${h.inYamaganda ? ' · Yamaganda' : ''}`,
    };
  });

  const periodDaysForStats = timeframe === 'week' ? weekDays : monthDays;
  const bestDays = [...periodDaysForStats]
    .sort((a, b) => b.scores[focus] - a.scores[focus])
    .slice(0, 3);
  const cautionDays = [...periodDaysForStats]
    .sort((a, b) => a.scores[focus] - b.scores[focus])
    .slice(0, 3);

  return (
    <div className="guru-page">
      {/* Header & Controls Strip */}
      <div className="summary-strip guru-header-card">
        <div className="guru-top-row">
          <div>
            <div className="guru-eyebrow">
              <Compass size={14} />
              <span>Personal Nakshatra Timing &amp; Conscious Decision Guide</span>
            </div>
            <h2 className="chart-person-name">
              Vedic Guru — {personName}
            </h2>
            <p className="chart-meta-line">
              Janma Nakshatra: <strong>{natalMoon.nakshatraName}</strong> (Pada {natalMoon.pada}, Lord{' '}
              <strong>{planet(natalMoon.nakshatraLord)}</strong>) · Moon Sign: <strong>{sign(natalMoon.signIndex)}</strong> · Running:{' '}
              <strong>
                {dasha.currentMahadasha ? planet(dasha.currentMahadasha.lord) : '—'}–{dasha.currentAntardasha ? planet(dasha.currentAntardasha.lord) : '—'}
                {dasha.currentPratyantardasha ? `–${planet(dasha.currentPratyantardasha.lord)}` : ''}
              </strong>
            </p>
          </div>

          <div className="guru-user-select no-print">
            {savedProfiles.length > 0 && (
              <select
                aria-label="Choose saved Kundali for Vedic Guru report"
                className="input input-sm"
                value={selectedProfileId}
                onChange={(e) => setSelectedProfileId(e.target.value)}
              >
                <option value="">Current chart ({personName})</option>
                {savedProfiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.displayName} — {p.nakshatraName}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {/* Control Toolbar */}
        <div className="guru-toolbar no-print">
          <div className="segmented" role="tablist" aria-label="Timeframe">
            {(
              [
                { id: 'month', label: 'Month Heat Map' },
                { id: 'week', label: 'Weekly Pulse' },
                { id: 'day', label: 'Daily Muhurta' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={timeframe === t.id}
                className={`seg-btn${timeframe === t.id ? ' is-active' : ''}`}
                onClick={() => setTimeframe(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="segmented" role="radiogroup" aria-label="Calendar mode">
            <button
              type="button"
              role="radio"
              aria-checked={calendarMode === 'gregorian'}
              className={`seg-btn${calendarMode === 'gregorian' ? ' is-active' : ''}`}
              onClick={() => setCalendarMode('gregorian')}
            >
              <CalendarDays size={13} /> Gregorian
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={calendarMode === 'hindu'}
              className={`seg-btn${calendarMode === 'hindu' ? ' is-active' : ''}`}
              onClick={() => setCalendarMode('hindu')}
            >
              <Moon size={13} /> Hindu Paksha
            </button>
          </div>

          <div className="segmented" role="radiogroup" aria-label="Focus domain">
            {(
              [
                { id: 'overall', label: 'Overall' },
                { id: 'financial', label: 'Financial' },
                { id: 'professional', label: 'Career' },
                { id: 'health', label: 'Health' },
              ] as const
            ).map((d) => (
              <button
                key={d.id}
                type="button"
                role="radio"
                aria-checked={focus === d.id}
                className={`seg-btn${focus === d.id ? ' is-active' : ''}`}
                onClick={() => setFocus(d.id)}
              >
                {d.label}
              </button>
            ))}
          </div>

          <div className="guru-nav-group">
            <button
              type="button"
              className="secondary-btn nav-icon-btn"
              onClick={() => shiftMonth(-1)}
              aria-label="Previous cycle"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="guru-period-label">
              {calendarMode === 'hindu'
                ? `Paksha · ${selectedDate.slice(0, 7)}`
                : `${MONTH_NAMES[viewMonth - 1]} ${viewYear}`}
            </span>
            <button
              type="button"
              className="secondary-btn nav-icon-btn"
              onClick={() => shiftMonth(1)}
              aria-label="Next cycle"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* MONTH MODE: Yantra Circular Heat Map + Pulse Waveform + Highlights */}
      {timeframe === 'month' && (
        <div className="guru-month-grid">
          <div className="chart-card guru-yantra-card">
            <div className="chart-card-header">
              <div>
                <h3 className="section-title">
                  {calendarMode === 'hindu'
                    ? 'Yantra Paksha Cycle (Krishna & Shukla)'
                    : `${MONTH_NAMES[viewMonth - 1]} ${viewYear} — Yantra Energy Wheel`}
                </h3>
                <p className="section-subtitle">
                  {calendarMode === 'hindu'
                    ? '30 lunar tithis (K1–K15 waning & S1–S15 waxing) aligned with your birth Nakshatra'
                    : 'Concentric daily energy map across Overall, Financial, Career & Health'}
                </p>
              </div>
            </div>

            <YantraHeatMap
              days={monthDays}
              calendarMode={calendarMode}
              focus={focus}
              selectedDateStr={selectedDate}
              onSelectDay={handleSelectDay}
            />
          </div>

          <div className="guru-side-stack">
            <PulseWaveform
              points={monthPulsePoints}
              title={`Monthly Signal Pulse — ${focus[0].toUpperCase() + focus.slice(1)}`}
              subtitle="Peaks signal active execution windows; valleys signal hibernation / caution"
              onSelectKey={handleSelectDay}
              height={220}
            />

            <div className="guru-windows-grid">
              <div className="highlight-card highlight-friendly">
                <div className="highlight-card-head">
                  <Sparkles size={16} />
                  <h3>Peak Active Days</h3>
                </div>
                <div className="guru-day-list">
                  {bestDays.map((d) => (
                    <button
                      key={`best-${d.dateStr}`}
                      type="button"
                      className="guru-day-pill"
                      onClick={() => handleSelectDay(d.dateStr)}
                    >
                      <span>
                        <strong>{d.dateStr}</strong> ({d.weekdayName.slice(0, 3)}) · {d.tara.name}
                      </span>
                      <span className="mono badge badge-exalted">{d.scores[focus]}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="highlight-card highlight-unfriendly">
                <div className="highlight-card-head">
                  <ShieldAlert size={16} />
                  <h3>Hibernation / Caution Days</h3>
                </div>
                <div className="guru-day-list">
                  {cautionDays.map((d) => (
                    <button
                      key={`caut-${d.dateStr}`}
                      type="button"
                      className="guru-day-pill"
                      onClick={() => handleSelectDay(d.dateStr)}
                    >
                      <span>
                        <strong>{d.dateStr}</strong> ({d.weekdayName.slice(0, 3)}) · {d.tara.name}
                      </span>
                      <span className="mono badge badge-debilitated">{d.scores[focus]}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* WEEK MODE: 7-Day Signal Pulse + Actionable Cards */}
      {timeframe === 'week' && (
        <>
          <PulseWaveform
            points={weekPulsePoints}
            title="7-Day Energy Pulse & Action Zones"
            subtitle="Click any day to inspect its exact Abhijit Muhurta, Rahu Kaal, and hourly Hora waveform"
            onSelectKey={handleSelectDay}
            height={230}
          />

          <div className="guru-week-grid">
            {weekDays.map((d) => {
              const isSel = d.dateStr === selectedDate;
              return (
                <button
                  key={d.dateStr}
                  type="button"
                  className={`guru-week-card${isSel ? ' is-selected' : ''} zone-${d.zone}`}
                  onClick={() => handleSelectDay(d.dateStr)}
                >
                  <div className="guru-week-head">
                    <span className="guru-week-day">{d.weekdayName.slice(0, 3)}</span>
                    <span className="mono guru-week-date">{d.dateStr.slice(5)}</span>
                  </div>
                  <div className="guru-week-score mono">{d.scores[focus]}</div>
                  <span className={zoneBadgeClass(d.zone)}>{d.zoneLabel}</span>
                  <div className="guru-week-meta">
                    <div><strong>{d.tara.name}</strong> Tara</div>
                    <div>{d.paksha.slice(0, 2)} · {d.tithiName}</div>
                    <div>Chandra: H{d.chandraBalaHouse}{d.isChandraAshtama ? ' ⚠' : ''}</div>
                  </div>
                  <div className="guru-week-mini-bars">
                    <span title={`Financial ${d.scores.financial}`}>F {d.scores.financial}</span>
                    <span title={`Career ${d.scores.professional}`}>P {d.scores.professional}</span>
                    <span title={`Health ${d.scores.health}`}>H {d.scores.health}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </>
      )}

      {/* Personalized Collapsible & Filterable Navatara (9-Tara) Toolbar */}
      <div className="table-card navatara-guide-card">
        <div className="navatara-toolbar">
          <button
            type="button"
            className="navatara-toggle-btn"
            aria-expanded={navataraOpen}
            onClick={() => setNavataraOpen((prev) => !prev)}
          >
            <div>
              <h3 className="section-title">
                Navatara Guide — Your 9 Taras (from {natalMoon.nakshatraName})
              </h3>
              <p className="section-subtitle">
                {navataraOpen
                  ? 'Click any quality pill to filter · Today’s star group is highlighted'
                  : 'Collapsed · Click to expand or pick a filter pill (Sampat, Sadhaka, Pratyari, Naidhana…)'}
              </p>
            </div>
          </button>

          <div className="navatara-toolbar-right no-print">
            <div className="navatara-filter-pills" role="tablist" aria-label="Filter Taras by quality">
              <button
                type="button"
                role="tab"
                aria-selected={navataraFilter === 'all'}
                className={`filter-pill filter-all${navataraFilter === 'all' && navataraOpen ? ' is-active' : ''}`}
                onClick={() => handleNavataraFilter('all')}
              >
                All ({personalNavatara.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={navataraFilter === 'auspicious'}
                className={`filter-pill filter-good${navataraFilter === 'auspicious' && navataraOpen ? ' is-active' : ''}`}
                onClick={() => handleNavataraFilter('auspicious')}
              >
                Auspicious ({personalNavatara.filter((r) => r.tara.quality === 'auspicious').length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={navataraFilter === 'mixed'}
                className={`filter-pill filter-mixed${navataraFilter === 'mixed' && navataraOpen ? ' is-active' : ''}`}
                onClick={() => handleNavataraFilter('mixed')}
              >
                Mixed ({personalNavatara.filter((r) => r.tara.quality === 'mixed').length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={navataraFilter === 'caution'}
                className={`filter-pill filter-caution${navataraFilter === 'caution' && navataraOpen ? ' is-active' : ''}`}
                onClick={() => handleNavataraFilter('caution')}
              >
                Caution ({personalNavatara.filter((r) => r.tara.quality === 'caution').length})
              </button>
            </div>

            <button
              type="button"
              className="secondary-btn navatara-chevron-btn"
              aria-expanded={navataraOpen}
              aria-label={navataraOpen ? 'Collapse Navatara Guide' : 'Expand Navatara Guide'}
              onClick={() => setNavataraOpen((prev) => !prev)}
            >
              {navataraOpen ? 'Hide' : 'Show'}
            </button>
          </div>
        </div>

        {navataraOpen && (
          <div className="navatara-grid">
            {filteredNavatara.map(({ tara, nakshatras }) => {
              const isToday = dayReport.tara.index === tara.index;
              const qCls =
                tara.quality === 'auspicious'
                  ? 'tara-good'
                  : tara.quality === 'caution'
                  ? 'tara-caution'
                  : 'tara-mixed';
              const badgeCls =
                tara.quality === 'auspicious'
                  ? 'badge badge-exalted'
                  : tara.quality === 'caution'
                  ? 'badge badge-debilitated'
                  : 'badge badge-own';
              return (
                <div
                  key={tara.name}
                  className={`navatara-card ${qCls}${isToday ? ' is-selected' : ''}`}
                >
                  <div className="navatara-head">
                    <div>
                      <div className="navatara-name">
                        <span className="mono navatara-num">{tara.index + 1}.</span> {tara.name}
                        {isToday && <span className="pada-chip tara-active-chip">Selected Day</span>}
                      </div>
                      <div className="navatara-meaning">
                        {tara.sanskrit} · {tara.meaning}
                      </div>
                    </div>
                    <span className={`mono ${badgeCls}`}>{tara.baseScore}</span>
                  </div>

                  <div className="navatara-naks">
                    <strong>Your stars:</strong> {nakshatras.join(', ')}
                  </div>

                  <div className="navatara-tips">
                    <div><strong>Financial:</strong> {tara.financialTip}</div>
                    <div><strong>Career:</strong> {tara.careerTip}</div>
                    <div><strong>Health:</strong> {tara.healthTip}</div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Selected Day Vedic Guru Report & 24-Hour Hora Pulse (shown across all timeframes!) */}
      <div className="table-card guru-day-card">
        <div className="table-header-row">
          <div>
            <h3 className="section-title">
              Daily Vedic Guru — {dayReport.dateStr} ({dayReport.weekdayName})
            </h3>
            <p className="section-subtitle">{dayReport.headline}</p>
          </div>
          <div className="legend-row">
            <span className={zoneBadgeClass(dayReport.zone)}>
              {dayReport.zoneLabel} ({dayReport.scores.overall}/100)
            </span>
          </div>
        </div>

        {/* Panchang & Muhurta Strip */}
        <div className="guru-panchang-grid">
          <div className="stat-box">
            <span className="stat-label">Paksha &amp; Tithi</span>
            <span className="stat-value">{dayReport.paksha} {dayReport.tithiName}</span>
            <span className="stat-detail">
              Day {dayReport.tithiInPaksha}/15{dayReport.isRiktaTithi ? ' · Rikta (Avoid fresh risk)' : ''}
            </span>
          </div>
          <div className="stat-box">
            <span className="stat-label">Navatara &amp; Moon</span>
            <span className="stat-value">{dayReport.tara.name} Tara</span>
            <span className="stat-detail">
              {dayReport.moonNakshatraName} P{dayReport.moonPada} · Chandra H{dayReport.chandraBalaHouse}
            </span>
          </div>
          <div className="stat-box muhurta-good">
            <span className="stat-label"><Sun size={11} /> Abhijit Muhurta</span>
            <span className="stat-value mono">
              {dayReport.abhijit.startLocal}–{dayReport.abhijit.endLocal}
            </span>
            <span className="stat-detail">Auspicious peak decision window</span>
          </div>
          <div className="stat-box muhurta-bad">
            <span className="stat-label"><ShieldAlert size={11} /> Rahu Kaal</span>
            <span className="stat-value mono">
              {dayReport.rahuKaal.startLocal}–{dayReport.rahuKaal.endLocal}
            </span>
            <span className="stat-detail">
              Yamaganda {dayReport.yamaganda.startLocal}–{dayReport.yamaganda.endLocal}
            </span>
          </div>
          <div className="stat-box">
            <span className="stat-label">Sun / Dasha</span>
            <span className="stat-value mono">{dayReport.sunriseLocal} / {dayReport.sunsetLocal}</span>
            <span className="stat-detail">{dayReport.dashaAlignmentLabel}</span>
          </div>
        </div>

        {/* 3 Domain Score Cards */}
        <div className="guru-domains-grid">
          {[
            {
              icon: <TrendingUp size={16} />,
              label: 'Financial & Investment',
              score: dayReport.scores.financial,
              desc:
                dayReport.scores.financial >= 75
                  ? 'Supportive for long-term planning, disciplined allocations & reviews.'
                  : dayReport.scores.financial >= 55
                  ? 'Neutral window — favor scheduled plans over speculative bets.'
                  : 'Hibernation zone for fresh risk — research, hedge, and preserve capital.',
            },
            {
              icon: <Briefcase size={16} />,
              label: 'Professional & Career',
              score: dayReport.scores.professional,
              desc:
                dayReport.scores.professional >= 75
                  ? 'Strong clarity for pitches, launches, interviews & decisive execution.'
                  : dayReport.scores.professional >= 55
                  ? 'Good for steady delivery, follow-ups, and collaborative planning.'
                  : 'Lower outward momentum — focus on deep work, audits, and quiet prep.',
            },
            {
              icon: <HeartPulse size={16} />,
              label: 'Health & Vitality',
              score: dayReport.scores.health,
              desc:
                dayReport.scores.health >= 75
                  ? 'High restorative energy — great for active training & healthy starts.'
                  : dayReport.scores.health >= 55
                  ? 'Maintain regular hydration, sleep rhythm, and balanced pacing.'
                  : 'Conserve stamina — gentle mobility, calm breathwork, and early rest.',
            },
          ].map((dom) => {
            const z = scoreToZone(dom.score);
            return (
              <div key={dom.label} className={`guru-domain-card zone-border-${z.zone}`}>
                <div className="guru-domain-head">
                  <span className="guru-domain-title">{dom.icon} {dom.label}</span>
                  <span className={`mono ${zoneBadgeClass(z.zone)}`}>{dom.score}/100</span>
                </div>
                <div className="mini-bar" style={{ width: '100%' }}>
                  <div
                    className={`mini-bar-fill bar-${z.zone === 'peak' || z.zone === 'supportive' ? 'matched' : z.zone === 'neutral' ? 'partial' : 'dosha'}`}
                    style={{ width: `${dom.score}%` }}
                  />
                </div>
                <p className="dosha-detail">{dom.desc}</p>
              </div>
            );
          })}
        </div>

        {/* Do / Avoid Decision Strips */}
        <div className="dosha-kb-grid">
          <div className="verdict-callout verdict-cancelled">
            <div className="verdict-callout-head">
              <Sparkles size={15} />
              <span className="verdict-callout-title">Conscious Focus — Best For</span>
            </div>
            <ul className="dosha-kb-list">
              {dayReport.bestFor.map((b, i) => (
                <li key={i}>{b}</li>
              ))}
            </ul>
          </div>

          <div className="verdict-callout verdict-active">
            <div className="verdict-callout-head">
              <ShieldAlert size={15} />
              <span className="verdict-callout-title">Caution — Avoid / Pause</span>
            </div>
            <ul className="dosha-kb-list">
              {dayReport.avoidFor.map((a, i) => (
                <li key={i}>{a}</li>
              ))}
            </ul>
          </div>
        </div>

        {/* 24-Hour Planetary Hora Signal Pulse */}
        <PulseWaveform
          points={dayPulsePoints}
          title={`24-Hour Hora & Muhurta Pulse (${dayReport.dateStr})`}
          subtitle="Green backdrop = Abhijit Muhurta · Red backdrop = Rahu Kaal · Gold backdrop = Yamaganda"
          height={215}
        />
      </div>

      {/* Upcoming Tithis & Personalized Remedy Practice Schedule */}
      <RemedyScheduleCard
        schedule={remedySchedule}
        personName={personName}
        timeframeLabel={
          timeframe === 'day'
            ? dayReport.dateStr
            : timeframe === 'week'
            ? `Week of ${weekDays[0]?.dateStr ?? selectedDate}`
            : calendarMode === 'hindu'
            ? 'Hindu Paksha Cycle'
            : `${MONTH_NAMES[viewMonth - 1]} ${viewYear}`
        }
        selectedDate={selectedDate}
        onSelectDate={handleSelectDay}
      />

      {/* Nakshatra-to-Planet Compatibility Table */}
      <div className="table-card">
        <div className="table-header-row">
          <div>
            <h3 className="section-title">
              <Activity size={18} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              Janma Nakshatra × Planet Compatibility ({natalMoon.nakshatraName})
            </h3>
            <p className="section-subtitle">
              How each planet behaves with your birth Nakshatra Lord ({planet(natalMoon.nakshatraLord)}), active Dasha &amp; today&apos;s roles
            </p>
          </div>
        </div>

        <div className="table-scroll">
          <table className="planet-table">
            <thead>
              <tr>
                <th>Planet</th>
                <th>Relation to {planet(natalMoon.nakshatraLord)}</th>
                <th>Active Role / Dasha</th>
                <th>Financial Guidance</th>
                <th>Health Guidance</th>
              </tr>
            </thead>
            <tbody>
              {compatRows.map((row) => (
                <tr key={row.planet} className="planet-row">
                  <td>
                    <div className="graha-cell">
                      <span className="graha-symbol" style={{ color: row.color }}>
                        {row.symbol}
                      </span>
                      <div>
                        <div className="graha-name">{planet(row.planet)}</div>
                        <div className="graha-sanskrit">{planetSub(row.planet)}</div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <span
                      className={`badge ${
                        row.relationToJanmaLord === 'friend' || row.relationLabel.includes('Self')
                          ? 'badge-exalted'
                          : row.relationToJanmaLord === 'enemy'
                          ? 'badge-debilitated'
                          : 'badge-own'
                      }`}
                    >
                      {row.relationLabel}
                    </span>
                  </td>
                  <td>
                    {row.todayRole ? (
                      <span className="pada-chip">{row.todayRole}</span>
                    ) : (
                      <span className="muted-cell">—</span>
                    )}
                  </td>
                  <td className="reason-cell">{row.financialHint}</td>
                  <td className="reason-cell">{row.healthHint}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="dosha-disclaimer">
          This Vedic Guru timing report is calculated using traditional Navatara, Chandra Bala,
          Tithi/Paksha, Planetary Hora, and Vimshottari Dasha frameworks for mindful self-reflection.
          It is not licensed financial, investment, legal, or medical advice.
        </p>
      </div>
    </div>
  );
}
