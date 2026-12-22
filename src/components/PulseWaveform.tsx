import type { ActionZone } from '../astro/nakshatraTiming';

export interface PulsePoint {
  key: string;
  label: string;
  score: number;
  zone: ActionZone;
  tooltip: string;
  tag?: 'rahu' | 'abhijit' | 'yamaganda';
  isSelected?: boolean;
}

interface PulseWaveformProps {
  points: PulsePoint[];
  title: string;
  subtitle?: string;
  onSelectKey?: (key: string) => void;
  height?: number;
}

function zoneHex(zone: ActionZone): string {
  switch (zone) {
    case 'peak':
      return '#166534';
    case 'supportive':
      return '#4d7c4f';
    case 'neutral':
      return '#b47d15';
    case 'hibernation':
      return '#b03224';
  }
}

export function PulseWaveform({
  points,
  title,
  subtitle,
  onSelectKey,
  height = 230,
}: PulseWaveformProps) {
  if (points.length === 0) return null;

  const w = 780;
  const h = height;
  const padL = 40;
  const padR = 16;
  const padT = 22;
  const padB = 34;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;
  const slotW = innerW / points.length;

  const yForScore = (s: number) => padT + innerH * (1 - Math.max(0, Math.min(100, s)) / 100);

  const coords = points.map((pt, i) => ({
    x: padL + i * slotW + slotW / 2,
    y: yForScore(pt.score),
    pt,
  }));

  const linePath = coords
    .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padT + innerH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padT + innerH).toFixed(1)} Z`;

  const y78 = yForScore(78);
  const y60 = yForScore(60);
  const y42 = yForScore(42);
  const showEvery = points.length > 20 ? 2 : 1;

  return (
    <div className="pulse-card">
      <div className="pulse-head">
        <div>
          <h4 className="pulse-title">{title}</h4>
          {subtitle && <p className="pulse-subtitle">{subtitle}</p>}
        </div>
        <div className="pulse-mini-legend">
          <span><i style={{ background: '#166534' }} /> Active</span>
          <span><i style={{ background: '#b47d15' }} /> Pause</span>
          <span><i style={{ background: '#b03224' }} /> Hibernation</span>
        </div>
      </div>

      <div className="pulse-svg-scroll">
        <svg
          viewBox={`0 0 ${w} ${h}`}
          className="pulse-svg"
          role="img"
          aria-label={`${title} signal waveform and histogram`}
        >
          <defs>
            <linearGradient id="pulseFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#166534" stopOpacity="0.22" />
              <stop offset="55%" stopColor="#ca9a2e" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#b03224" stopOpacity="0.06" />
            </linearGradient>
          </defs>

          {/* Subtle horizontal zone bands */}
          <rect x={padL} y={padT} width={innerW} height={y78 - padT} fill="#e2f5e9" fillOpacity="0.35" />
          <rect x={padL} y={y42} width={innerW} height={padT + innerH - y42} fill="#fce8e6" fillOpacity="0.45" />

          {/* Muhurta window backdrop bands (used in 24h Day Pulse) */}
          {points.map((pt, i) => {
            if (!pt.tag) return null;
            const bx = padL + i * slotW;
            const fill =
              pt.tag === 'abhijit'
                ? '#166534'
                : pt.tag === 'rahu'
                ? '#991b1b'
                : '#a16207';
            return (
              <rect
                key={`band-${pt.key}`}
                x={bx}
                y={padT}
                width={slotW}
                height={innerH}
                fill={fill}
                fillOpacity="0.11"
              />
            );
          })}

          {/* Reference baselines */}
          {[
            { y: y78, label: '78', color: '#166534' },
            { y: y60, label: '60', color: '#7c6a4b' },
            { y: y42, label: '42', color: '#991b1b' },
          ].map((g) => (
            <g key={g.label}>
              <line
                x1={padL}
                y1={g.y}
                x2={padL + innerW}
                y2={g.y}
                stroke={g.color}
                strokeOpacity="0.35"
                strokeDasharray="4 4"
                strokeWidth="1"
              />
              <text x={padL - 7} y={g.y + 3} textAnchor="end" className="pulse-axis-label">
                {g.label}
              </text>
            </g>
          ))}

          {/* Histogram bars */}
          {coords.map(({ x, y, pt }) => {
            const barW = Math.max(5, Math.min(24, slotW * 0.56));
            const barH = Math.max(2, padT + innerH - y);
            return (
              <rect
                key={`bar-${pt.key}`}
                x={x - barW / 2}
                y={y}
                width={barW}
                height={barH}
                rx="3"
                fill={zoneHex(pt.zone)}
                fillOpacity={pt.isSelected ? 0.52 : 0.28}
                className={onSelectKey ? 'pulse-interactive' : undefined}
                onClick={() => onSelectKey?.(pt.key)}
              >
                <title>{pt.tooltip}</title>
              </rect>
            );
          })}

          {/* Signal / Heart-pulse area + stroke */}
          <path d={areaPath} fill="url(#pulseFill)" pointerEvents="none" />
          <path
            d={linePath}
            fill="none"
            stroke="#1e1b33"
            strokeWidth="2"
            strokeLinejoin="round"
            strokeLinecap="round"
            pointerEvents="none"
          />

          {/* Interactive nodes + X-axis labels */}
          {coords.map(({ x, y, pt }, idx) => (
            <g
              key={`pt-${pt.key}`}
              className={onSelectKey ? 'pulse-interactive' : undefined}
              onClick={() => onSelectKey?.(pt.key)}
            >
              {pt.isSelected && (
                <circle
                  cx={x}
                  cy={y}
                  r="8"
                  fill={zoneHex(pt.zone)}
                  fillOpacity="0.22"
                />
              )}
              <circle
                cx={x}
                cy={y}
                r={pt.isSelected ? 4.8 : 3.4}
                fill={zoneHex(pt.zone)}
                stroke="#fffdf8"
                strokeWidth="1.4"
              >
                <title>{pt.tooltip}</title>
              </circle>
              {idx % showEvery === 0 && (
                <text
                  x={x}
                  y={h - 12}
                  textAnchor="middle"
                  className={`pulse-x-label${pt.isSelected ? ' is-selected' : ''}`}
                >
                  {pt.label}
                </text>
              )}
            </g>
          ))}
        </svg>
      </div>
    </div>
  );
}
