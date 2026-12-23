import { DOMAIN_META, FOCUS_DOMAIN_ORDER, scoreToZone } from '../astro/nakshatraTiming';
import type { ActionZone, DailyTimingReport, FocusDomain } from '../astro/nakshatraTiming';
import type { MonthSummary } from '../astro/yearAnalysis';

interface YearHeatMapProps {
  year: number;
  days: DailyTimingReport[];
  months: MonthSummary[];
  focus: FocusDomain;
  selectedDateStr: string;
  onSelectDay: (dateStr: string) => void;
  onSelectMonth: (month: number) => void;
}

function zoneColor(zone: ActionZone): string {
  switch (zone) {
    case 'peak':
      return '#166534';
    case 'supportive':
      return '#4d7c4f';
    case 'neutral':
      return '#ca9a2e';
    case 'hibernation':
      return '#b03224';
  }
}

function zoneCellClass(score: number): string {
  const { zone } = scoreToZone(score);
  if (zone === 'peak') return 'ym-cell ym-peak';
  if (zone === 'supportive') return 'ym-cell ym-supportive';
  if (zone === 'neutral') return 'ym-cell ym-neutral';
  return 'ym-cell ym-hibernation';
}

const WEEKDAY_LABELS = [
  { row: 0, text: 'Mon' },
  { row: 2, text: 'Wed' },
  { row: 4, text: 'Fri' },
  { row: 6, text: 'Sun' },
];

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function YearHeatMap({
  year,
  days,
  months,
  focus,
  selectedDateStr,
  onSelectDay,
  onSelectMonth,
}: YearHeatMapProps) {
  if (days.length === 0) return null;

  // Map Jan 1 weekday to Monday=0 .. Sunday=6
  const jan1DowUtc = new Date(Date.UTC(year, 0, 1)).getUTCDay();
  const jan1Row = jan1DowUtc === 0 ? 6 : jan1DowUtc - 1;

  const cellSize = 13;
  const gap = 3;
  const step = cellSize + gap;
  const padL = 32;
  const padT = 22;
  const padR = 10;
  const padB = 10;

  const cells = days.map((day, i) => {
    const absIdx = jan1Row + i;
    const col = Math.floor(absIdx / 7);
    const row = absIdx % 7;
    const score = day.scores[focus];
    const conf = day.confidence[focus].score;
    const { zone, label: zLabel } = scoreToZone(score);
    return { day, col, row, score, conf, zone, zLabel };
  });

  const numCols = Math.max(...cells.map((c) => c.col)) + 1;
  const svgW = padL + numCols * step + padR;
  const svgH = padT + 7 * step + padB;

  // First column where each month begins
  const monthLabels: { month: number; text: string; x: number }[] = [];
  for (let m = 1; m <= 12; m++) {
    const prefix = `${year}-${String(m).padStart(2, '0')}-01`;
    const first = cells.find((c) => c.day.dateStr === prefix);
    if (first) {
      monthLabels.push({
        month: m,
        text: MONTH_SHORT[m - 1],
        x: padL + first.col * step,
      });
    }
  }

  return (
    <div className="year-heatmap-stack">
      {/* 365/366-Day Calendar Heat Map */}
      <div className="table-card year-cal-card">
        <div className="table-header-row">
          <div>
            <h3 className="section-title">
              {year} Daily Energy Heat Map — {DOMAIN_META[focus].label}
            </h3>
            <p className="section-subtitle">
              All {days.length} days ({DOMAIN_META[focus].sanskritTerm}) · Click any cell to inspect its full Daily Time Analysis &amp; Hora pulse
            </p>
          </div>
          <div className="yantra-legend-strip">
            <span className="yantra-leg-item"><i style={{ background: '#166534' }} /> Peak (78+)</span>
            <span className="yantra-leg-item"><i style={{ background: '#4d7c4f' }} /> Supportive (60–77)</span>
            <span className="yantra-leg-item"><i style={{ background: '#ca9a2e' }} /> Steady (42–59)</span>
            <span className="yantra-leg-item"><i style={{ background: '#b03224' }} /> Caution (&lt;42)</span>
          </div>
        </div>

        <div className="year-svg-scroll">
          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="year-cal-svg"
            role="img"
            aria-label={`${year} daily calendar heat map for ${DOMAIN_META[focus].label}`}
          >
            {monthLabels.map((ml) => (
              <text
                key={ml.month}
                x={ml.x}
                y={13}
                className="year-month-label"
              >
                {ml.text}
              </text>
            ))}

            {WEEKDAY_LABELS.map((wl) => (
              <text
                key={wl.row}
                x={padL - 6}
                y={padT + wl.row * step + cellSize * 0.72}
                textAnchor="end"
                className="year-weekday-label"
              >
                {wl.text}
              </text>
            ))}

            {cells.map(({ day, col, row, score, conf, zone, zLabel }) => {
              const x = padL + col * step;
              const y = padT + row * step;
              const isSelected = day.dateStr === selectedDateStr;
              return (
                <rect
                  key={day.dateStr}
                  x={x}
                  y={y}
                  width={cellSize}
                  height={cellSize}
                  rx="2.5"
                  fill={zoneColor(zone)}
                  fillOpacity={isSelected ? 1 : 0.86}
                  stroke={isSelected ? '#1e1b33' : '#fffdf8'}
                  strokeWidth={isSelected ? 2 : 0.6}
                  className="year-cal-cell"
                  onClick={() => onSelectDay(day.dateStr)}
                >
                  <title>
                    {`${day.dateStr} (${day.weekdayName.slice(0, 3)}) · ${day.paksha} ${day.tithiName} · ${day.tara.name} Tara\n${DOMAIN_META[focus].label}: ${score}/100 (${zLabel}) · Conf. ${conf}%\nFin ${day.scores.financial} · Car ${day.scores.professional} · Hlt ${day.scores.health} · Luck ${day.scores.luck} · Rom ${day.scores.romance} · Spi ${day.scores.spirituality}`}
                  </title>
                </rect>
              );
            })}
          </svg>
        </div>
      </div>

      {/* 12-Month × 7-Domain Comparison Matrix */}
      <div className="table-card">
        <div className="table-header-row">
          <div>
            <h3 className="section-title">
              {year} Monthly Domain Matrix (All 6 Parameters)
            </h3>
            <p className="section-subtitle">
              Monthly averages across Financial, Career, Health, Luck, Romance &amp; Spirituality · Click any month to open its Yantra Wheel
            </p>
          </div>
        </div>

        <div className="table-scroll">
          <table className="planet-table year-matrix-table">
            <thead>
              <tr>
                <th>Month</th>
                <th>Dasha</th>
                {FOCUS_DOMAIN_ORDER.map((dom) => (
                  <th key={dom} className={dom === focus ? 'ym-col-active' : undefined}>
                    {DOMAIN_META[dom].shortLabel}
                  </th>
                ))}
                <th>Peak / Caution</th>
              </tr>
            </thead>
            <tbody>
              {months.map((m) => (
                <tr
                  key={m.month}
                  className="planet-row year-matrix-row"
                  onClick={() => onSelectMonth(m.month)}
                  title={`Open ${m.name} ${year} Month Heat Map`}
                >
                  <td>
                    <button
                      type="button"
                      className="link-button year-month-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectMonth(m.month);
                      }}
                    >
                      {m.name}
                    </button>
                  </td>
                  <td>
                    <span className="pada-chip mono">{m.dominantDasha}</span>
                  </td>
                  {FOCUS_DOMAIN_ORDER.map((dom) => {
                    const score = m.avgScores[dom];
                    const conf = m.avgConfidence[dom];
                    return (
                      <td key={dom}>
                        <span
                          className={`${zoneCellClass(score)} mono${dom === focus ? ' is-focus' : ''}`}
                          title={`${m.name} ${DOMAIN_META[dom].label}: ${score}/100 avg · Confidence ${conf}%`}
                        >
                          {score}
                        </span>
                      </td>
                    );
                  })}
                  <td className="mono year-pc-cell">
                    <span className="year-pc-good">{m.peakDays}</span>
                    <span className="muted-cell"> / </span>
                    <span className="year-pc-bad">{m.cautionDays}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
