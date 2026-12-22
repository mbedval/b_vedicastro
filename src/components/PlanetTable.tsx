import type { NavamsaChartResult } from '../astro/navamsa';
import type { GrahaId, KundaliChart } from '../astro/types';
import { useDisplayLang } from '../context/DisplayLangContext';

interface PlanetTableProps {
  chart: KundaliChart;
  navamsa?: NavamsaChartResult;
  highlightedGraha: GrahaId | null;
  onHighlightGraha: (id: GrahaId | null) => void;
}

const DIGNITY_BADGE_CLASS: Record<string, string> = {
  Exalted: 'badge badge-exalted',
  'Own Sign': 'badge badge-own',
  Moolatrikona: 'badge badge-own',
  Debilitated: 'badge badge-debilitated',
};

export function PlanetTable({
  chart,
  navamsa,
  highlightedGraha,
  onHighlightGraha,
}: PlanetTableProps) {
  const { planet, planetSub, sign, signSub } = useDisplayLang();
  const { lagna, planets } = chart;

  return (
    <div className="table-card">
      <div className="table-header-row">
        <div>
          <h3 className="section-title">Planetary Positions</h3>
          <p className="section-subtitle">
            Whole-sign houses · Sidereal longitudes ({chart.ayanamshaLabel})
          </p>
        </div>
        <div className="legend-row">
          <span className="legend-item"><strong>R</strong> Retrograde</span>
          <span className="legend-item"><strong>*</strong> Combust</span>
        </div>
      </div>

      <div className="table-scroll">
        <table className="planet-table">
          <thead>
            <tr>
              <th>Graha</th>
              <th>Rashi (Sign)</th>
              <th className="num-col">Degree</th>
              <th className="center-col">House</th>
              {navamsa && <th>D9</th>}
              <th>Nakshatra (Pada)</th>
              <th>Lord</th>
              <th className="center-col">Motion</th>
              <th>Dignity</th>
            </tr>
          </thead>
          <tbody>
            {/* Lagna / Ascendant Row */}
            <tr className="lagna-row">
              <td>
                <div className="graha-cell">
                  <span className="graha-dot" style={{ backgroundColor: '#9a3412' }} />
                  <div>
                    <div className="graha-name">Lagna</div>
                    <div className="graha-sanskrit">Ascendant</div>
                  </div>
                </div>
              </td>
              <td>
                <div className="sign-name">{sign(lagna.signIndex)}</div>
                <div className="sign-sanskrit">{signSub(lagna.signIndex)}</div>
              </td>
              <td className="num-col mono">{lagna.dmsInSign.formatted}</td>
              <td className="center-col mono">1</td>
              {navamsa && (
                <td>
                  <span className="sign-name">{sign(navamsa.chart.lagna.signIndex)}</span>{' '}
                  {navamsa.vargottama.lagna && (
                    <span className="pada-chip" title="Vargottama (same sign in D1 and D9)">V</span>
                  )}
                </td>
              )}
              <td>
                <span className="nak-name">{lagna.nakshatraName}</span>{' '}
                <span className="pada-chip">P{lagna.pada}</span>
              </td>
              <td className="muted-cell">{planet(lagna.nakshatraLord)}</td>
              <td className="center-col muted-cell">—</td>
              <td className="muted-cell">—</td>
            </tr>

            {/* 9 Grahas */}
            {planets.map((p) => {
              const isActive = highlightedGraha === p.id;
              const isDimmed = highlightedGraha !== null && !isActive;
              const dignityClass = DIGNITY_BADGE_CLASS[p.dignity];

              return (
                <tr
                  key={p.id}
                  className={`planet-row${isActive ? ' is-highlighted' : ''}${isDimmed ? ' is-dimmed' : ''}`}
                  onMouseEnter={() => onHighlightGraha(p.id)}
                  onMouseLeave={() => onHighlightGraha(null)}
                >
                  <td>
                    <div className="graha-cell">
                      <span className="graha-symbol" style={{ color: p.color }}>
                        {p.symbol}
                      </span>
                      <div>
                        <div className="graha-name">
                          {planet(p.id)}
                          {p.isCombust && (
                            <span className="combust-mark" title="Combust (Astangata)">*</span>
                          )}
                        </div>
                        <div className="graha-sanskrit">{planetSub(p.id)}</div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <div className="sign-name">{sign(p.signIndex)}</div>
                    <div className="sign-sanskrit">{signSub(p.signIndex)}</div>
                  </td>
                  <td className="num-col mono">{p.dmsInSign.formatted}</td>
                  <td className="center-col mono">{p.house}</td>
                  {navamsa && (
                    <td>
                      <span className="sign-name">{sign(navamsa.d9SignByGraha[p.id])}</span>{' '}
                      {navamsa.vargottama.planets.includes(p.id) && (
                        <span className="pada-chip" title="Vargottama (same sign in D1 and D9)">V</span>
                      )}
                    </td>
                  )}
                  <td>
                    <span className="nak-name">{p.nakshatraName}</span>{' '}
                    <span className="pada-chip">P{p.pada}</span>
                  </td>
                  <td className="muted-cell">{planet(p.nakshatraLord)}</td>
                  <td className="center-col">
                    {p.id === 'Sun' || p.id === 'Moon' ? (
                      <span className="motion-badge motion-direct">Direct</span>
                    ) : p.isRetrograde ? (
                      <span className="motion-badge motion-retro">Retro</span>
                    ) : (
                      <span className="motion-badge motion-direct">Direct</span>
                    )}
                  </td>
                  <td>
                    <div className="status-badges">
                      {dignityClass ? (
                        <span className={dignityClass}>{p.dignity}</span>
                      ) : (
                        <span className="muted-cell">—</span>
                      )}
                      {p.isCombust && <span className="badge badge-combust">Combust</span>}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
