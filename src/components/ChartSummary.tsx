import { formatProfileName } from '../astro/naming';
import type { KundaliChart } from '../astro/types';
import { useDisplayLang } from '../context/DisplayLangContext';
import vedicEmblem from '../assets/vedic-kundali-emblem.svg';

interface ChartSummaryProps {
  chart: KundaliChart;
}

function formatCoords(lat: number, lon: number): string {
  const latDir = lat >= 0 ? 'N' : 'S';
  const lonDir = lon >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(4)}° ${latDir}, ${Math.abs(lon).toFixed(4)}° ${lonDir}`;
}

export function ChartSummary({ chart }: ChartSummaryProps) {
  const { planet, sign, signSub } = useDisplayLang();
  const sun = chart.planets.find((p) => p.id === 'Sun')!;
  const moon = chart.planets.find((p) => p.id === 'Moon')!;
  const utcIso = chart.utcDate.toISOString().replace('T', ' ').slice(0, 19);

  return (
    <div className="summary-strip">
      <div className="summary-heading">
        <div className="summary-heading-main">
          <img
            src={vedicEmblem}
            alt=""
            aria-hidden="true"
            className="summary-emblem no-print"
          />
          <div>
            <h2 className="chart-person-name">
              {formatProfileName(chart.input.name) || 'Janma Kundali'}
            </h2>
            <p className="chart-meta-line">
              <span>{chart.input.date} at {chart.input.time}</span>
              <span className="sep">·</span>
              <span>{chart.input.placeLabel}</span>
              <span className="sep">·</span>
              <span className="mono">{formatCoords(chart.input.latitude, chart.input.longitude)}</span>
            </p>
            <p className="chart-meta-sub mono">
              {utcIso} UTC ({chart.input.timezone}, {chart.utcOffsetLabel}) · JD {chart.julianDayUT.toFixed(4)} ·{' '}
              {chart.input.nodeType === 'true' ? 'True' : 'Mean'} Nodes
            </p>
          </div>
        </div>
      </div>

      <div className="summary-stats">
        <div className="stat-box">
          <span className="stat-label">Lagna (Ascendant)</span>
          <span className="stat-value">{sign(chart.lagna.signIndex)}</span>
          <span className="stat-detail mono">{chart.lagna.dmsInSign.short} · {signSub(chart.lagna.signIndex)}</span>
        </div>
        <div className="stat-box">
          <span className="stat-label">Moon Sign (Rashi)</span>
          <span className="stat-value">{sign(moon.signIndex)}</span>
          <span className="stat-detail mono">{moon.dmsInSign.short} · {signSub(moon.signIndex)}</span>
        </div>
        <div className="stat-box">
          <span className="stat-label">Birth Nakshatra</span>
          <span className="stat-value">{moon.nakshatraName}</span>
          <span className="stat-detail">Pada {moon.pada} · Lord {planet(moon.nakshatraLord)}</span>
        </div>
        <div className="stat-box">
          <span className="stat-label">Sun Sign</span>
          <span className="stat-value">{sign(sun.signIndex)}</span>
          <span className="stat-detail mono">{sun.dmsInSign.short} · {signSub(sun.signIndex)}</span>
        </div>
        <div className="stat-box">
          <span className="stat-label">Ayanamsha</span>
          <span className="stat-value">{chart.ayanamshaLabel.split(' ')[0]}</span>
          <span className="stat-detail mono">{chart.ayanamshaDms.formatted}</span>
        </div>
      </div>
    </div>
  );
}
