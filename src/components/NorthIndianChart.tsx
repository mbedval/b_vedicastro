import type { GrahaId, GrahaPosition, KundaliChart } from '../astro/types';
import { useDisplayLang } from '../context/DisplayLangContext';

interface NorthIndianChartProps {
  chart: KundaliChart;
  highlightedGraha: GrahaId | null;
  onHighlightGraha: (id: GrahaId | null) => void;
}

interface HouseGeometry {
  house: number;
  /** Position of the zodiac sign number (1..12) */
  signX: number;
  signY: number;
  /** Center position of planet list inside the house */
  cx: number;
  cy: number;
  /** Approximate horizontal wrap width for planet chips */
  maxCols: number;
}

/**
 * Exact geometric centers for all 12 houses in a 400×400 North Indian diamond Kundali.
 * Counter-clockwise starting from House 1 (top center diamond).
 * Outer square: (16,16) to (384,384) -> size 368, center (200,200).
 */
const HOUSE_GEOMETRY: readonly HouseGeometry[] = [
  { house: 1, signX: 200, signY: 174, cx: 200, cy: 106, maxCols: 2 },
  { house: 2, signX: 108, signY: 89, cx: 108, cy: 44, maxCols: 3 },
  { house: 3, signX: 90, signY: 108, cx: 44, cy: 108, maxCols: 1 },
  { house: 4, signX: 174, signY: 200, cx: 106, cy: 200, maxCols: 2 },
  { house: 5, signX: 90, signY: 292, cx: 44, cy: 292, maxCols: 1 },
  { house: 6, signX: 108, signY: 311, cx: 108, cy: 356, maxCols: 3 },
  { house: 7, signX: 200, signY: 226, cx: 200, cy: 294, maxCols: 2 },
  { house: 8, signX: 292, signY: 311, cx: 292, cy: 356, maxCols: 3 },
  { house: 9, signX: 310, signY: 292, cx: 356, cy: 292, maxCols: 1 },
  { house: 10, signX: 226, signY: 200, cx: 294, cy: 200, maxCols: 2 },
  { house: 11, signX: 310, signY: 108, cx: 356, cy: 108, maxCols: 1 },
  { house: 12, signX: 292, signY: 89, cx: 292, cy: 44, maxCols: 3 },
];

function formatChartMarkers(p: GrahaPosition): string {
  const markers: string[] = [];
  if (p.isRetrograde && p.id !== 'Rahu' && p.id !== 'Ketu') markers.push('R');
  if (p.isCombust) markers.push('*');
  return markers.length ? `(${markers.join('')})` : '';
}

function layoutPlanets(
  planets: GrahaPosition[],
  cx: number,
  cy: number,
  maxCols: number
): Array<{ planet: GrahaPosition; x: number; y: number; compact: boolean }> {
  const count = planets.length;
  if (count === 0) return [];
  const compact = count >= 4;
  // For side triangles (maxCols === 1), use a single crisp vertical column up to 6 planets
  // so labels never collide with the sign number near the apex; switch to 2 tight columns only for 7+.
  const cols =
    maxCols === 1
      ? count >= 7
        ? 2
        : 1
      : Math.min(maxCols, count === 1 ? 1 : count <= 4 ? 2 : maxCols);
  const rows = Math.ceil(count / cols);
  const colSpacing = maxCols === 1 ? 30 : compact ? 34 : 40;
  const rowSpacing = compact ? (count >= 6 ? 14.5 : 16.5) : 19;

  return planets.map((planet, idx) => {
    const r = Math.floor(idx / cols);
    const c = idx % cols;
    const rowCount = r === rows - 1 ? count - r * cols : cols;
    const x = cx + (c - (rowCount - 1) / 2) * colSpacing;
    const y = cy + (r - (rows - 1) / 2) * rowSpacing;
    return { planet, x, y, compact };
  });
}

export function NorthIndianChart({
  chart,
  highlightedGraha,
  onHighlightGraha,
}: NorthIndianChartProps) {
  const { planet: planetLabel, planetAbbr, sign } = useDisplayLang();
  const pad = 16;
  const size = 368;
  const end = pad + size;
  const mid = pad + size / 2;

  return (
    <div className="chart-svg-wrap" role="img" aria-label={`North Indian Lagna Kundali with ${chart.lagna.signName} Ascendant`}>
      <svg viewBox="0 0 400 400" className="kundali-svg">
        <defs>
          <linearGradient id="niBg" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fffdf7" />
            <stop offset="100%" stopColor="#f7efe0" />
          </linearGradient>
        </defs>

        {/* Outer decorative double border */}
        <rect x="10" y="10" width="380" height="380" rx="4" fill="none" stroke="#c8ab77" strokeWidth="1" />
        <rect x={pad} y={pad} width={size} height={size} fill="url(#niBg)" stroke="#7c5630" strokeWidth="2" />

        {/* Subtle tint for Lagna (House 1) top diamond */}
        <polygon
          points={`${mid},${pad} ${pad + size / 4},${pad + size / 4} ${mid},${mid} ${end - size / 4},${pad + size / 4}`}
          fill="#f5e6cb"
          fillOpacity="0.55"
        />

        {/* Diagonal corner-to-corner lines */}
        <line x1={pad} y1={pad} x2={end} y2={end} stroke="#9c7344" strokeWidth="1.25" />
        <line x1={end} y1={pad} x2={pad} y2={end} stroke="#9c7344" strokeWidth="1.25" />

        {/* Inner diamond connecting midpoints of outer square */}
        <polygon
          points={`${mid},${pad} ${end},${mid} ${mid},${end} ${pad},${mid}`}
          fill="none"
          stroke="#7c5630"
          strokeWidth="1.5"
        />

        {/* House contents: Rashi numbers + Planets */}
        {HOUSE_GEOMETRY.map((geom) => {
          const houseData = chart.houses[geom.house - 1];
          const placed = layoutPlanets(houseData.planets, geom.cx, geom.cy, geom.maxCols);

          return (
            <g key={geom.house}>
              {/* Rashi (Sign) number */}
              <text
                x={geom.signX}
                y={geom.signY}
                textAnchor="middle"
                dominantBaseline="central"
                className="chart-sign-num"
              >
                {houseData.signNumber}
                <title>
                  House {houseData.house}: {sign(houseData.signIndex)} — Lord: {planetLabel(houseData.signLord)}
                </title>
              </text>

              {/* Ascendant marker in House 1 */}
              {geom.house === 1 && (
                <text
                  x={200}
                  y={52}
                  textAnchor="middle"
                  dominantBaseline="central"
                  className="chart-asc-badge"
                >
                  ASC {chart.lagna.dmsInSign.short}
                </text>
              )}

              {/* Placed planets */}
              {placed.map(({ planet, x, y, compact }) => {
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
                        x={x - (compact ? 18 : 21)}
                        y={y - 9}
                        width={compact ? 36 : 42}
                        height={18}
                        rx="9"
                        fill={planet.color}
                        fillOpacity="0.14"
                        stroke={planet.color}
                        strokeWidth="1"
                      />
                    )}
                    <text
                      x={x}
                      y={y}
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

        {/* Subtle center emblem label */}
        <circle cx="200" cy="200" r="2.2" fill="#7c5630" />
      </svg>
    </div>
  );
}
