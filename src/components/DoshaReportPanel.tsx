import { useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Info,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { buildOverallDoshaSummary } from '../astro/doshas';
import type {
  CombustionSummary,
  DetectedDosha,
  DoshaKnowledgeEntry,
  EffectiveDoshaState,
  RemedyType,
} from '../astro/doshas';
import { useDisplayLang } from '../context/DisplayLangContext';

const REMEDY_TYPE_LABELS: Record<RemedyType, string> = {
  mantra: 'Mantra',
  puja: 'Puja / Ritual',
  charity: 'Charity (Daan)',
  lifestyle: 'Lifestyle',
  fasting: 'Fasting',
  gemstone_note: 'Gemstone Note',
};

function stateBadgeClass(state: EffectiveDoshaState): string {
  switch (state) {
    case 'clear':
    case 'cancelled':
      return 'badge badge-exalted';
    case 'partial':
      return 'badge badge-own';
    case 'active':
      return 'badge badge-debilitated';
  }
}

function stateBorderClass(state: EffectiveDoshaState): string {
  switch (state) {
    case 'cancelled':
      return 'dosha-cancelled';
    case 'partial':
      return 'dosha-mitigated';
    case 'active':
      return 'dosha-active';
    default:
      return 'dosha-clear';
  }
}

export function DoshaKnowledgeBody({
  entry,
  cancellationMatches,
  detected,
}: {
  entry: DoshaKnowledgeEntry;
  cancellationMatches?: string[];
  detected?: DetectedDosha;
}) {
  return (
    <div className="dosha-kb-body">
      {/* Conclusive Layman Verdict Box (shown on evaluated charts/matches) */}
      {detected && (
        <div className={`verdict-callout verdict-${detected.effectiveState}`}>
          <div className="verdict-callout-head">
            {detected.effectiveState === 'cancelled' || detected.effectiveState === 'clear' ? (
              <ShieldCheck size={17} />
            ) : detected.effectiveState === 'partial' ? (
              <Info size={17} />
            ) : (
              <AlertCircle size={17} />
            )}
            <span className="verdict-callout-title">
              Conclusive Verdict: {detected.conclusionHeadline}
            </span>
          </div>
          <p className="verdict-callout-body">{detected.conclusionBody}</p>
          <p className="verdict-callout-action">
            <strong>Next step:</strong> {detected.actionHint}
          </p>
        </div>
      )}

      <div className="dosha-kb-overview">
        <p className="dosha-kb-text">
          <strong>Formation rule:</strong> {entry.formationRule}
        </p>
        <p className="dosha-kb-text">
          <strong>Balanced view:</strong> {entry.modernPerspective}
        </p>
      </div>

      <div className="dosha-kb-grid">
        <div className="dosha-kb-section">
          <h4 className="dosha-kb-heading">Key Impacts</h4>
          <ul className="dosha-kb-list">
            {entry.impacts.map((imp, idx) => (
              <li key={`${entry.id}-imp-${idx}`}>
                <strong>{imp.domain}:</strong> {imp.text}
              </li>
            ))}
          </ul>
        </div>

        <div className="dosha-kb-section">
          <h4 className="dosha-kb-heading">Cancellation Check (Bhanga)</h4>
          {detected ? (
            cancellationMatches && cancellationMatches.length > 0 ? (
              <div className="dosha-matched-cancel">
                <strong>Applied in this {detected.knowledge.scope === 'match' ? 'match' : 'chart'}:</strong>
                <ul>
                  {cancellationMatches.map((m, i) => (
                    <li key={i}>{m}</li>
                  ))}
                </ul>
              </div>
            ) : (
              <div className="dosha-no-cancel">
                None of the automatic cancellation conditions matched this chart/match.
              </div>
            )
          ) : null}

          <details className="other-bhanga-details" open={!detected}>
            <summary className="other-bhanga-summary">
              {detected ? 'View all general classical cancellation rules' : 'Classical cancellation rules'}
            </summary>
            <ul className="dosha-kb-list">
              {entry.cancellations.map((c, idx) => (
                <li key={`${entry.id}-can-${idx}`}>
                  <strong>{c.ruleTitle}:</strong> {c.ruleDetail}
                </li>
              ))}
            </ul>
          </details>
        </div>
      </div>

      <div className="dosha-kb-section">
        <h4 className="dosha-kb-heading">Traditional Remedies &amp; Practices</h4>
        <div className="remedy-grid">
          {entry.remedies.map((rem, idx) => (
            <div key={`${entry.id}-rem-${idx}`} className="remedy-card">
              <div className="remedy-card-head">
                <span className="remedy-title">{rem.title}</span>
                <span className={`remedy-chip remedy-${rem.type}`}>
                  {REMEDY_TYPE_LABELS[rem.type]}
                </span>
              </div>
              <p className="remedy-desc">{rem.description}</p>
              {rem.timing && (
                <div className="remedy-meta">
                  <strong>Timing:</strong> {rem.timing}
                </div>
              )}
              {rem.mantraText && (
                <div className="remedy-mantra mono">{rem.mantraText}</div>
              )}
              {rem.cautionNote && (
                <div className="remedy-caution">{rem.cautionNote}</div>
              )}
            </div>
          ))}
        </div>
      </div>

      {entry.sources.length > 0 && (
        <div className="dosha-sources-row">
          <BookOpen size={13} />
          <span>
            <strong>Classical references:</strong>{' '}
            {entry.sources.map((s) => `${s.textName} (${s.referenceNote})`).join(' · ')}
          </span>
        </div>
      )}
    </div>
  );
}

interface DoshaReportPanelProps {
  title: string;
  subtitle: string;
  items: DetectedDosha[];
  context?: 'natal' | 'match';
  d9ProtectedCount?: number;
  combustPlanets?: CombustionSummary[];
  defaultExpandActive?: boolean;
  showClearGrid?: boolean;
}

export function DoshaReportPanel({
  title,
  subtitle,
  items,
  context = 'natal',
  d9ProtectedCount = 0,
  combustPlanets = [],
  defaultExpandActive = true,
  showClearGrid = true,
}: DoshaReportPanelProps) {
  const { planet } = useDisplayLang();
  const detected = items.filter((d) => d.present);
  const clear = items.filter((d) => !d.present);
  const activeCount = detected.filter((d) => d.effectiveState === 'active').length;
  const partialCount = detected.filter((d) => d.effectiveState === 'partial').length;
  const cancelledCount = detected.filter((d) => d.effectiveState === 'cancelled').length;
  const summary = buildOverallDoshaSummary(items, context);

  // Order triggered doshas so Active come first, then Partial/Mild, then Cancelled
  const orderedDetected = [...detected].sort((a, b) => {
    const rank: Record<EffectiveDoshaState, number> = {
      active: 0,
      partial: 1,
      cancelled: 2,
      clear: 3,
    };
    return rank[a.effectiveState] - rank[b.effectiveState];
  });

  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    if (defaultExpandActive) {
      orderedDetected.forEach((d, idx) => {
        if (d.effectiveState === 'active' || idx === 0) init[d.id] = true;
      });
    }
    return init;
  });

  function toggle(id: string) {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  return (
    <div className="table-card dosha-report-card">
      <div className="table-header-row">
        <div>
          <h3 className="section-title">{title}</h3>
          <p className="section-subtitle">{subtitle}</p>
        </div>
        <div className="legend-row">
          <span className="badge badge-debilitated">{activeCount} Active</span>
          <span className="badge badge-own">{partialCount} Partial / Mild</span>
          <span className="badge badge-exalted">{cancelledCount} Cancelled</span>
          <span className="badge badge-clear">{clear.length} Clear</span>
        </div>
      </div>

      {/* Bottom-Line Conclusive Summary Banner */}
      <div className={`dosha-summary-banner tone-${summary.tone}`}>
        <div className="dosha-summary-icon">
          {summary.tone === 'clear' ? (
            <ShieldCheck size={20} />
          ) : summary.tone === 'manageable' ? (
            <Info size={20} />
          ) : (
            <ShieldAlert size={20} />
          )}
        </div>
        <div className="dosha-summary-copy">
          <div className="dosha-summary-eyebrow">
            {context === 'match'
              ? 'Bottom Line for Purush & Prakriti'
              : 'Bottom Line for This Kundali'}
          </div>
          <div className="dosha-summary-headline">{summary.headline}</div>
          <p className="dosha-summary-body">{summary.body}</p>
        </div>
      </div>

      {/* D9 Navamsa Protection & Solar Combustion Strip */}
      {(d9ProtectedCount > 0 || combustPlanets.length > 0) && (
        <div className="dosha-meta-strip">
          {d9ProtectedCount > 0 && (
            <span className="dosha-meta-item">
              <strong>D-9 Navamsa Protection:</strong> D-9 separation softens {d9ProtectedCount} conjunction dosha{d9ProtectedCount === 1 ? '' : 's'}
            </span>
          )}
          {combustPlanets.length > 0 && (
            <span className="dosha-meta-item">
              <strong>Solar Combustion (Moudhya):</strong>{' '}
              {combustPlanets.map((c) => `${planet(c.id)} (${c.separationDeg.toFixed(2)}°)`).join(', ')}
            </span>
          )}
        </div>
      )}

      {orderedDetected.length === 0 ? (
        <div className="dosha-none-banner">
          <Sparkles size={16} />
          <span>No major doshas are triggered in the evaluated criteria.</span>
        </div>
      ) : (
        <div className="dosha-accordion-list">
          {orderedDetected.map((item) => {
            const isOpen = Boolean(expandedIds[item.id]);
            return (
              <div
                key={item.id}
                className={`dosha-accordion ${stateBorderClass(item.effectiveState)}`}
              >
                <button
                  type="button"
                  className="dosha-accordion-trigger"
                  aria-expanded={isOpen}
                  onClick={() => toggle(item.id)}
                >
                  <div className="dosha-trigger-left">
                    <div className="dosha-card-title">
                      {item.effectiveState === 'cancelled' ? (
                        <ShieldCheck size={16} />
                      ) : item.effectiveState === 'partial' ? (
                        <Info size={16} />
                      ) : (
                        <ShieldAlert size={16} />
                      )}
                      <span>{item.knowledge.name}</span>
                      {item.variantLabel && (
                        <span className="pada-chip">{item.variantLabel}</span>
                      )}
                    </div>
                    <div className="dosha-trigger-conclusion">{item.conclusionHeadline}</div>
                    <p className="dosha-detail">{item.detectedReason}</p>
                  </div>
                  <div className="dosha-trigger-right">
                    {item.d9Protected && (
                      <span className="timing-chip chip-d9" title="Planets separate into different signs in D9 Navamsa">
                        D9 Separated
                      </span>
                    )}
                    {item.timingState && item.timingLabel && (
                      <span
                        className={`timing-chip chip-${item.timingState}`}
                        title={item.timingDetail}
                      >
                        {item.timingLabel}
                      </span>
                    )}
                    <span className={stateBadgeClass(item.effectiveState)}>
                      {item.statusLabel}
                    </span>
                    <span className="no-print">
                      {isOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                    </span>
                  </div>
                </button>

                {isOpen && (
                  <DoshaKnowledgeBody
                    entry={item.knowledge}
                    cancellationMatches={item.cancellationMatches}
                    detected={item}
                  />
                )}
              </div>
            );
          })}
        </div>
      )}

      {showClearGrid && clear.length > 0 && (
        <div className="dosha-clear-section">
          <div className="dosha-clear-heading">Not Present in This Evaluation</div>
          <div className="dosha-clear-chips">
            {clear.map((item) => (
              <div key={item.id} className="dosha-clear-chip" title={item.detectedReason}>
                <CheckCircle2 size={13} />
                <span>{item.knowledge.name}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <p className="dosha-disclaimer">
        Traditional Vedic dosha interpretations are educational and cultural guidance, not
        guaranteed predictions or medical/financial advice. Remedies are gentle traditional
        practices; consult a qualified practitioner before gemstones or major rituals.
      </p>
    </div>
  );
}
