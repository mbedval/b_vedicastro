import type { KundaliChart } from '../astro/types';

interface ChartSummaryProps {
  chart: KundaliChart;
}

function formatCoords(lat: number, lon: number): string {
  const latDir = lat >= 0 ? 'N' : 'S';
  const lonDir = lon >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(4)}° ${latDir}, ${Math.abs(lon).toFixed(4)}° ${lonDir}`;
}

export function ChartSummary({ chart }: ChartSummaryProps) {
  const sun = chart.planets.find((p) => p.id === 'Sun')!;
  const moon = chart.planets.find((p) => p.id === 'Moon')!;
  const utcIso = chart.utcDate.toISOString().replace('T', ' ').slice(0, 19);

  return (
    <div className="summary-strip">
      <div className="summary-heading">
        <div>
          <h2 className="chart-person-name">
            {chart.input.name.trim() || 'Janma Kundali'}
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

      <div className="summary-stats">
        <div className="stat-box">
          <span className="stat-label">Lagna (Ascendant)</span>
          <span className="stat-value">{chart.lagna.signName}</span>
          <span className="stat-detail mono">{chart.lagna.dmsInSign.short} · {chart.lagna.signSanskrit}</span>
        </div>
        <div className="stat-box">
          <span className="stat-label">Moon Sign (Rashi)</span>
          <span className="stat-value">{moon.signName}</span>
          <span className="stat-detail mono">{moon.dmsInSign.short} · {moon.signSanskrit}</span>
        </div>
        <div className="stat-box">
          <span className="stat-label">Birth Nakshatra</span>
          <span className="stat-value">{moon.nakshatraName}</span>
          <span className="stat-detail">Pada {moon.pada} · Lord {moon.nakshatraLord}</span>
        </div>
        <div className="stat-box">
          <span className="stat-label">Sun Sign</span>
          <span className="stat-value">{sun.signName}</span>
          <span className="stat-detail mono">{sun.dmsInSign.short} · {sun.signSanskrit}</span>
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
