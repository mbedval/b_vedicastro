import { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  FlaskConical,
  Plus,
  Sparkles,
  Trash2,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  RATING_LABELS,
  runBacktest,
} from '../astro/backtest';
import type {
  BacktestVerdict,
  EventCategory,
  PhaseRating,
  ScoredPhase,
  TimeHorizon,
} from '../astro/backtest';
import { computeVimshottariDasha } from '../astro/dasha';
import { formatProfileName } from '../astro/naming';
import { addDaysToDateStr, computeWeeklyPlanetMatrix } from '../astro/nakshatraTiming';
import type { KundaliChart } from '../astro/types';
import {
  addCustomEvent,
  deleteCustomEvent,
  loadCustomEventsForSubject,
} from '../data/customBacktestEvents';
import { useDisplayLang } from '../context/DisplayLangContext';

interface BacktestLabViewProps {
  activeChart: KundaliChart | null;
  activeProfileId: string;
}

type HorizonFilter = 'all' | TimeHorizon;

const RATING_COLORS: Record<PhaseRating, string> = {
  worst: '#991b1b',
  bad: '#c2590a',
  mixed: '#ca9a2e',
  good: '#4d7c4f',
  great: '#166534',
};

function ratingBadgeCls(rating: PhaseRating): string {
  if (rating === 'great' || rating === 'good') return 'badge badge-exalted';
  if (rating === 'mixed') return 'badge badge-own';
  return 'badge badge-debilitated';
}

function verdictBadgeCls(verdict: BacktestVerdict): string {
  if (verdict === 'hit') return 'badge badge-exalted';
  if (verdict === 'partial') return 'badge badge-own';
  return 'badge badge-debilitated';
}

function fmtShortDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function getMondayOfDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  const offset = dow === 0 ? -6 : 1 - dow;
  return addDaysToDateStr(dateStr, offset);
}

function getTodayDateStr(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export function BacktestLabView({
  activeChart,
  activeProfileId,
}: BacktestLabViewProps) {
  const { planet, planetAbbr, planetSub, sign, dashaPair } = useDisplayLang();
  const [horizonFilter, setHorizonFilter] = useState<HorizonFilter>('all');
  const [selectedPhaseKey, setSelectedPhaseKey] = useState<string | null>(null);
  const [customVersion, setCustomVersion] = useState(0);

  // Clear inspected phase when switching active profile in the shared Kundali Suite bar
  useEffect(() => {
    setSelectedPhaseKey(null);
  }, [activeProfileId]);
  const [weekStart, setWeekStart] = useState<string>(() => getMondayOfDate(getTodayDateStr()));

  // Custom event training form
  const [evDate, setEvDate] = useState('2020-01-15');
  const [evTitle, setEvTitle] = useState('');
  const [evCategory, setEvCategory] = useState<EventCategory>('Career');
  const [evRating, setEvRating] = useState<PhaseRating>('good');
  const [evDesc, setEvDesc] = useState('');

  // Always analyze the active Kundali synced with the top Kundali Suite bar
  const selectedKey = activeProfileId
    ? `saved:${activeProfileId}`
    : activeChart
    ? `active:${activeChart.input.date}|${activeChart.input.time.slice(0, 5)}|${activeChart.input.placeLabel.toLowerCase()}`
    : '';

  const customEvents = useMemo(
    () => (selectedKey ? loadCustomEventsForSubject(selectedKey) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedKey, customVersion]
  );

  const combinedEvents = useMemo(
    () => [...customEvents].sort((a, b) => a.eventDate.localeCompare(b.eventDate)),
    [customEvents]
  );

  const report = useMemo(
    () => (activeChart ? runBacktest(activeChart.input, combinedEvents) : null),
    [activeChart, combinedEvents]
  );

  const currentMdSpectrum = useMemo(
    () => report?.mahadashaSpectrum.find((m) => m.horizon === 'current') ?? null,
    [report]
  );

  const todayIso = getTodayDateStr();
  const todayMarkerPct = useMemo(() => {
    if (!currentMdSpectrum) return null;
    const startMs = currentMdSpectrum.startDate.getTime();
    const endMs = currentMdSpectrum.endDate.getTime();
    const nowMs = Date.now();
    if (endMs <= startMs) return null;
    return Math.max(0, Math.min(100, ((nowMs - startMs) / (endMs - startMs)) * 100));
  }, [currentMdSpectrum]);

  const weeklyMatrix = useMemo(() => {
    if (!report) return null;
    const dasha = computeVimshottariDasha(report.chart, {
      asOfDate: new Date(`${todayIso}T12:00:00Z`),
    });
    return computeWeeklyPlanetMatrix(report.chart, weekStart, dasha, todayIso);
  }, [report, weekStart, todayIso]);

  if (!activeChart || !report || !weeklyMatrix) {
    return (
      <div className="empty-state">
        <p>
          Select a profile from the top bar or add one in <strong>Profiles</strong> to run{' '}
          <strong>Backtest Lab</strong>.
        </p>
      </div>
    );
  }

  const subjectInput = activeChart.input;
  const activeDisplayName = formatProfileName(subjectInput.name) || 'Active Kundali';

  const inspectedPhase: ScoredPhase | null =
    report.allPhases.find((p) => p.key === selectedPhaseKey) ?? report.currentPhase ?? report.allPhases[0] ?? null;

  function handleAddEvent(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedKey || !evDate || !evTitle.trim()) return;
    addCustomEvent(selectedKey, {
      eventDate: evDate,
      title: evTitle,
      category: evCategory,
      actualRating: evRating,
      description: evDesc,
    });
    setEvTitle('');
    setEvDesc('');
    setCustomVersion((v) => v + 1);
  }

  function handleDeleteEvent(id: string | number) {
    if (!selectedKey) return;
    deleteCustomEvent(selectedKey, id);
    setCustomVersion((v) => v + 1);
  }

  return (
    <div className="bt-page">
      {/* Top Overview Banner */}
      <div className="summary-strip">
        <div className="bt-top-row">
          <div>
            <div className="guru-eyebrow">
              <FlaskConical size={14} />
              <span>Dasha Phase Spectrum &amp; Milestone Calibration</span>
            </div>
            <h2 className="chart-person-name">Backtest Lab — {activeDisplayName}</h2>
            <p className="chart-meta-line">
              Evaluates our classical Dasha scoring model (lordship, Yogakaraka, D1/D9 dignity, Raj Yoga &amp; MD–AD axis) against your own dated life milestones.
            </p>
          </div>

          <div className="bt-portfolio-stats">
            <div className="stat-box">
              <span className="stat-label">Logged Events</span>
              <span className="stat-value mono">{report.metrics.totalEvents}</span>
              <span className="stat-detail mono">for {activeDisplayName}</span>
            </div>
            <div className="stat-box">
              <span className="stat-label">Model Fit</span>
              <span className="stat-value mono">
                {report.metrics.totalEvents > 0 ? `${report.metrics.hitRatePct}%` : '—'}
              </span>
              <span className="stat-detail mono">
                {report.metrics.hits} hit · {report.metrics.partials} close · {report.metrics.misses} miss
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Active Subject Details */}
      <div className="table-card bt-subject-card">
        <div className="table-header-row">
          <div>
            <h3 className="section-title">{activeDisplayName}</h3>
            <p className="section-subtitle">
              {subjectInput.date} {subjectInput.time} · {subjectInput.placeLabel}
            </p>
          </div>
        </div>

        <div className="summary-stats">
          <div className="stat-box">
            <span className="stat-label">Lagna (D1 / D9)</span>
            <span className="stat-value">
              {sign(report.chart.lagna.signIndex)} / {sign(report.navamsa.chart.lagna.signIndex)}
            </span>
            <span className="stat-detail mono">{report.chart.lagna.dmsInSign.short}</span>
          </div>
          <div className="stat-box">
            <span className="stat-label">10th House (Career)</span>
            <span className="stat-value">{sign(report.sectorProfile.tenthHouseSign)}</span>
            <span className="stat-detail">Lord: {planet(report.sectorProfile.tenthLord)}</span>
          </div>
          <div className="stat-box">
            <span className="stat-label">Inferred Focus</span>
            <span className="stat-value" style={{ fontSize: '0.82rem', whiteSpace: 'normal' }}>
              {report.sectorProfile.inferredFocus}
            </span>
          </div>
          <div className="stat-box">
            <span className="stat-label">Strongest Planets</span>
            <span className="stat-value">
              {report.sectorProfile.strongestPlanets.map((p) => planet(p)).join(', ')}
            </span>
            <span className="stat-detail">Top composite strength</span>
          </div>
          <div className="stat-box">
            <span className="stat-label">Case Hit Rate</span>
            <span className="stat-value mono">
              {report.metrics.totalEvents ? `${report.metrics.hitRatePct}%` : '—'}
            </span>
            <span className="stat-detail mono">
              {report.metrics.totalEvents
                ? `${report.metrics.hits}H / ${report.metrics.partials}P / ${report.metrics.misses}M`
                : 'Add events below'}
            </span>
          </div>
        </div>
      </div>

      {/* Past / Current / Future Horizon Forecast Cards */}
      <div className="dosha-grid">
        <div className="dosha-card dosha-clear">
          <div className="dosha-card-header">
            <span className="dosha-card-title">Past Phases ({report.pastSummary.count})</span>
            <span className="badge badge-clear mono">Avg {report.pastSummary.avgScore}</span>
          </div>
          <p className="dosha-detail">
            <strong>Best past phase:</strong>{' '}
            {report.pastSummary.bestPhase
              ? `${dashaPair(report.pastSummary.bestPhase.mdLord, report.pastSummary.bestPhase.adLord)} (${report.pastSummary.bestPhase.startYear}–${report.pastSummary.bestPhase.endYear}, ${report.pastSummary.bestPhase.score})`
              : '—'}
          </p>
          <p className="dosha-detail">
            <strong>Toughest past phase:</strong>{' '}
            {report.pastSummary.worstPhase
              ? `${dashaPair(report.pastSummary.worstPhase.mdLord, report.pastSummary.worstPhase.adLord)} (${report.pastSummary.worstPhase.startYear}–${report.pastSummary.worstPhase.endYear}, ${report.pastSummary.worstPhase.score})`
              : '—'}
          </p>
        </div>

        <div className="dosha-card dosha-mitigated">
          <div className="dosha-card-header">
            <span className="dosha-card-title">Current Running Phase</span>
            {report.currentPhase && (
              <span className={ratingBadgeCls(report.currentPhase.rating)}>
                {report.currentPhase.ratingLabel}
              </span>
            )}
          </div>
          {report.currentPhase ? (
            <>
              <p className="dosha-detail">
                <strong>{dashaPair(report.currentPhase.mdLord, report.currentPhase.adLord)}</strong> (
                <span className="mono">
                  {report.currentPhase.startYear}–{report.currentPhase.endYear}
                </span>
                ) · Score <strong className="mono">{report.currentPhase.score}/100</strong>
              </p>
              <p className="dosha-detail">
                {report.currentPhase.reasons[0] ?? 'Balanced karmic momentum.'}
              </p>
            </>
          ) : (
            <p className="dosha-detail">Historical 120-year Vimshottari cycle has completed.</p>
          )}
        </div>

        <div className="dosha-card dosha-active">
          <div className="dosha-card-header">
            <span className="dosha-card-title">Future Predictive Summary ({report.futureSummary.count})</span>
            <span className="badge badge-clear mono">Avg {report.futureSummary.avgScore}</span>
          </div>
          <p className="dosha-detail">
            <TrendingUp size={13} style={{ verticalAlign: 'middle', color: '#166534' }} />{' '}
            <strong>Next Strong / Raj Yog:</strong>{' '}
            {report.futureSummary.nextPeak
              ? `${dashaPair(report.futureSummary.nextPeak.mdLord, report.futureSummary.nextPeak.adLord)} (${report.futureSummary.nextPeak.startYear}–${report.futureSummary.nextPeak.endYear}, ${report.futureSummary.nextPeak.score})`
              : 'None remaining in cycle'}
          </p>
          <p className="dosha-detail">
            <TrendingDown size={13} style={{ verticalAlign: 'middle', color: '#991b1b' }} />{' '}
            <strong>Next Caution Window:</strong>{' '}
            {report.futureSummary.nextCaution
              ? `${dashaPair(report.futureSummary.nextCaution.mdLord, report.futureSummary.nextCaution.adLord)} (${report.futureSummary.nextCaution.startYear}–${report.futureSummary.nextCaution.endYear}, ${report.futureSummary.nextCaution.score})`
              : 'None remaining in cycle'}
          </p>
        </div>
      </div>

      {/* Colored Lifetime Phase Spectrum Heat Map */}
      <div className="table-card bt-spectrum-card">
        <div className="table-header-row">
          <div>
            <h3 className="section-title">120-Year Colored Phase Spectrum (MD → AD Heat Map)</h3>
            <p className="section-subtitle">
              Dots mark real historical milestones · Click any sub-phase block to inspect its scoring breakdown
            </p>
          </div>
          <div className="segmented no-print" role="tablist" aria-label="Filter phase horizon">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'past', label: 'Past' },
                { id: 'current', label: 'Current' },
                { id: 'future', label: 'Future' },
              ] as const
            ).map((h) => (
              <button
                key={h.id}
                type="button"
                role="tab"
                aria-selected={horizonFilter === h.id}
                className={`seg-btn${horizonFilter === h.id ? ' is-active' : ''}`}
                onClick={() => setHorizonFilter(h.id)}
              >
                {h.label}
              </button>
            ))}
          </div>
        </div>

        <div className="yantra-legend-strip" style={{ justifyContent: 'flex-start', marginBottom: '0.6rem' }}>
          {(['worst', 'bad', 'mixed', 'good', 'great'] as const).map((r) => (
            <span key={r} className="yantra-leg-item">
              <i style={{ background: RATING_COLORS[r] }} /> {RATING_LABELS[r]}
            </span>
          ))}
        </div>

        <div className="bt-spectrum-list">
          {report.mahadashaSpectrum.map((md) => {
            const visibleSubs =
              horizonFilter === 'all'
                ? md.subPhases
                : md.subPhases.filter((s) => s.horizon === horizonFilter);
            if (visibleSubs.length === 0) return null;

            return (
              <div key={md.mdLord} className="bt-md-row">
                <div className="bt-md-label">
                  <div className="bt-md-title">
                    <strong>{planet(md.mdLord)}</strong>
                    {md.horizon === 'current' && <span className="pada-chip tara-active-chip">Now</span>}
                  </div>
                  <div className="mono bt-md-years">
                    {md.startDate.getUTCFullYear()}–{md.endDate.getUTCFullYear()} · {md.avgScore}
                  </div>
                </div>

                <div className="bt-sub-bar">
                  {visibleSubs.map((sub) => {
                    const isSelected = inspectedPhase?.key === sub.key;
                    const hasEvent = sub.eventsInPhase.length > 0;
                    return (
                      <button
                        key={sub.key}
                        type="button"
                        className={`bt-sub-block${isSelected ? ' is-selected' : ''}${sub.horizon === 'current' ? ' is-current' : ''}`}
                        style={{
                          flexGrow: Math.max(0.5, sub.durationYears),
                          backgroundColor: RATING_COLORS[sub.rating],
                        }}
                        title={`${dashaPair(sub.mdLord, sub.adLord)} (${fmtShortDate(sub.startDate)} → ${fmtShortDate(sub.endDate)})\nScore: ${sub.score}/100 (${sub.ratingLabel})${hasEvent ? `\nEvents: ${sub.eventsInPhase.map((e) => e.title).join(', ')}` : ''}`}
                        onClick={() => setSelectedPhaseKey(sub.key)}
                      >
                        <span className="bt-sub-abbr">{planetAbbr(sub.adLord)}</span>
                        {hasEvent && <span className="bt-event-dot" aria-hidden="true" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* Selected Phase Inspector */}
        {inspectedPhase && (
          <div className="bt-inspector">
            <div className="bt-inspector-head">
              <div>
                <strong>
                  {dashaPair(inspectedPhase.mdLord, inspectedPhase.adLord)}
                </strong>{' '}
                <span className="mono muted-cell">
                  ({fmtShortDate(inspectedPhase.startDate)} → {fmtShortDate(inspectedPhase.endDate)})
                </span>
              </div>
              <div className="legend-row">
                <span className="pada-chip" style={{ textTransform: 'capitalize' }}>
                  {inspectedPhase.horizon}
                </span>
                {inspectedPhase.isRajYog && (
                  <span className="badge badge-exalted">
                    <Sparkles size={11} /> Raj Yog
                  </span>
                )}
                <span className={`mono ${ratingBadgeCls(inspectedPhase.rating)}`}>
                  {inspectedPhase.score}/100 · {inspectedPhase.ratingLabel}
                </span>
              </div>
            </div>
            <div className="bt-inspector-reasons">
              {inspectedPhase.reasons.map((r, i) => (
                <span key={i} className="pada-chip">{r}</span>
              ))}
            </div>
            {inspectedPhase.eventsInPhase.length > 0 && (
              <div className="bt-inspector-events">
                <strong>Milestones inside this phase:</strong>{' '}
                {inspectedPhase.eventsInPhase
                  .map((e) => `${e.eventDate}: ${e.title} [${e.actualRating}]`)
                  .join(' · ')}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Zoomed Current Mahadasha Timeline Bar (e.g. Saturn 2012–2031) */}
      {currentMdSpectrum && (
        <div className="table-card bt-timeline-card">
          <div className="table-header-row">
            <div>
              <h3 className="section-title">
                Current Mahadasha Timeline — {planet(currentMdSpectrum.mdLord)} (
                {currentMdSpectrum.startDate.getUTCFullYear()} →{' '}
                {currentMdSpectrum.endDate.getUTCFullYear()})
              </h3>
              <p className="section-subtitle">
                Proportional Antardasha track showing exactly where Today sits inside your active major period
              </p>
            </div>
            <div className="legend-row">
              <span className={`mono ${ratingBadgeCls(currentMdSpectrum.rating)}`}>
                Period Avg: {currentMdSpectrum.avgScore}/100
              </span>
            </div>
          </div>

          <div className="bt-zoom-timeline">
            <div className="bt-zoom-track">
              {currentMdSpectrum.subPhases.map((sub) => {
                const isSelected = inspectedPhase?.key === sub.key;
                const isNow = sub.horizon === 'current';
                return (
                  <button
                    key={`zoom-${sub.key}`}
                    type="button"
                    className={`bt-zoom-seg${isSelected ? ' is-selected' : ''}${isNow ? ' is-now' : ''}`}
                    style={{
                      flexGrow: Math.max(0.5, sub.durationYears),
                      backgroundColor: RATING_COLORS[sub.rating],
                    }}
                    title={`${sub.key}: ${fmtShortDate(sub.startDate)} → ${fmtShortDate(sub.endDate)} (${sub.score}/100 · ${sub.ratingLabel})`}
                    onClick={() => setSelectedPhaseKey(sub.key)}
                  >
                    <span className="bt-zoom-lord">{planet(sub.adLord)}</span>
                    <span className="bt-zoom-yrs mono">
                      {sub.startYear}–{String(sub.endYear).slice(2)}
                    </span>
                  </button>
                );
              })}

              {todayMarkerPct !== null && (
                <div
                  className="bt-today-pin"
                  style={{ left: `${todayMarkerPct.toFixed(2)}%` }}
                  aria-label={`Today marker: ${todayIso}`}
                >
                  <span className="bt-today-tag mono">TODAY</span>
                  <span className="bt-today-line" />
                </div>
              )}
            </div>

            <div className="bt-zoom-axis mono">
              <span>{fmtShortDate(currentMdSpectrum.startDate)}</span>
              <span>
                Now: <strong>{todayIso}</strong>
                {report.currentPhase ? ` (${dashaPair(report.currentPhase.mdLord, report.currentPhase.adLord)})` : ''}
              </span>
              <span>{fmtShortDate(currentMdSpectrum.endDate)}</span>
            </div>
          </div>
        </div>
      )}

      {/* Current Week 9-Planet × 7-Day Spectrum Matrix */}
      <div className="table-card bt-week-matrix-card">
        <div className="table-header-row">
          <div>
            <h3 className="section-title">Current Week Planet Spectrum (Benefic / Neutral / Malefic)</h3>
            <p className="section-subtitle">
              All 9 planets scored daily by Gochar (transit from Natal Moon), weekday &amp; Moon-star resonance, and active Dasha
            </p>
          </div>

          <div className="guru-nav-group no-print">
            <button
              type="button"
              className="secondary-btn nav-icon-btn"
              aria-label="Previous week"
              onClick={() => setWeekStart((w) => addDaysToDateStr(w, -7))}
            >
              <ChevronLeft size={15} />
            </button>
            <button
              type="button"
              className="secondary-btn"
              style={{ padding: '0.32rem 0.65rem', fontSize: '0.75rem' }}
              onClick={() => setWeekStart(getMondayOfDate(getTodayDateStr()))}
            >
              This Week
            </button>
            <button
              type="button"
              className="secondary-btn nav-icon-btn"
              aria-label="Next week"
              onClick={() => setWeekStart((w) => addDaysToDateStr(w, 7))}
            >
              <ChevronRight size={15} />
            </button>
          </div>
        </div>

        <div className="yantra-legend-strip" style={{ justifyContent: 'flex-start', marginBottom: '0.75rem' }}>
          <span className="yantra-leg-item"><i style={{ background: '#166534' }} /> Benefic (60+)</span>
          <span className="yantra-leg-item"><i style={{ background: '#a16207' }} /> Neutral (43–59)</span>
          <span className="yantra-leg-item"><i style={{ background: '#991b1b' }} /> Malefic (≤42)</span>
        </div>

        <div className="table-scroll">
          <table className="planet-table bt-matrix-table">
            <thead>
              <tr>
                <th>Planet</th>
                {weeklyMatrix.weekDays.map((d) => (
                  <th
                    key={d.dateStr}
                    className={`center-col${d.isToday ? ' bt-today-col' : ''}`}
                  >
                    <div>{d.weekdayShort}</div>
                    <div className="mono bt-th-date">{d.dayMonth}</div>
                  </th>
                ))}
                <th className="center-col">Week Avg</th>
              </tr>
            </thead>
            <tbody>
              {weeklyMatrix.rows.map((row) => (
                <tr key={row.planet} className="planet-row">
                  <td>
                    <div className="graha-cell">
                      <span className="graha-symbol" style={{ color: row.color }}>
                        {row.symbol}
                      </span>
                      <div>
                        <div className="graha-name">
                          {planet(row.planet)}{' '}
                          {row.dashaTag && (
                            <span className="pada-chip" title={`Active in running ${row.dashaTag}`}>
                              {row.dashaTag}
                            </span>
                          )}
                        </div>
                        <div className="graha-sanskrit">{planetSub(row.planet)}</div>
                      </div>
                    </div>
                  </td>
                  {row.cells.map((cell, cIdx) => {
                    const isTodayCol = weeklyMatrix.weekDays[cIdx].isToday;
                    return (
                      <td
                        key={`${row.planet}-${cell.dateStr}`}
                        className={`center-col${isTodayCol ? ' bt-today-col' : ''}`}
                      >
                        <div
                          className={`matrix-cell cell-${cell.polarity}`}
                          title={`${row.planet} on ${cell.dateStr}: ${cell.score}/100 (${cell.label})\n${cell.reason}`}
                        >
                          <span className="matrix-cell-label">{cell.label}</span>
                          <span className="matrix-cell-score mono">{cell.score}</span>
                        </div>
                      </td>
                    );
                  })}
                  <td className="center-col">
                    <span
                      className={`badge ${
                        row.overallPolarity === 'benefic'
                          ? 'badge-exalted'
                          : row.overallPolarity === 'malefic'
                          ? 'badge-debilitated'
                          : 'badge-own'
                      } mono`}
                    >
                      {row.avgScore}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Event-by-Event Validation Table */}
      <div className="table-card">
        <div className="table-header-row">
          <div>
            <h3 className="section-title">Milestone Backtest Validation</h3>
            <p className="section-subtitle">
              Compares each real-world outcome against the model&apos;s predicted MD–AD phase band
            </p>
          </div>
          <div className="legend-row">
            <span className="badge badge-exalted">Hit: {report.metrics.hits}</span>
            <span className="badge badge-own">Partial: {report.metrics.partials}</span>
            <span className="badge badge-debilitated">Miss: {report.metrics.misses}</span>
          </div>
        </div>

        {report.eventResults.length === 0 ? (
          <p className="muted-cell">
            No historical events logged yet for this chart. Use the form below to add dated milestones and calibrate predictions.
          </p>
        ) : (
          <div className="table-scroll">
            <table className="planet-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Milestone</th>
                  <th>Running Phase</th>
                  <th>Predicted</th>
                  <th>Actual</th>
                  <th>Verdict</th>
                  <th>Notes</th>
                  <th className="no-print" />
                </tr>
              </thead>
              <tbody>
                {report.eventResults.map((res) => (
                  <tr key={res.event.id} className="planet-row">
                    <td className="mono">{res.event.eventDate}</td>
                    <td>
                      <div className="graha-name">
                        {res.event.title}{' '}
                        {res.event.isCustom && <span className="pada-chip">Custom</span>}
                      </div>
                      <div className="graha-sanskrit">{res.event.category}</div>
                    </td>
                    <td className="mono">
                      {res.phase ? dashaPair(res.phase.mdLord, res.phase.adLord) : '—'}
                    </td>
                    <td>
                      <span className={ratingBadgeCls(res.predictedRating)}>
                        {res.predictedRating} ({res.predictedScore})
                      </span>
                    </td>
                    <td>
                      <span className={ratingBadgeCls(res.event.actualRating)}>
                        {res.event.actualRating}
                      </span>
                    </td>
                    <td>
                      <span className={verdictBadgeCls(res.verdict)}>
                        {res.verdict === 'hit' ? 'Hit' : res.verdict === 'partial' ? 'Close' : 'Miss'}
                      </span>
                    </td>
                    <td className="reason-cell">{res.note}</td>
                    <td className="no-print">
                      {res.event.isCustom && (
                        <button
                          type="button"
                          className="saved-item-del"
                          title="Delete custom event"
                          onClick={() => handleDeleteEvent(res.event.id)}
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Add Custom Training Event Form */}
        <form className="bt-add-event-form no-print" onSubmit={handleAddEvent}>
          <div className="dosha-clear-heading">
            <Plus size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
            Log New Milestone to Test / Calibrate {subjectInput.name || 'This Chart'}
          </div>
          <div className="bt-form-grid">
            <input
              type="date"
              className="input input-sm"
              value={evDate}
              onChange={(e) => setEvDate(e.target.value)}
              required
            />
            <input
              type="text"
              className="input input-sm"
              placeholder="Milestone title (e.g. Promotion, Business Launch)"
              value={evTitle}
              onChange={(e) => setEvTitle(e.target.value)}
              required
            />
            <select
              className="input input-sm"
              value={evCategory}
              onChange={(e) => setEvCategory(e.target.value as EventCategory)}
            >
              <option value="Career">Career</option>
              <option value="Finance">Finance</option>
              <option value="Recognition">Recognition</option>
              <option value="Setback">Setback</option>
              <option value="Health">Health</option>
            </select>
            <select
              className="input input-sm"
              value={evRating}
              onChange={(e) => setEvRating(e.target.value as PhaseRating)}
            >
              <option value="great">Actual: Great / Raj Yog</option>
              <option value="good">Actual: Good</option>
              <option value="mixed">Actual: Mixed</option>
              <option value="bad">Actual: Bad</option>
              <option value="worst">Actual: Worst / Crisis</option>
            </select>
            <button type="submit" className="secondary-btn">
              <Plus size={14} /> Add Event
            </button>
          </div>
        </form>

        <p className="dosha-disclaimer">
          This Backtest Lab evaluates a transparent classical Dasha scoring heuristic against
          user-logged milestones for empirical study. Hit rates vary across charts—treat astrology
          as exploratory cultural research, not predictive proof or financial advice.
        </p>
      </div>
    </div>
  );
}
