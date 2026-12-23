import { useMemo, useState } from 'react';
import {
  Activity,
  Briefcase,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Compass,
  Heart,
  HeartPulse,
  Info,
  Moon,
  Orbit,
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
  DOMAIN_META,
  FOCUS_DOMAIN_ORDER,
  scoreToZone,
} from '../astro/nakshatraTiming';
import type {
  ActionZone,
  CalendarMode,
  ConfidenceAssessment,
  DailyTimingReport,
  FocusDomain,
} from '../astro/nakshatraTiming';
import { computeYearAnalysis } from '../astro/yearAnalysis';
import type { KundaliChart } from '../astro/types';
import type { SavedProfile } from '../data/savedProfiles';
import { useDisplayLang } from '../context/DisplayLangContext';
import { PulseWaveform } from './PulseWaveform';
import type { PulsePoint } from './PulseWaveform';
import { RemedyScheduleCard } from './RemedyScheduleCard';
import { YantraHeatMap } from './YantraHeatMap';
import { YearHeatMap } from './YearHeatMap';

interface VedicGuruViewProps {
  activeChart: KundaliChart | null;
  savedProfiles: SavedProfile[];
  selectedProfileId: string;
  onSelectProfile: (profileId: string) => void;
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

function confBadgeClass(level: ConfidenceAssessment['level']): string {
  if (level === 'high') return 'conf-pill conf-high';
  if (level === 'moderate') return 'conf-pill conf-moderate';
  return 'conf-pill conf-caution';
}

function ConfidencePill({ assessment, compact = false }: { assessment: ConfidenceAssessment; compact?: boolean }) {
  const title = `${assessment.label} (${assessment.score}%)\nSource: ${assessment.source}\n${assessment.factors.map((f) => `• ${f}`).join('\n')}`;
  return (
    <span className={`${confBadgeClass(assessment.level)} mono`} title={title}>
      {compact ? `${assessment.score}% conf.` : `${assessment.label} · ${assessment.score}%`}
    </span>
  );
}

function domainIcon(dom: Exclude<FocusDomain, 'overall'>) {
  switch (dom) {
    case 'financial':
      return <TrendingUp size={16} />;
    case 'professional':
      return <Briefcase size={16} />;
    case 'health':
      return <HeartPulse size={16} />;
    case 'luck':
      return <Sparkles size={16} />;
    case 'romance':
      return <Heart size={16} />;
    case 'spirituality':
      return <Moon size={16} />;
  }
}

export function VedicGuruView({
  activeChart,
  savedProfiles,
  selectedProfileId,
  onSelectProfile,
}: VedicGuruViewProps) {
  const { planet, planetSub, sign } = useDisplayLang();
  const [calendarMode, setCalendarMode] = useState<CalendarMode>('gregorian');
  const [timeframe, setTimeframe] = useState<'year' | 'month' | 'week' | 'day'>('month');
  const [focus, setFocus] = useState<FocusDomain>('overall');
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [navataraOpen, setNavataraOpen] = useState(false);
  const [navataraFilter, setNavataraFilter] = useState<'all' | 'auspicious' | 'mixed' | 'caution'>('all');

  const [viewYear, setViewYear] = useState<number>(() => Number(todayStr().slice(0, 4)));
  const [viewMonth, setViewMonth] = useState<number>(() => Number(todayStr().slice(5, 7)));

  // Always follow the shared active Kundali chart synced with Kundali & Backtest Lab
  const chart = activeChart;

  // Precompute a 120-year Vimshottari timeline once per chart & selected anchor date
  // (daily lookups resolve exact active MD/AD/PD dynamically for every date!)
  const dasha = useMemo(
    () =>
      chart
        ? computeVimshottariDasha(chart, { asOfDate: new Date(`${selectedDate}T12:00:00Z`) })
        : null,
    [chart, selectedDate]
  );

  // Separate stable timeline keyed only on chart for the heavy 365-day Year Report
  const yearDasha = useMemo(
    () =>
      chart
        ? computeVimshottariDasha(chart, { asOfDate: new Date(`${viewYear}-07-01T12:00:00Z`) })
        : null,
    [chart, viewYear]
  );

  const yearReport = useMemo(() => {
    if (!chart || !yearDasha || timeframe !== 'year') return null;
    return computeYearAnalysis(chart, viewYear, yearDasha);
  }, [chart, yearDasha, timeframe, viewYear]);

  const monthDays = useMemo(() => {
    if (!chart || !dasha || timeframe === 'year') return [];
    if (calendarMode === 'hindu') {
      return computeHinduPakshaCycle(chart, selectedDate, dasha).days;
    }
    return computeGregorianMonthTiming(chart, viewYear, viewMonth, dasha);
  }, [chart, dasha, timeframe, calendarMode, viewYear, viewMonth, selectedDate]);

  const weekDays = useMemo(() => {
    if (!chart || !dasha || timeframe === 'year') return [];
    const [y, m, d] = selectedDate.split('-').map(Number);
    const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    const mondayOffset = dow === 0 ? -6 : 1 - dow;
    return computeWeekTiming(chart, addDaysToDateStr(selectedDate, mondayOffset), dasha);
  }, [chart, dasha, timeframe, selectedDate]);

  const dayReport = useMemo<DailyTimingReport | null>(() => {
    if (!chart || !dasha) return null;
    const hit =
      monthDays.find((d) => d.dateStr === selectedDate) ??
      weekDays.find((d) => d.dateStr === selectedDate);
    // Always ensure hourlyPulse is populated (yearReport days skip hourlyPulse for speed)
    return hit && hit.hourlyPulse.length === 24 ? hit : computeDailyTiming(chart, selectedDate, dasha);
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
      timeframe === 'year'
        ? (yearReport?.days ?? []).filter((d) => d.dateStr.startsWith(`${viewYear}-${String(viewMonth).padStart(2, '0')}-`))
        : timeframe === 'day'
        ? [dayReport]
        : timeframe === 'week'
        ? weekDays
        : monthDays;
    return buildRemedySchedule(chart, targetDays, natalDoshas.all);
  }, [chart, dasha, timeframe, yearReport, viewYear, viewMonth, dayReport, weekDays, monthDays]);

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
        <p>Generate a Kundali first to unlock your personal <strong>Time Analysis</strong> report.</p>
      </div>
    );
  }

  const natalMoon = chart.planets.find((p) => p.id === 'Moon')!;
  const personName = chart.input.name.trim() || 'Janma Kundali';

  function shiftPeriod(delta: number) {
    if (timeframe === 'year') {
      const nextY = viewYear + delta;
      setViewYear(nextY);
      setSelectedDate(`${nextY}-${String(viewMonth).padStart(2, '0')}-01`);
      return;
    }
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

  function handleOpenMonthFromYear(month: number) {
    setViewMonth(month);
    setSelectedDate(`${viewYear}-${String(month).padStart(2, '0')}-01`);
    setCalendarMode('gregorian');
    setTimeframe('month');
  }

  // Prepare pulse waveform datasets
  const yearPulsePoints: PulsePoint[] = (yearReport?.months ?? []).map((m) => {
    const score = m.avgScores[focus];
    return {
      key: String(m.month),
      label: m.shortName,
      score,
      zone: scoreToZone(score).zone,
      isSelected: m.month === viewMonth,
      tooltip: `${m.name} ${viewYear} · ${m.dominantDasha}\n${DOMAIN_META[focus].label}: ${score}/100 avg · Conf. ${m.avgConfidence[focus]}%\nPeak days: ${m.peakDays} · Caution days: ${m.cautionDays}`,
    };
  });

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
      tooltip: `${d.dateStr} (${d.weekdayName.slice(0, 3)}) · ${d.paksha} ${d.tithiName} · ${d.tara.name} Tara\n${DOMAIN_META[focus].label}: ${score}/100 · Conf. ${d.confidence[focus].score}%\nFin ${d.scores.financial} · Car ${d.scores.professional} · Hlt ${d.scores.health} · Luck ${d.scores.luck} · Rom ${d.scores.romance} · Spi ${d.scores.spirituality}`,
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
      tooltip: `${d.dateStr} · ${d.tara.name} Tara · ${d.paksha} ${d.tithiName}\n${DOMAIN_META[focus].label}: ${score}/100 · Conf. ${d.confidence[focus].score}%`,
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
      tooltip: `${h.startLocal}–${h.endLocal} · ${h.lord} Hora (${h.relationToJanma})\n${DOMAIN_META[focus].label}: ${score}/100${h.inAbhijit ? ' · Abhijit Muhurta' : ''}${h.inRahuKaal ? ' · Rahu Kaal' : ''}${h.inYamaganda ? ' · Yamaganda' : ''}`,
    };
  });

  const periodDaysForStats = timeframe === 'week' ? weekDays : monthDays;
  const bestDays = [...periodDaysForStats]
    .sort((a, b) => b.scores[focus] - a.scores[focus])
    .slice(0, 3);
  const cautionDays = [...periodDaysForStats]
    .sort((a, b) => a.scores[focus] - b.scores[focus])
    .slice(0, 3);

  const dailyDomainDescriptions: Record<Exclude<FocusDomain, 'overall'>, (score: number, r: DailyTimingReport) => string> = {
    financial: (s) =>
      s >= 75
        ? 'Supportive for long-term planning, disciplined allocations & reviews.'
        : s >= 55
        ? 'Neutral window — favor scheduled plans over speculative bets.'
        : 'Hibernation zone for fresh risk — research, hedge, and preserve capital.',
    professional: (s) =>
      s >= 75
        ? 'Strong clarity for pitches, launches, interviews & decisive execution.'
        : s >= 55
        ? 'Good for steady delivery, follow-ups, and collaborative planning.'
        : 'Lower outward momentum — focus on deep work, audits, and quiet prep.',
    health: (s) =>
      s >= 75
        ? 'High restorative energy — great for active training & healthy starts.'
        : s >= 55
        ? 'Maintain regular hydration, sleep rhythm, and balanced pacing.'
        : 'Conserve stamina — gentle mobility, calm breathwork, and early rest.',
    luck: (s, r) =>
      s >= 75
        ? `Strong Bhagya grace (Guru Gochar H${r.slowGochar.jupiterHouseFromMoon}) — favorable for dharmic steps.`
        : s >= 55
        ? 'Moderate fortune — rely on preparation, ethics & steady timing.'
        : 'Avoid gambles or testing luck; pause major speculative leaps.',
    romance: (s, r) =>
      s >= 75
        ? `Warm harmony${r.isVivahaNakshatra ? ' (Vivaha star)' : ''} — ideal for affection, talks & bonding.`
        : s >= 55
        ? 'Steady relational tone — prioritize empathy and clear listening.'
        : 'Sensitive for emotional debates — give space and keep tone gentle.',
    spirituality: (s, r) =>
      s >= 75
        ? `${r.isSadhanaTithi ? `${r.paksha} ${r.tithiName} · ` : ''}Elevated inner receptivity for japa, dhyana & seva.`
        : s >= 55
        ? 'Good for daily mantra routine, gratitude, and quiet study.'
        : 'Ground yourself gently with breathwork and simple reflection.',
  };

  return (
    <div className="guru-page">
      {/* Header & Controls Strip */}
      <div className="summary-strip guru-header-card">
        <div className="guru-top-row">
          <div>
            <div className="guru-eyebrow">
              <Compass size={14} />
              <span>Classical Vedic Timing · Navatara, Gochar, Dasha &amp; Confidence Scoring</span>
            </div>
            <h2 className="chart-person-name">
              Time Analysis — {personName}
            </h2>
            <p className="chart-meta-line">
              Janma Nakshatra: <strong>{natalMoon.nakshatraName}</strong> (Pada {natalMoon.pada}, Lord{' '}
              <strong>{planet(natalMoon.nakshatraLord)}</strong>) · Moon Sign: <strong>{sign(natalMoon.signIndex)}</strong> · Running:{' '}
              <strong>
                {dayReport.activeMdLord ? planet(dayReport.activeMdLord) : '—'}–{dayReport.activeAdLord ? planet(dayReport.activeAdLord) : '—'}
                {dayReport.activePdLord ? `–${planet(dayReport.activePdLord)}` : ''}
              </strong>
            </p>
          </div>

          <div className="guru-user-select no-print">
            {savedProfiles.length > 0 && (
              <select
                aria-label="Choose saved Kundali for Time Analysis report"
                className="input input-sm"
                value={selectedProfileId}
                onChange={(e) => onSelectProfile(e.target.value)}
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
                { id: 'year', label: 'Year Report' },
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

          {timeframe !== 'year' && (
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
          )}

          <div className="guru-nav-group">
            <button
              type="button"
              className="secondary-btn nav-icon-btn"
              onClick={() => shiftPeriod(-1)}
              aria-label="Previous cycle"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="guru-period-label">
              {timeframe === 'year'
                ? `Year ${viewYear}`
                : calendarMode === 'hindu'
                ? `Paksha · ${selectedDate.slice(0, 7)}`
                : `${MONTH_NAMES[viewMonth - 1]} ${viewYear}`}
            </span>
            <button
              type="button"
              className="secondary-btn nav-icon-btn"
              onClick={() => shiftPeriod(1)}
              aria-label="Next cycle"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>

        {/* Second Toolbar Row: All 7 Focus Domains */}
        <div className="guru-domain-toolbar no-print">
          <span className="guru-domain-filter-label">Focus:</span>
          <div className="segmented domain-segmented" role="radiogroup" aria-label="Focus domain">
            {FOCUS_DOMAIN_ORDER.map((domId) => (
              <button
                key={domId}
                type="button"
                role="radio"
                aria-checked={focus === domId}
                className={`seg-btn${focus === domId ? ' is-active' : ''}`}
                onClick={() => setFocus(domId)}
              >
                {DOMAIN_META[domId].shortLabel}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* YEAR REPORT MODE */}
      {timeframe === 'year' && yearReport && (
        <div className="year-report-section">
          {/* Annual Overview Strip */}
          <div className="year-kpi-grid">
            <div className="stat-box">
              <span className="stat-label">{viewYear} Overall Avg</span>
              <span className="stat-value mono">{yearReport.avgOverall}/100</span>
              <ConfidencePill assessment={yearReport.overallConfidence} compact />
            </div>
            <div className="stat-box">
              <span className="stat-label">Jupiter (Guru) Gochar</span>
              <span className="stat-value">
                {yearReport.gocharReports[0]?.spans[0]?.signName ?? '—'}
              </span>
              <span className="stat-detail">
                H{yearReport.gocharReports[0]?.spans[0]?.houseFromMoon} from Moon
                {yearReport.gocharReports[0]?.ingresses.length
                  ? ` → ${yearReport.gocharReports[0].ingresses[0].toSignName}`
                  : ''}
              </span>
            </div>
            <div className="stat-box">
              <span className="stat-label">Saturn (Shani) Phase</span>
              <span className="stat-value">
                {yearReport.gocharReports[1]?.spans[0]?.signName ?? '—'}
              </span>
              <span className="stat-detail">
                {yearReport.gocharReports[1]?.spans[0]?.specialPhase ??
                  `H${yearReport.gocharReports[1]?.spans[0]?.houseFromMoon} from Moon`}
              </span>
            </div>
            <div className="stat-box">
              <span className="stat-label">Sacred Sadhana Tithis</span>
              <span className="stat-value mono">
                {yearReport.sadhanaCounts.ekadashi} Ek · {yearReport.sadhanaCounts.purnima} Pu · {yearReport.sadhanaCounts.amavasya} Am
              </span>
              <span className="stat-detail">
                {yearReport.sadhanaCounts.pradosh} Pradosh · {yearReport.sadhanaCounts.vivahaNakshatraDays} Vivaha star days
              </span>
            </div>
          </div>

          {/* 365/366-Day Calendar Heat Map + 12-Month × 7-Domain Matrix */}
          <YearHeatMap
            year={yearReport.year}
            days={yearReport.days}
            months={yearReport.months}
            focus={focus}
            selectedDateStr={selectedDate}
            onSelectDay={handleSelectDay}
            onSelectMonth={handleOpenMonthFromYear}
          />

          {/* Monthly Trend Waveform */}
          <PulseWaveform
            points={yearPulsePoints}
            title={`${viewYear} Monthly Trend — ${DOMAIN_META[focus].label}`}
            subtitle="Click any month node to open its circular Yantra Heat Map"
            onSelectKey={(k) => handleOpenMonthFromYear(Number(k))}
            height={220}
          />

          {/* 6-Domain Annual Summary Cards with Confidence */}
          <div className="table-card">
            <div className="table-header-row">
              <div>
                <h3 className="section-title">{viewYear} Analysis Across All 6 Parameters</h3>
                <p className="section-subtitle">
                  Each annual assessment pairs classical Bhava/Gochar drivers with a transparent Confidence % score
                </p>
              </div>
            </div>

            <div className="guru-domains-grid">
              {yearReport.domains.map((dom) => {
                const z = scoreToZone(dom.avgScore);
                return (
                  <div key={dom.domain} className={`guru-domain-card zone-border-${z.zone}`}>
                    <div className="guru-domain-head">
                      <span className="guru-domain-title">
                        {domainIcon(dom.domain)} {dom.label}
                      </span>
                      <span className={`mono ${zoneBadgeClass(z.zone)}`}>{dom.avgScore}/100</span>
                    </div>
                    <div className="year-dom-meta">
                      <span>{dom.sanskritTerm}</span>
                      <ConfidencePill assessment={dom.confidence} compact />
                    </div>
                    <div className="mini-bar" style={{ width: '100%' }}>
                      <div
                        className={`mini-bar-fill bar-${z.zone === 'peak' || z.zone === 'supportive' ? 'matched' : z.zone === 'neutral' ? 'partial' : 'dosha'}`}
                        style={{ width: `${dom.avgScore}%` }}
                      />
                    </div>
                    <p className="dosha-detail">{dom.summary}</p>
                    <div className="year-dom-peaks mono">
                      <span>Best: <strong>{dom.bestMonth.name.slice(0, 3)}</strong> ({dom.bestMonth.score})</span>
                      <span>Quiet: <strong>{dom.quietestMonth.name.slice(0, 3)}</strong> ({dom.quietestMonth.score})</span>
                      <span>{dom.peakDaysCount} peak / {dom.cautionDaysCount} caut.</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Key Statements with Explicit Confidence Scoring */}
          <div className="table-card">
            <div className="table-header-row">
              <div>
                <h3 className="section-title">
                  <Info size={17} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                  Key {viewYear} Statements &amp; Confidence Audit
                </h3>
                <p className="section-subtitle">
                  Hover any confidence badge for exact classical sources, lineage differences, and doubt factors
                </p>
              </div>
            </div>

            <div className="year-statements-list">
              {yearReport.statements.map((st) => (
                <div key={st.id} className={`year-statement-card tone-${st.tone}`}>
                  <div className="year-statement-head">
                    <span className="year-statement-title">{st.title}</span>
                    <ConfidencePill assessment={st.confidence} />
                  </div>
                  <p className="year-statement-body">{st.statement}</p>
                  <div className="year-statement-source">
                    <strong>Basis:</strong> {st.confidence.source}
                    {st.confidence.factors.length > 0 && (
                      <span className="year-statement-note"> · {st.confidence.factors[0]}</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Peak & Caution Days of the Year */}
          <div className="guru-windows-grid">
            <div className="highlight-card highlight-friendly">
              <div className="highlight-card-head">
                <Sparkles size={16} />
                <h3>Top 5 Peak Days — {DOMAIN_META[focus].label} ({viewYear})</h3>
              </div>
              <div className="guru-day-list">
                {yearReport.bestDaysByDomain[focus].map((d) => (
                  <button
                    key={`yr-best-${d.dateStr}`}
                    type="button"
                    className="guru-day-pill"
                    onClick={() => handleSelectDay(d.dateStr)}
                  >
                    <span>
                      <strong>{d.dateStr}</strong> ({d.weekdayName.slice(0, 3)}) · {d.tara.name} · {d.paksha.slice(0, 2)} {d.tithiName}
                    </span>
                    <span className="mono badge badge-exalted">{d.scores[focus]}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="highlight-card highlight-unfriendly">
              <div className="highlight-card-head">
                <ShieldAlert size={16} />
                <h3>Top 5 Caution / Rest Days — {DOMAIN_META[focus].label} ({viewYear})</h3>
              </div>
              <div className="guru-day-list">
                {yearReport.cautionDaysByDomain[focus].map((d) => (
                  <button
                    key={`yr-caut-${d.dateStr}`}
                    type="button"
                    className="guru-day-pill"
                    onClick={() => handleSelectDay(d.dateStr)}
                  >
                    <span>
                      <strong>{d.dateStr}</strong> ({d.weekdayName.slice(0, 3)}) · {d.tara.name} · {d.paksha.slice(0, 2)} {d.tithiName}
                    </span>
                    <span className="mono badge badge-debilitated">{d.scores[focus]}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Slow-Planet Gochar Timeline & Ingresses */}
          <div className="table-card">
            <div className="table-header-row">
              <div>
                <h3 className="section-title">
                  <Orbit size={17} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                  {viewYear} Slow-Planet Gochar &amp; Sign Ingresses
                </h3>
                <p className="section-subtitle">
                  Jupiter, Saturn, Rahu &amp; Ketu transits from Natal Moon (Phaladeepika Ch. 26) &amp; Lagna
                </p>
              </div>
            </div>
            <div className="table-scroll">
              <table className="planet-table">
                <thead>
                  <tr>
                    <th>Planet</th>
                    <th>Sign Span</th>
                    <th>From Moon / Lagna</th>
                    <th>Days</th>
                    <th>Phase / Tone</th>
                    <th>Confidence</th>
                  </tr>
                </thead>
                <tbody>
                  {yearReport.gocharReports.flatMap((rep) =>
                    rep.spans.map((sp, idx) => (
                      <tr key={`${rep.planet}-${idx}`} className="planet-row">
                        <td><strong>{planet(rep.planet)}</strong></td>
                        <td className="mono">
                          {sign(sp.signIndex)} ({sp.startDateStr.slice(5)} → {sp.endDateStr.slice(5)})
                        </td>
                        <td className="mono">H{sp.houseFromMoon} / H{sp.houseFromLagna}</td>
                        <td className="mono">{sp.daysInYear}d</td>
                        <td>
                          <span
                            className={`badge ${
                              sp.polarity === 'benefic'
                                ? 'badge-exalted'
                                : sp.polarity === 'challenging'
                                ? 'badge-debilitated'
                                : 'badge-own'
                            }`}
                          >
                            {sp.specialPhase ?? (sp.polarity === 'benefic' ? 'Benefic' : sp.polarity === 'challenging' ? 'Challenging' : 'Neutral')}
                          </span>
                        </td>
                        <td><ConfidencePill assessment={rep.confidence} compact /></td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Vimshottari Dasha Transitions During Year */}
          <div className="table-card">
            <div className="table-header-row">
              <div>
                <h3 className="section-title">{viewYear} Vimshottari Dasha Transitions</h3>
                <p className="section-subtitle">
                  Active Mahadasha, Antardasha &amp; Pratyantardasha windows overlapping {viewYear} (Gregorian 365.2425-day year basis)
                </p>
              </div>
            </div>
            <div className="table-scroll">
              <table className="planet-table">
                <thead>
                  <tr>
                    <th>Level</th>
                    <th>Period</th>
                    <th>Active Window in {viewYear}</th>
                    <th>Days</th>
                  </tr>
                </thead>
                <tbody>
                  {yearReport.dashaTransitions.map((tr, i) => (
                    <tr key={`${tr.level}-${tr.startDateStr}-${i}`} className="planet-row">
                      <td><span className="pada-chip mono">{tr.level}</span></td>
                      <td><strong>{tr.label}</strong></td>
                      <td className="mono">{tr.startDateStr} → {tr.endDateStr}</td>
                      <td className="mono">{tr.daysInYear}d</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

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
                    : '7 concentric rings covering Focus, Finance, Career, Health, Luck, Romance & Spirituality'}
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
              title={`Monthly Signal Pulse — ${DOMAIN_META[focus].label}`}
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
            title={`7-Day Energy Pulse — ${DOMAIN_META[focus].label}`}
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
                    <span title={`Career ${d.scores.professional}`}>C {d.scores.professional}</span>
                    <span title={`Health ${d.scores.health}`}>H {d.scores.health}</span>
                    <span title={`Luck ${d.scores.luck}`}>L {d.scores.luck}</span>
                    <span title={`Romance ${d.scores.romance}`}>R {d.scores.romance}</span>
                    <span title={`Spirituality ${d.scores.spirituality}`}>S {d.scores.spirituality}</span>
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
                    <div><strong>Luck:</strong> {tara.luckTip}</div>
                    <div><strong>Romance:</strong> {tara.romanceTip}</div>
                    <div><strong>Spirituality:</strong> {tara.spiritualityTip}</div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Selected Day Time Analysis Report & 24-Hour Hora Pulse (shown across all timeframes!) */}
      <div className="table-card guru-day-card">
        <div className="table-header-row">
          <div>
            <h3 className="section-title">
              Daily Time Analysis — {dayReport.dateStr} ({dayReport.weekdayName})
            </h3>
            <p className="section-subtitle">{dayReport.headline}</p>
          </div>
          <div className="legend-row">
            <ConfidencePill assessment={dayReport.overallConfidence} />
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
              Day {dayReport.tithiInPaksha}/15
              {dayReport.isRiktaTithi ? ' · Rikta (Caution)' : ''}
              {dayReport.isSadhanaTithi ? ' · Sadhana Tithi' : ''}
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

        {/* 6 Domain Score Cards with Confidence */}
        <div className="guru-domains-grid">
          {(['financial', 'professional', 'health', 'luck', 'romance', 'spirituality'] as const).map((domKey) => {
            const meta = DOMAIN_META[domKey];
            const score = dayReport.scores[domKey];
            const conf = dayReport.confidence[domKey];
            const z = scoreToZone(score);
            return (
              <div key={domKey} className={`guru-domain-card zone-border-${z.zone}`}>
                <div className="guru-domain-head">
                  <span className="guru-domain-title">{domainIcon(domKey)} {meta.label}</span>
                  <span className={`mono ${zoneBadgeClass(z.zone)}`}>{score}/100</span>
                </div>
                <div className="year-dom-meta">
                  <span>{meta.sanskritTerm}</span>
                  <ConfidencePill assessment={conf} compact />
                </div>
                <div className="mini-bar" style={{ width: '100%' }}>
                  <div
                    className={`mini-bar-fill bar-${z.zone === 'peak' || z.zone === 'supportive' ? 'matched' : z.zone === 'neutral' ? 'partial' : 'dosha'}`}
                    style={{ width: `${score}%` }}
                  />
                </div>
                <p className="dosha-detail">{dailyDomainDescriptions[domKey](score, dayReport)}</p>
              </div>
            );
          })}
        </div>

        {/* Audit / Doubt Notes if any */}
        {dayReport.auditNotes.length > 0 && (
          <div className="audit-callout">
            <div className="audit-callout-head">
              <Info size={14} />
              <span>Interpretive Notes &amp; Confidence Context</span>
            </div>
            <ul className="dosha-kb-list">
              {dayReport.auditNotes.map((n, i) => (
                <li key={i}>{n}</li>
              ))}
            </ul>
          </div>
        )}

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

        {/* 24-Hour Planetary Hora Signal Pulse (True unequal day/night horas) */}
        <PulseWaveform
          points={dayPulsePoints}
          title={`24-Hour Hora & Muhurta Pulse (${dayReport.dateStr})`}
          subtitle="True unequal day/night Horas from local sunrise & sunset · Green = Abhijit · Red = Rahu Kaal · Gold = Yamaganda"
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
          This Time Analysis report is calculated using classical Navatara, Chandra Bala (Phaladeepika Ch. 26),
          Tithi/Paksha (Surya Siddhanta), Muhurta Chintamani, true unequal Planetary Hora, and Vimshottari Dasha
          (BPHS) frameworks. Numerical 0–100 indexes and confidence scores are transparent analytical aids for
          mindful reflection — not licensed financial, investment, legal, or medical advice.
        </p>
      </div>
    </div>
  );
}
