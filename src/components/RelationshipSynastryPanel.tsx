import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  GitCompareArrows,
  Info,
  Layers,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import type { ConfidenceAssessment } from '../astro/nakshatraTiming';
import type {
  AspectTone,
  HouseOverlayEntry,
  RelationshipSynastryReport,
} from '../astro/relationshipSynastry';
import { useDisplayLang } from '../context/DisplayLangContext';

interface RelationshipSynastryPanelProps {
  synastry: RelationshipSynastryReport;
}

function toneBadge(tone: AspectTone): { label: string; cls: string } {
  if (tone === 'supportive') return { label: 'Supportive', cls: 'badge badge-exalted' };
  if (tone === 'friction') return { label: 'Friction', cls: 'badge badge-debilitated' };
  return { label: 'Complex', cls: 'badge badge-own' };
}

function ConfPill({ c }: { c: ConfidenceAssessment }) {
  const cls =
    c.level === 'high'
      ? 'conf-pill conf-high'
      : c.level === 'moderate'
      ? 'conf-pill conf-moderate'
      : 'conf-pill conf-caution';
  const tip = `${c.label} (${c.score}%)\nSource: ${c.source}\n${c.factors.map((f) => `• ${f}`).join('\n')}`;
  return (
    <span className={`${cls} mono`} title={tip}>
      {c.score}% conf.
    </span>
  );
}

function OverlayTable({
  title,
  subtitle,
  rows,
  planetLabel,
}: {
  title: string;
  subtitle: string;
  rows: HouseOverlayEntry[];
  planetLabel: (id: string) => string;
}) {
  const { sign } = useDisplayLang();
  return (
    <div className="table-card">
      <div className="table-header-row">
        <div>
          <h3 className="section-title">
            <Layers size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
            {title}
          </h3>
          <p className="section-subtitle">{subtitle}</p>
        </div>
      </div>
      <div className="table-scroll">
        <table className="planet-table">
          <thead>
            <tr>
              <th>Planet</th>
              <th>Sign (Own H)</th>
              <th>Lands In</th>
              <th>Tone</th>
              <th>Blunt Overlay Meaning</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const tb = toneBadge(r.tone);
              return (
                <tr
                  key={`${r.fromPlanet}-${r.intoHouseOther}`}
                  className={`planet-row${r.isFocusHouse ? ' is-highlighted' : ''}`}
                >
                  <td>
                    <strong>{planetLabel(r.fromPlanet)}</strong>
                    {r.isFocusHouse && (
                      <div><span className="pada-chip tara-active-chip">Focus House</span></div>
                    )}
                  </td>
                  <td>
                    {sign(r.fromSign)} <span className="pada-chip mono">H{r.fromHouseOwn}</span>
                  </td>
                  <td>
                    <span className="mono"><strong>H{r.intoHouseOther}</strong></span>
                  </td>
                  <td><span className={tb.cls}>{tb.label}</span></td>
                  <td className="reason-cell">{r.interpretation}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function RelationshipSynastryPanel({ synastry }: RelationshipSynastryPanelProps) {
  const { planet } = useDisplayLang();
  const [aspectFilter, setAspectFilter] = useState<'all' | AspectTone>('all');

  const filteredAspects =
    aspectFilter === 'all'
      ? synastry.aspects
      : synastry.aspects.filter((a) => a.tone === aspectFilter);

  const verdictBadgeCls =
    synastry.verdictTone === 'strong'
      ? 'badge badge-exalted'
      : synastry.verdictTone === 'mixed'
      ? 'badge badge-own'
      : 'badge badge-debilitated';

  return (
    <div className="rs-wrap">
      {/* 1. Honest Research Verdict Hero */}
      <div className="summary-strip">
        <div className="rs-hero-top">
          <div className="rs-score-box">
            <span className="rs-score-num mono">{synastry.overallScore}</span>
            <span className="rs-score-denom mono">/ 100</span>
          </div>

          <div className="rs-hero-copy">
            <div className="tithi-title-badges">
              <span className="pada-chip mono">{synastry.meta.sanskritLabel}</span>
              <span className={verdictBadgeCls}>{synastry.verdictLabel}</span>
              <ConfPill c={synastry.overallConfidence} />
            </div>
            <h2 className="chart-person-name">
              {synastry.nameA} ({synastry.meta.roleALabel}) &amp; {synastry.nameB} ({synastry.meta.roleBLabel})
            </h2>
            <p className="chart-meta-line">{synastry.bluntVerdict}</p>
            <p className="chart-meta-sub">{synastry.meta.focusSummary}</p>
          </div>
        </div>

        {/* 4 Blunt Quantitative Sub-Scores */}
        <div className="rs-subscores-grid">
          {synastry.subScores.map((sc) => (
            <div key={sc.id} className={`guru-domain-card rs-sub-${sc.tone}`}>
              <div className="guru-domain-head">
                <span className="guru-domain-title">{sc.label}</span>
                <span
                  className={`mono badge ${
                    sc.tone === 'good'
                      ? 'badge-exalted'
                      : sc.tone === 'mixed'
                      ? 'badge-own'
                      : 'badge-debilitated'
                  }`}
                >
                  {sc.score}/100
                </span>
              </div>
              <div className="mini-bar" style={{ width: '100%' }}>
                <div
                  className={`mini-bar-fill bar-${
                    sc.tone === 'good' ? 'matched' : sc.tone === 'mixed' ? 'partial' : 'dosha'
                  }`}
                  style={{ width: `${sc.score}%` }}
                />
              </div>
              <p className="dosha-detail">{sc.detail}</p>
            </div>
          ))}
        </div>
      </div>

      {/* 2. Focus House Overlay Summary */}
      <div className="table-card rs-focus-card">
        <h3 className="section-title">
          Focus House Analysis — H{synastry.meta.primaryHouse} / H{synastry.meta.secondaryHouse}
        </h3>
        <ul className="dosha-kb-list">
          {synastry.focusHouseSummary.map((line, i) => (
            <li key={i}>{line}</li>
          ))}
        </ul>
      </div>

      {/* 3. Hard Truths vs Real Strengths (Zero Diplomacy) */}
      <div className="guru-windows-grid">
        <div className="highlight-card highlight-unfriendly">
          <div className="highlight-card-head">
            <ShieldAlert size={17} />
            <h3>Hard Truths &amp; Friction Risks ({synastry.hardTruths.length})</h3>
          </div>
          <ul className="dosha-kb-list">
            {synastry.hardTruths.map((item, i) => (
              <li key={i}>{item}</li>
            ))}
          </ul>
        </div>

        <div className="highlight-card highlight-friendly">
          <div className="highlight-card-head">
            <CheckCircle2 size={17} />
            <h3>Real Strengths &amp; Support ({synastry.realStrengths.length})</h3>
          </div>
          <ul className="dosha-kb-list">
            {synastry.realStrengths.map((item, i) => (
              <li key={i}>{item}</li>
            ))}
          </ul>
        </div>
      </div>

      {/* 4. Functional House Lords Comparison */}
      <div className="table-card">
        <div className="table-header-row">
          <div>
            <h3 className="section-title">Key House Lord Compatibility</h3>
            <p className="section-subtitle">
              Natural Naisargika Maitri between the ruling lords of Lagna, Moon, and the core {synastry.meta.label} houses
            </p>
          </div>
        </div>
        <div className="table-scroll">
          <table className="planet-table">
            <thead>
              <tr>
                <th>Comparison</th>
                <th>{synastry.nameA} Lord</th>
                <th>{synastry.nameB} Lord</th>
                <th>Status</th>
                <th>Relationship</th>
              </tr>
            </thead>
            <tbody>
              {synastry.lordComparisons.map((lc) => {
                const tb = toneBadge(lc.tone);
                return (
                  <tr key={lc.label} className="planet-row">
                    <td><strong>{lc.label}</strong></td>
                    <td>{planet(lc.lordA)}</td>
                    <td>{planet(lc.lordB)}</td>
                    <td><span className={tb.cls}>{tb.label}</span></td>
                    <td className="reason-cell">{lc.relationLabel}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* 5. Cross-Chart Parashari Planetary Aspects (Graha Drishti) */}
      <div className="table-card">
        <div className="table-header-row">
          <div>
            <h3 className="section-title">
              <GitCompareArrows size={18} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              Cross-Chart Planetary Aspects (Parashari Graha Drishti)
            </h3>
            <p className="section-subtitle">
              Full 7th, Mars 4/8, Jupiter 5/9, Saturn 3/10, same-sign conjunctions &amp; *Rahu/Ketu 5/9 aspects (lower confidence)
            </p>
          </div>

          <div className="navatara-filter-pills no-print" role="tablist" aria-label="Filter aspects">
            <button
              type="button"
              role="tab"
              aria-selected={aspectFilter === 'all'}
              className={`filter-pill filter-all${aspectFilter === 'all' ? ' is-active' : ''}`}
              onClick={() => setAspectFilter('all')}
            >
              All ({synastry.aspects.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={aspectFilter === 'friction'}
              className={`filter-pill filter-caution${aspectFilter === 'friction' ? ' is-active' : ''}`}
              onClick={() => setAspectFilter('friction')}
            >
              Friction ({synastry.frictionAspects.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={aspectFilter === 'supportive'}
              className={`filter-pill filter-good${aspectFilter === 'supportive' ? ' is-active' : ''}`}
              onClick={() => setAspectFilter('supportive')}
            >
              Supportive ({synastry.supportiveAspects.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={aspectFilter === 'complex'}
              className={`filter-pill filter-mixed${aspectFilter === 'complex' ? ' is-active' : ''}`}
              onClick={() => setAspectFilter('complex')}
            >
              Complex ({synastry.aspects.length - synastry.frictionAspects.length - synastry.supportiveAspects.length})
            </button>
          </div>
        </div>

        {filteredAspects.length === 0 ? (
          <p className="muted-cell">No aspects match this filter.</p>
        ) : (
          <div className="table-scroll">
            <table className="planet-table">
              <thead>
                <tr>
                  <th>Aspect Pair</th>
                  <th>Parashari Drishti</th>
                  <th>Orb</th>
                  <th>Tone</th>
                  <th>Honest Impact Note</th>
                  <th>Confidence</th>
                </tr>
              </thead>
              <tbody>
                {filteredAspects.slice(0, 45).map((a) => {
                  const tb = toneBadge(a.tone);
                  return (
                    <tr key={a.id} className="planet-row">
                      <td>
                        <strong>{a.fromName}&apos;s {planet(a.fromPlanet)}</strong>
                        <span className="muted-cell"> → </span>
                        <strong>{a.toName}&apos;s {planet(a.toPlanet)}</strong>
                        <div className="graha-sanskrit">{a.fromSign} → {a.toSign}</div>
                      </td>
                      <td>
                        <span className="pada-chip">{a.aspectLabel}</span>
                      </td>
                      <td className="mono">
                        {a.orbDeg.toFixed(1)}°
                        <div className="graha-sanskrit">{a.strength}</div>
                      </td>
                      <td><span className={tb.cls}>{tb.label}</span></td>
                      <td className="reason-cell">
                        <div>{a.summary}</div>
                        <div className="rs-blunt-line">{a.bluntNote}</div>
                      </td>
                      <td><ConfPill c={a.confidence} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 6. Both-Direction Whole-Sign House Overlays */}
      <OverlayTable
        title={`${synastry.nameA}'s Planets in ${synastry.nameB}'s Houses`}
        subtitle={`Shows where ${synastry.nameA} activates ${synastry.nameB}'s chart (Whole-Sign houses from Lagna)`}
        rows={synastry.overlaysAInB}
        planetLabel={planet}
      />

      <OverlayTable
        title={`${synastry.nameB}'s Planets in ${synastry.nameA}'s Houses`}
        subtitle={`Shows where ${synastry.nameB} activates ${synastry.nameA}'s chart (Whole-Sign houses from Lagna)`}
        rows={synastry.overlaysBInA}
        planetLabel={planet}
      />

      {/* Method & Audit Notice */}
      <div className="audit-callout">
        <div className="audit-callout-head">
          <AlertTriangle size={14} />
          <span>Research Methodology &amp; Honest Caveats</span>
        </div>
        <ul className="dosha-kb-list">
          {synastry.auditNotes.map((n, i) => (
            <li key={i}>{n}</li>
          ))}
        </ul>
      </div>
      <div className="sr-only-spacer" aria-hidden="true">
        <Sparkles size={1} />
        <Info size={1} />
      </div>
    </div>
  );
}
