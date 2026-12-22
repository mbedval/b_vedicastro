import type { GrahaId, GrahaPosition, KundaliChart } from '../astro/types';
import { RASHIS } from '../astro/constants';
import { useDisplayLang } from '../context/DisplayLangContext';

interface SouthIndianChartProps {
  chart: KundaliChart;
  highlightedGraha: GrahaId | null;
  onHighlightGraha: (id: GrahaId | null) => void;
}

/**
 * Fixed 4×4 South Indian Rashi grid coordinates (col, row from 0..3).
 * Sign index 0 (Aries) sits at row 0, col 1; signs proceed clockwise around the perimeter.
 */
const RASHI_CELL_COORDS: Record<number, { col: number; row: number }> = {
  11: { col: 0, row: 0 }, // Pisces
  0: { col: 1, row: 0 },  // Aries
  1: { col: 2, row: 0 },  // Taurus
  2: { col: 3, row: 0 },  // Gemini
  3: { col: 3, row: 1 },  // Cancer
  4: { col: 3, row: 2 },  // Leo
  5: { col: 3, row: 3 },  // Virgo
  6: { col: 2, row: 3 },  // Libra
  7: { col: 1, row: 3 },  // Scorpio
  8: { col: 0, row: 3 },  // Sagittarius
  9: { col: 0, row: 2 },  // Capricorn
  10: { col: 0, row: 1 }, // Aquarius
};

function formatChartMarkers(p: GrahaPosition): string {
  const markers: string[] = [];
  if (p.isRetrograde && p.id !== 'Rahu' && p.id !== 'Ketu') markers.push('R');
  if (p.isCombust) markers.push('*');
  return markers.length ? `(${markers.join('')})` : '';
}

export function SouthIndianChart({
  chart,
  highlightedGraha,
  onHighlightGraha,
}: SouthIndianChartProps) {
  const { planet: planetLabel, planetAbbr, sign, signAbbr } = useDisplayLang();
  const pad = 16;
  const cell = 92; // 4 × 92 = 368

  return (
    <div className="chart-svg-wrap" role="img" aria-label={`South Indian Lagna Kundali with ${chart.lagna.signName} Ascendant`}>
      <svg viewBox="0 0 400 400" className="kundali-svg">
        <defs>
          <linearGradient id="siBg" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fffdf7" />
            <stop offset="100%" stopColor="#f7efe0" />
          </linearGradient>
        </defs>

        {/* Outer decorative border */}
        <rect x="10" y="10" width="380" height="380" rx="4" fill="none" stroke="#c8ab77" strokeWidth="1" />
        <rect x={pad} y={pad} width={cell * 4} height={cell * 4} fill="url(#siBg)" stroke="#7c5630" strokeWidth="2" />

        {/* Center 2×2 info block */}
        <rect
          x={pad + cell}
          y={pad + cell}
          width={cell * 2}
          height={cell * 2}
          fill="#fbf5e9"
          stroke="#7c5630"
          strokeWidth="1.5"
        />
        <text x="200" y="176" textAnchor="middle" className="si-center-title">
          Rashi (D1)
        </text>
        <text x="200" y="198" textAnchor="middle" className="si-center-lagna">
          Lagna: {sign(chart.lagna.signIndex)}
        </text>
        <text x="200" y="216" textAnchor="middle" className="si-center-meta">
          {chart.lagna.dmsInSign.formatted}
        </text>
        <text x="200" y="236" textAnchor="middle" className="si-center-sub">
          {chart.ayanamshaLabel.split(' ')[0]} · {chart.ayanamshaDms.short}
        </text>

        {/* 12 Perimeter Rashi boxes */}
        {chart.rashis.map((bucket) => {
          const { col, row } = RASHI_CELL_COORDS[bucket.signIndex];
          const x = pad + col * cell;
          const y = pad + row * cell;
          const meta = RASHIS[bucket.signIndex];
          const count = bucket.planets.length;
          const compact = count >= 4;
          const cols = count <= 1 ? 1 : 2;
          const rows = Math.ceil(count / cols);
          const colSpacing = 38;
          const rowSpacing = compact ? 15 : 18;
          const centerY = bucket.isLagna ? y + 54 : y + 48;

          return (
            <g key={bucket.signIndex}>
              <rect
                x={x}
                y={y}
                width={cell}
                height={cell}
                fill={bucket.isLagna ? '#f5e6cb' : 'transparent'}
                fillOpacity={bucket.isLagna ? 0.65 : 1}
                stroke="#9c7344"
                strokeWidth="1.25"
              />

              {/* Traditional South Indian Lagna corner diagonal lines */}
              {bucket.isLagna && (
                <>
                  <line x1={x} y1={y + 16} x2={x + 16} y2={y} stroke="#9a3412" strokeWidth="1.75" />
                  <line x1={x} y1={y + 23} x2={x + 23} y2={y} stroke="#9a3412" strokeWidth="1.2" />
                </>
              )}

              {/* Sign abbreviation top-right */}
              <text
                x={x + cell - 6}
                y={y + 12}
                textAnchor="end"
                dominantBaseline="central"
                className="si-sign-label"
              >
                {signAbbr(bucket.signIndex)}
                <title>
                  {sign(bucket.signIndex)} — Lord: {planetLabel(meta.lord)}
                </title>
              </text>

              {/* ASC badge if Lagna */}
              {bucket.isLagna && (
                <text
                  x={x + 8}
                  y={y + 24}
                  textAnchor="start"
                  dominantBaseline="central"
                  className="chart-asc-badge"
                >
                  ASC
                </text>
              )}

              {/* Planets inside this Rashi cell */}
              {bucket.planets.map((planet, idx) => {
                const r = Math.floor(idx / cols);
                const c = idx % cols;
                const rowCount = r === rows - 1 ? count - r * cols : cols;
                const px = x + cell / 2 + (c - (rowCount - 1) / 2) * colSpacing;
                const py = centerY + (r - (rows - 1) / 2) * rowSpacing;
                const isActive = highlightedGraha === planet.id;
                const isDimmed = highlightedGraha !== null && !isActive;

                return (
                  <g
                    key={planet.id}
                    className="chart-planet-group"
                    opacity={isDimmed ? 0.35 : 1}
                    onMouseEnter={() => onHighlightGraha(planet.id)}
                    onMouseLeave={() => onHighlightGraha(null)}
                  >
                    {isActive && (
                      <rect
                        x={px - 19}
                        y={py - 9}
                        width={38}
                        height={18}
                        rx="9"
                        fill={planet.color}
                        fillOpacity="0.14"
                        stroke={planet.color}
                        strokeWidth="1"
                      />
                    )}
                    <text
                      x={px}
                      y={py}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill={planet.color}
                      fontSize={compact ? 11.5 : 13}
                      fontWeight={isActive ? 700 : 600}
                      className="chart-planet-text"
                    >
                      {`${planetAbbr(planet.id)}${formatChartMarkers(planet)}`}
                      <title>
                        {`${planetLabel(planet.id)} · ${sign(planet.signIndex)} ${planet.dmsInSign.formatted} · ${planet.nakshatraName} Pada ${planet.pada}${planet.isRetrograde ? ' · Retrograde' : ''}${planet.isCombust ? ' · Combust' : ''}`}
                      </title>
                    </text>
                  </g>
                );
              })}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
