import { useState } from 'react';
import { CalendarClock } from 'lucide-react';
import { formatDashaDate } from '../astro/dasha';
import type { DashaYearBasis, VimshottariTimeline } from '../astro/dasha';
import { useDisplayLang } from '../context/DisplayLangContext';

interface VimshottariDashaCardProps {
  timeline: VimshottariTimeline;
  yearBasis: DashaYearBasis;
  onChangeYearBasis: (next: DashaYearBasis) => void;
}

export function VimshottariDashaCard({
  timeline,
  yearBasis,
  onChangeYearBasis,
}: VimshottariDashaCardProps) {
  const { planet, dashaPair } = useDisplayLang();
  const [selectedLord, setSelectedLord] = useState<string | null>(
    timeline.currentMahadasha?.lord ?? null
  );

  const activeMd =
    timeline.mahadashas.find((m) => m.lord === selectedLord) ??
    timeline.currentMahadasha ??
    timeline.mahadashas[0];

  return (
    <div className="table-card dasha-card">
      <div className="table-header-row">
        <div>
          <h3 className="section-title">Vimshottari Dasha Timeline</h3>
          <p className="section-subtitle">
            Birth Nakshatra: <strong>{timeline.birthNakshatraName}</strong> ({planet(timeline.birthNakshatraLord)}) · Balance at birth:{' '}
            <span className="mono">{timeline.balanceYearsAtBirth.toFixed(2)} yrs</span>
          </p>
        </div>

        <div className="segmented no-print" role="radiogroup" aria-label="Dasha year length">
          <button
            type="button"
            role="radio"
            aria-checked={yearBasis === 'gregorian'}
            className={`seg-btn${yearBasis === 'gregorian' ? ' is-active' : ''}`}
            onClick={() => onChangeYearBasis('gregorian')}
            title="365.2425 days/year (mean Gregorian solar year)"
          >
            365.2425d
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={yearBasis === 'julian'}
            className={`seg-btn${yearBasis === 'julian' ? ' is-active' : ''}`}
            onClick={() => onChangeYearBasis('julian')}
            title="365.25 days/year (Julian year)"
          >
            365.25d
          </button>
        </div>
      </div>

      {/* Currently Running Period Strip */}
      {timeline.currentMahadasha && (
        <div className="dasha-current-strip">
          <div className="dasha-current-head">
            <CalendarClock size={15} />
            <span>
              Running Period (as of <span className="mono">{formatDashaDate(timeline.asOfDate)}</span>)
            </span>
          </div>
          <div className="dasha-current-grid">
            <div className="dasha-period-box">
              <span className="stat-label">Mahadasha</span>
              <span className="dasha-period-val">{planet(timeline.currentMahadasha.lord)}</span>
              <span className="stat-detail mono">
                {formatDashaDate(timeline.currentMahadasha.startDate)} → {formatDashaDate(timeline.currentMahadasha.endDate)}
              </span>
            </div>
            {timeline.currentAntardasha && (
              <div className="dasha-period-box">
                <span className="stat-label">Antardasha (Bhukti)</span>
                <span className="dasha-period-val">
                  {dashaPair(timeline.currentMahadasha.lord, timeline.currentAntardasha.lord)}
                </span>
                <span className="stat-detail mono">
                  {formatDashaDate(timeline.currentAntardasha.startDate)} → {formatDashaDate(timeline.currentAntardasha.endDate)}
                </span>
              </div>
            )}
            {timeline.currentPratyantardasha && (
              <div className="dasha-period-box">
                <span className="stat-label">Pratyantardasha (PD)</span>
                <span className="dasha-period-val">
                  {planet(timeline.currentPratyantardasha.lord)}
                </span>
                <span className="stat-detail mono">
                  {formatDashaDate(timeline.currentPratyantardasha.startDate)} → {formatDashaDate(timeline.currentPratyantardasha.endDate)}
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Side-by-side Mahadasha + Antardasha tables */}
      <div className="dasha-tables-grid">
        <div>
          <div className="dosha-clear-heading">9 Mahadashas (click row for Antardashas)</div>
          <div className="table-scroll">
            <table className="planet-table">
              <thead>
                <tr>
                  <th>Lord</th>
                  <th>Start</th>
                  <th>End</th>
                  <th className="num-col">Yrs</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {timeline.mahadashas.map((md) => {
                  const isSelected = activeMd?.lord === md.lord;
                  return (
                    <tr
                      key={md.lord}
                      className={`planet-row clickable-row${isSelected ? ' is-highlighted' : ''}`}
                      onClick={() => setSelectedLord(md.lord)}
                    >
                      <td><strong>{planet(md.lord)}</strong></td>
                      <td className="mono">{formatDashaDate(md.startDate)}</td>
                      <td className="mono">{formatDashaDate(md.endDate)}</td>
                      <td className="num-col mono">{md.durationYears.toFixed(1)}</td>
                      <td>
                        <span
                          className={`badge ${
                            md.status === 'current'
                              ? 'badge-own'
                              : md.status === 'completed'
                              ? 'badge-clear'
                              : 'badge-exalted'
                          }`}
                        >
                          {md.status === 'current'
                            ? 'Current'
                            : md.status === 'completed'
                            ? 'Done'
                            : 'Future'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div>
          <div className="dosha-clear-heading">
            Antardashas inside {activeMd ? planet(activeMd.lord) : ''} Mahadasha
          </div>
          <div className="table-scroll">
            <table className="planet-table">
              <thead>
                <tr>
                  <th>Bhukti</th>
                  <th>Start</th>
                  <th>End</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {activeMd?.antardashas.map((ad) => (
                  <tr
                    key={`${activeMd.lord}-${ad.lord}`}
                    className={`planet-row${ad.isCurrent ? ' is-highlighted' : ''}`}
                  >
                    <td>
                      <strong>
                        {dashaPair(activeMd.lord, ad.lord)}
                      </strong>
                    </td>
                    <td className="mono">{formatDashaDate(ad.startDate)}</td>
                    <td className="mono">{formatDashaDate(ad.endDate)}</td>
                    <td>
                      <span
                        className={`badge ${
                          ad.status === 'current'
                            ? 'badge-own'
                            : ad.status === 'completed'
                            ? 'badge-clear'
                            : 'badge-exalted'
                        }`}
                      >
                        {ad.status === 'current'
                          ? 'Current'
                          : ad.status === 'completed'
                          ? 'Done'
                          : 'Future'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Current Pratyantardasha compact row */}
      {timeline.currentPratyantardashas.length > 0 && (
        <div className="dasha-pd-section">
          <div className="dosha-clear-heading">
            Pratyantardashas inside current {timeline.currentMahadasha && timeline.currentAntardasha ? dashaPair(timeline.currentMahadasha.lord, timeline.currentAntardasha.lord) : ''}
          </div>
          <div className="dasha-pd-chips">
            {timeline.currentPratyantardashas.map((pd) => (
              <div
                key={`pd-${pd.lord}`}
                className={`dasha-pd-chip${pd.isCurrent ? ' is-current' : ''}`}
              >
                <span className="dasha-pd-lord">{planet(pd.lord)}</span>
                <span className="mono dasha-pd-dates">
                  {formatDashaDate(pd.startDate)} – {formatDashaDate(pd.endDate)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
