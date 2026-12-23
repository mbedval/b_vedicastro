import {
  CheckCircle2,
  Heart,
  HeartPulse,
  Info,
  Scale,
  ShieldAlert,
  Sparkles,
  TrendingUp,
  Users,
  XCircle,
} from 'lucide-react';
import type {
  CoupleDimensionId,
  CoupleDynamicsReport,
  CrossCancelStatus,
  SubjectStatus,
} from '../astro/coupleDynamics';
import type { ConfidenceAssessment } from '../astro/nakshatraTiming';

interface CoupleDynamicsPanelProps {
  dynamics: CoupleDynamicsReport;
  purushLabel: string;
  prakritiLabel: string;
}

function dimIcon(id: CoupleDimensionId) {
  switch (id) {
    case 'romance':
      return <Heart size={16} />;
    case 'finance':
      return <TrendingUp size={16} />;
    case 'health':
      return <HeartPulse size={16} />;
    case 'compatibility':
      return <Users size={16} />;
  }
}

function toneBadgeCls(tone: 'strong' | 'balanced' | 'caution'): string {
  if (tone === 'strong') return 'badge badge-exalted';
  if (tone === 'balanced') return 'badge badge-own';
  return 'badge badge-debilitated';
}

function subjectBadge(status: SubjectStatus): { label: string; cls: string } {
  if (status === 'agreement') return { label: 'Strong Agreement', cls: 'badge badge-exalted' };
  if (status === 'mixed') return { label: 'Mixed / Negotiable', cls: 'badge badge-own' };
  return { label: 'Disagreement Risk', cls: 'badge badge-debilitated' };
}

function cancelBadgeCls(status: CrossCancelStatus): string {
  if (status === 'clear' || status === 'cancelled_by_partner') return 'badge badge-exalted';
  if (status === 'cancelled_classical' || status === 'partially_buffered') return 'badge badge-own';
  return 'badge badge-debilitated';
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

export function CoupleDynamicsPanel({
  dynamics,
  purushLabel,
  prakritiLabel,
}: CoupleDynamicsPanelProps) {
  return (
    <div className="cd-wrap">
      {/* 1. Four Core Couple Dimension Score Cards */}
      <div className="table-card">
        <div className="table-header-row">
          <div>
            <h3 className="section-title">
              <Heart size={18} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              Couple Romance, Finance, Health &amp; Compatibility
            </h3>
            <p className="section-subtitle">
              Computed jointly from {purushLabel} &amp; {prakritiLabel} planets, Nakshatras, functional house lords &amp; D9 Navamsa
            </p>
          </div>
        </div>

        <p className="cd-narrative">{dynamics.overallNarrative}</p>

        <div className="cd-dims-grid">
          {dynamics.dimensions.map((dim) => (
            <div key={dim.id} className={`guru-domain-card cd-tone-${dim.tone}`}>
              <div className="guru-domain-head">
                <span className="guru-domain-title">
                  {dimIcon(dim.id)} {dim.label}
                </span>
                <span className={`mono ${toneBadgeCls(dim.tone)}`}>{dim.score}/100</span>
              </div>
              <div className="year-dom-meta">
                <span>{dim.sanskritTerm}</span>
                <ConfPill c={dim.confidence} />
              </div>
              <div className="mini-bar" style={{ width: '100%' }}>
                <div
                  className={`mini-bar-fill bar-${dim.tone === 'strong' ? 'matched' : dim.tone === 'balanced' ? 'partial' : 'dosha'}`}
                  style={{ width: `${dim.score}%` }}
                />
              </div>
              <p className="dosha-detail">{dim.summary}</p>
              <ul className="cd-driver-list">
                {dim.keyDrivers.map((drv, i) => (
                  <li key={i}>{drv}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Romance Planetary & D9 Highlights */}
        <div className="cd-romance-strip">
          <div className="cd-romance-head">
            <Sparkles size={14} />
            <span>Romance Basis (Purush ↔ Prakriti Planets &amp; Nakshatras)</span>
          </div>
          <div className="cd-romance-grid">
            <div className="cd-rom-item">{dynamics.romanceHighlights.venusHarmony}</div>
            <div className="cd-rom-item">{dynamics.romanceHighlights.marsVenusSpark}</div>
            <div className="cd-rom-item">{dynamics.romanceHighlights.d9Harmony}</div>
            <div className="cd-rom-item">{dynamics.romanceHighlights.yoniVashyaNote}</div>
          </div>
        </div>
      </div>

      {/* 2. Strong Agreement vs Strong Disagreement Highlights */}
      <div className="guru-windows-grid">
        <div className="highlight-card highlight-friendly">
          <div className="highlight-card-head">
            <CheckCircle2 size={16} />
            <h3>Strong Compatibility / Agreement ({dynamics.agreements.length})</h3>
          </div>
          {dynamics.agreements.length === 0 ? (
            <p className="muted-cell">No strongly high-scoring subjects — compatibility relies on balanced compromise.</p>
          ) : (
            <div className="highlight-chips">
              {dynamics.agreements.map((a) => (
                <span key={a.id} className="highlight-chip">
                  <strong>{a.subject}</strong> <span className="mono">({a.score})</span>
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="highlight-card highlight-unfriendly">
          <div className="highlight-card-head">
            <XCircle size={16} />
            <h3>Strong Disagreement / Friction ({dynamics.disagreements.length})</h3>
          </div>
          {dynamics.disagreements.length === 0 ? (
            <p className="muted-cell">No severe subject-level disagreements flagged — review any mixed items below.</p>
          ) : (
            <div className="highlight-chips">
              {dynamics.disagreements.map((d) => (
                <span key={d.id} className="highlight-chip">
                  <strong>{d.subject}</strong> <span className="mono">({d.score})</span>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 3. Cross-Partner Dosha Check & Cancellation Matrix with Example Symptoms */}
      <div className="table-card">
        <div className="table-header-row">
          <div>
            <h3 className="section-title">
              <ShieldAlert size={18} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              Cross-Partner Dosha Cancellation &amp; Observable Symptoms
            </h3>
            <p className="section-subtitle">
              Checks whether a dosha present in one partner is balanced or cancelled by the other partner&apos;s chart — with example day-to-day symptoms
            </p>
          </div>
        </div>

        <div className="cd-dosha-list">
          {dynamics.crossDoshas.map((item) => {
            const cardTone =
              item.status === 'clear' || item.status === 'cancelled_by_partner'
                ? 'cd-dosha-ok'
                : item.status === 'cancelled_classical' || item.status === 'partially_buffered'
                ? 'cd-dosha-mid'
                : 'cd-dosha-alert';
            return (
              <div key={item.id} className={`cd-dosha-card ${cardTone}`}>
                <div className="cd-dosha-head">
                  <div className="cd-dosha-title-wrap">
                    <span className="cd-dosha-title">{item.name}</span>
                    <span className="pada-chip">{item.holderLabel}</span>
                  </div>
                  <div className="cd-dosha-badges">
                    <ConfPill c={item.confidence} />
                    <span className={cancelBadgeCls(item.status)}>{item.statusLabel}</span>
                  </div>
                </div>
                <p className="cd-dosha-summary">{item.summary}</p>
                <p className="cd-dosha-cancel">
                  <strong>Cancellation / Balance Check:</strong> {item.cancellationDetail}
                </p>
                <div className="cd-symptom-box">
                  <div className="cd-symptom-label">
                    {item.present ? 'Example symptoms that may be observed in couples:' : 'Typical relational dynamic:'}
                  </div>
                  <ul className="dosha-kb-list">
                    {item.exampleSymptoms.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                </div>
                <div className="cd-guidance-line">
                  <strong>Practical guidance:</strong> {item.guidance}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 4. Subject-by-Subject Compatibility & Symptom Guide */}
      <div className="table-card">
        <div className="table-header-row">
          <div>
            <h3 className="section-title">
              <Scale size={18} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              Subject-by-Subject Agreement, Friction &amp; Example Symptoms
            </h3>
            <p className="section-subtitle">
              Shows why a couple may agree smoothly on some subjects while clashing strongly on others
            </p>
          </div>
        </div>

        <div className="cd-subject-grid">
          {dynamics.subjects.map((sub) => {
            const b = subjectBadge(sub.status);
            return (
              <div key={sub.id} className={`cd-subject-card subj-${sub.status}`}>
                <div className="cd-dosha-head">
                  <span className="cd-dosha-title">{sub.subject}</span>
                  <div className="cd-dosha-badges">
                    <span className="mono cd-sub-score">{sub.score}/100</span>
                    <span className={b.cls}>{b.label}</span>
                  </div>
                </div>
                <div className="year-dom-meta">
                  <span className="cd-basis-text">{sub.basis}</span>
                  <ConfPill c={sub.confidence} />
                </div>
                <p className="dosha-detail">{sub.whyText}</p>
                <div className="cd-symptom-box">
                  <div className="cd-symptom-label">
                    {sub.status === 'agreement' ? 'What you typically see:' : 'Example symptoms if friction shows up:'}
                  </div>
                  <ul className="dosha-kb-list">
                    {sub.exampleSymptoms.map((ex, i) => (
                      <li key={i}>{ex}</li>
                    ))}
                  </ul>
                </div>
                <div className="cd-guidance-line">
                  <strong>Alignment tip:</strong> {sub.guidance}
                </div>
              </div>
            );
          })}
        </div>

        <div className="audit-callout">
          <div className="audit-callout-head">
            <Info size={14} />
            <span>Method &amp; Confidence Notes</span>
          </div>
          <ul className="dosha-kb-list">
            {dynamics.auditNotes.map((n, i) => (
              <li key={i}>{n}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
