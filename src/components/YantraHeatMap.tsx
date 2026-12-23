import type {
  ActionZone,
  CalendarMode,
  DailyTimingReport,
  FocusDomain,
} from '../astro/nakshatraTiming';
import { scoreToZone } from '../astro/nakshatraTiming';

interface YantraHeatMapProps {
  days: DailyTimingReport[];
  calendarMode: CalendarMode;
  focus: FocusDomain;
  selectedDateStr: string;
  onSelectDay: (dateStr: string) => void;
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

function annularWedgePath(
  cx: number,
  cy: number,
  rInner: number,
  rOuter: number,
  startAngleRad: number,
  endAngleRad: number
): string {
  const x1 = cx + rOuter * Math.cos(startAngleRad);
  const y1 = cy + rOuter * Math.sin(startAngleRad);
  const x2 = cx + rOuter * Math.cos(endAngleRad);
  const y2 = cy + rOuter * Math.sin(endAngleRad);
  const x3 = cx + rInner * Math.cos(endAngleRad);
  const y3 = cy + rInner * Math.sin(endAngleRad);
  const x4 = cx + rInner * Math.cos(startAngleRad);
  const y4 = cy + rInner * Math.sin(startAngleRad);
  const largeArc = endAngleRad - startAngleRad > Math.PI ? 1 : 0;

  return [
    `M ${x1.toFixed(2)} ${y1.toFixed(2)}`,
    `A ${rOuter} ${rOuter} 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`,
    `L ${x3.toFixed(2)} ${y3.toFixed(2)}`,
    `A ${rInner} ${rInner} 0 ${largeArc} 0 ${x4.toFixed(2)} ${y4.toFixed(2)}`,
    'Z',
  ].join(' ');
}

export function YantraHeatMap({
  days,
  calendarMode,
  focus,
  selectedDateStr,
  onSelectDay,
}: YantraHeatMapProps) {
  const cx = 210;
  const cy = 210;
  const count = days.length || 1;
  const step = (2 * Math.PI) / count;
  const gap = 0.012;

  const selectedDay = days.find((d) => d.dateStr === selectedDateStr) ?? days[0];
  const avgFocus =
    days.length > 0
      ? Math.round(days.reduce((sum, d) => sum + d.scores[focus], 0) / days.length)
      : 0;

  // Ring radii (outer -> inner): Selected Focus + all 6 life domains
  const rings: { domain: FocusDomain; label: string; rIn: number; rOut: number }[] = [
    { domain: focus, label: 'Selected Focus', rIn: 155, rOut: 175 },
    { domain: 'financial', label: 'Financial', rIn: 140, rOut: 152 },
    { domain: 'professional', label: 'Career', rIn: 126, rOut: 138 },
    { domain: 'health', label: 'Health', rIn: 112, rOut: 124 },
    { domain: 'luck', label: 'Luck', rIn: 98, rOut: 110 },
    { domain: 'romance', label: 'Romance & Marriage', rIn: 84, rOut: 96 },
    { domain: 'spirituality', label: 'Spirituality', rIn: 70, rOut: 82 },
  ];

  const firstShuklaIdx =
    calendarMode === 'hindu' ? days.findIndex((d) => d.paksha === 'Shukla') : -1;

  return (
    <div className="yantra-wrap">
      <svg
        viewBox="0 0 420 420"
        className="yantra-svg"
        role="img"
        aria-label={`Circular Yantra ${calendarMode === 'hindu' ? 'Hindu Paksha' : 'monthly'} energy heat map`}
      >
        <defs>
          <radialGradient id="yantraCore" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#fffdf8" />
            <stop offset="75%" stopColor="#f8eedc" />
            <stop offset="100%" stopColor="#eddcc0" />
          </radialGradient>
        </defs>

        {/* Sacred outer framing rings */}
        <circle cx={cx} cy={cy} r="203" fill="none" stroke="#d5be96" strokeWidth="1" />
        <circle cx={cx} cy={cy} r="198" fill="#fbf5e9" stroke="#b5925d" strokeWidth="1.2" />

        {/* Subtle geometric Yantra lotus octagon inside core */}
        <circle cx={cx} cy={cy} r="66" fill="url(#yantraCore)" stroke="#9c7344" strokeWidth="1.2" />
        <polygon
          points={Array.from({ length: 8 }, (_, i) => {
            const a = (i * Math.PI) / 4 - Math.PI / 2;
            return `${(cx + 59 * Math.cos(a)).toFixed(1)},${(cy + 59 * Math.sin(a)).toFixed(1)}`;
          }).join(' ')}
          fill="none"
          stroke="#d5be96"
          strokeWidth="0.9"
        />

        {/* Paksha divider line when in Hindu Lunar Mode */}
        {calendarMode === 'hindu' && firstShuklaIdx > 0 && (
          <>
            <line
              x1={cx}
              y1="18"
              x2={cx}
              y2="402"
              stroke="#7c5630"
              strokeWidth="1.2"
              strokeDasharray="4 3"
              opacity="0.65"
            />
            <text x="58" y="24" textAnchor="middle" className="yantra-paksha-tag">
              Shukla / Waxing
            </text>
            <text x="362" y="24" textAnchor="middle" className="yantra-paksha-tag">
              Krishna / Waning
            </text>
          </>
        )}

        {/* Concentric energy heat-map wedges */}
        {days.map((day, idx) => {
          const aStart = -Math.PI / 2 + idx * step + gap;
          const aEnd = -Math.PI / 2 + (idx + 1) * step - gap;
          const aMid = (aStart + aEnd) / 2;
          const isSelected = day.dateStr === selectedDateStr;
          const labelR = 186;
          const lx = cx + labelR * Math.cos(aMid);
          const ly = cy + labelR * Math.sin(aMid);
          const labelText =
            calendarMode === 'hindu'
              ? `${day.paksha === 'Krishna' ? 'K' : 'S'}${day.tithiInPaksha}`
              : String(Number(day.dateStr.slice(8)));

          return (
            <g
              key={day.dateStr}
              className="yantra-wedge-group"
              onClick={() => onSelectDay(day.dateStr)}
            >
              {rings.map((ring, rIdx) => {
                const score = day.scores[ring.domain];
                const { zone } = scoreToZone(score);
                const opacity = rIdx === 0 ? 0.96 : 0.78 - rIdx * 0.06;
                return (
                  <path
                    key={`${day.dateStr}-${ring.label}`}
                    d={annularWedgePath(cx, cy, ring.rIn, ring.rOut, aStart, aEnd)}
                    fill={zoneColor(zone)}
                    fillOpacity={isSelected ? 1 : opacity}
                    stroke={isSelected ? '#1e1b33' : '#fffdf8'}
                    strokeWidth={isSelected ? 1.5 : 0.55}
                  >
                    <title>
                      {`${day.dateStr} (${day.weekdayName.slice(0, 3)}) · ${day.paksha} ${day.tithiName} · ${day.tara.name} Tara\n${ring.label}: ${score}/100 (Conf. ${day.confidence[ring.domain].score}%)\nFin ${day.scores.financial} · Car ${day.scores.professional} · Hlt ${day.scores.health} · Luck ${day.scores.luck} · Rom ${day.scores.romance} · Spi ${day.scores.spirituality}`}
                    </title>
                  </path>
                );
              })}

              {/* Radial tick label */}
              <text
                x={lx}
                y={ly}
                textAnchor="middle"
                dominantBaseline="central"
                className={`yantra-day-label${isSelected ? ' is-selected' : ''}`}
              >
                {labelText}
              </text>
            </g>
          );
        })}

        {/* Central Yantra summary readout */}
        <text x={cx} y={cy - 20} textAnchor="middle" className="yantra-core-eyebrow">
          {focus.toUpperCase()}
        </text>
        <text x={cx} y={cy + 6} textAnchor="middle" className="yantra-core-score">
          {avgFocus}
        </text>
        <text x={cx} y={cy + 23} textAnchor="middle" className="yantra-core-sub">
          avg / 100
        </text>
        {selectedDay && (
          <text x={cx} y={cy + 39} textAnchor="middle" className="yantra-core-date">
            {selectedDay.dateStr.slice(5)} · {selectedDay.tara.name}
          </text>
        )}
      </svg>

      <div className="yantra-legend-strip">
        <span className="yantra-leg-item"><i style={{ background: '#166534' }} /> Peak Active (78+)</span>
        <span className="yantra-leg-item"><i style={{ background: '#4d7c4f' }} /> Supportive (60–77)</span>
        <span className="yantra-leg-item"><i style={{ background: '#ca9a2e' }} /> Steady / Pause (42–59)</span>
        <span className="yantra-leg-item"><i style={{ background: '#b03224' }} /> Hibernation (&lt;42)</span>
      </div>
      <div className="yantra-ring-key">
        Rings (outer → inner): <strong>Selected Focus</strong> · Finance · Career · Health · Luck · Romance · Spirituality · Click any wedge to inspect.
      </div>
    </div>
  );
}
