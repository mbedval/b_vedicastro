import { useMemo, useState } from 'react';
import { BookOpen, Search } from 'lucide-react';
import {
  ALL_DOSHA_ENTRIES,
  DOSHA_KNOWLEDGE_VERSION,
  KAAL_SARP_VARIANTS,
} from '../astro/doshas';
import type { DoshaScope } from '../astro/doshas';
import { DoshaKnowledgeBody } from './DoshaReportPanel';
import { useDisplayLang } from '../context/DisplayLangContext';

type ScopeFilter = 'all' | DoshaScope;

export function DoshaLibraryView() {
  const { planet } = useDisplayLang();
  const [scope, setScope] = useState<ScopeFilter>('all');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>(ALL_DOSHA_ENTRIES[0]?.id ?? 'manglik');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ALL_DOSHA_ENTRIES.filter((d) => {
      if (scope !== 'all' && d.scope !== scope && d.scope !== 'both') return false;
      if (!q) return true;
      return (
        d.name.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q) ||
        d.shortSummary.toLowerCase().includes(q) ||
        d.primaryPlanets.some((p) => p.toLowerCase().includes(q)) ||
        d.lifeAreas.some((a) => a.toLowerCase().includes(q))
      );
    });
  }, [scope, query]);

  const activeEntry =
    filtered.find((d) => d.id === selectedId) ?? filtered[0] ?? null;

  return (
    <div className="library-page">
      <div className="summary-strip">
        <div className="library-header-row">
          <div>
            <h2 className="chart-person-name">Vedic Dosha Knowledge Base</h2>
            <p className="chart-meta-line">
              Curated reference sourced from <code>data/vedic_knowledge.db</code> (SQLite v{DOSHA_KNOWLEDGE_VERSION}) — {ALL_DOSHA_ENTRIES.length} doshas, {KAAL_SARP_VARIANTS.length} Kaal Sarp variants
            </p>
          </div>

          <div className="library-controls no-print">
            <div className="search-input-wrap">
              <Search size={14} className="search-icon" />
              <input
                type="text"
                className="input input-sm search-input"
                placeholder="Search dosha, planet, life area..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>

            <div className="segmented" role="tablist" aria-label="Filter doshas by scope">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'natal', label: 'Kundali' },
                  { id: 'match', label: 'Match Making' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={scope === t.id}
                  className={`seg-btn${scope === t.id ? ' is-active' : ''}`}
                  onClick={() => setScope(t.id)}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="library-layout">
        <div className="library-list-card">
          {filtered.length === 0 ? (
            <p className="muted-cell" style={{ padding: '1rem' }}>
              No doshas match &ldquo;{query}&rdquo;.
            </p>
          ) : (
            filtered.map((entry) => {
              const isSelected = activeEntry?.id === entry.id;
              return (
                <button
                  key={entry.id}
                  type="button"
                  className={`library-item${isSelected ? ' is-active' : ''}`}
                  onClick={() => setSelectedId(entry.id)}
                >
                  <div className="library-item-top">
                    <span className="library-item-name">{entry.name}</span>
                    <span className="pada-chip">
                      {entry.scope === 'both'
                        ? 'Natal & Match'
                        : entry.scope === 'match'
                        ? 'Match'
                        : 'Natal'}
                    </span>
                  </div>
                  <div className="library-item-cat">{entry.category}</div>
                </button>
              );
            })
          )}
        </div>

        <div className="table-card library-detail-card">
          {activeEntry ? (
            <>
              <div className="table-header-row">
                <div>
                  <h3 className="section-title library-entry-title">{activeEntry.name}</h3>
                  <p className="section-subtitle">
                    {activeEntry.sanskritName} · {activeEntry.category}
                  </p>
                </div>
                <div className="legend-row">
                  <span
                    className={`badge ${
                      activeEntry.severityDefault === 'high'
                        ? 'badge-debilitated'
                        : activeEntry.severityDefault === 'moderate'
                        ? 'badge-own'
                        : 'badge-exalted'
                    }`}
                  >
                    {activeEntry.severityDefault} typical weight
                  </span>
                </div>
              </div>

              <p className="library-summary">{activeEntry.shortSummary}</p>

              <div className="library-tags">
                {activeEntry.primaryPlanets.map((p) => (
                  <span key={p} className="pada-chip">
                    {planet(p)}
                  </span>
                ))}
                {activeEntry.lifeAreas.map((area) => (
                  <span key={area} className="badge badge-own">
                    {area}
                  </span>
                ))}
              </div>

              <DoshaKnowledgeBody entry={activeEntry} />

              {activeEntry.id === 'kaal_sarp' && (
                <div className="ks-table-wrap">
                  <h4 className="dosha-kb-heading">
                    <BookOpen size={14} /> 12 Named Kaal Sarp Variants (by Rahu House)
                  </h4>
                  <div className="table-scroll">
                    <table className="planet-table">
                      <thead>
                        <tr>
                          <th>Type</th>
                          <th className="center-col">Rahu</th>
                          <th className="center-col">Ketu</th>
                          <th>Primary Life Focus</th>
                        </tr>
                      </thead>
                      <tbody>
                        {KAAL_SARP_VARIANTS.map((v) => (
                          <tr key={v.rahuHouse} className="planet-row">
                            <td><strong>{v.name}</strong></td>
                            <td className="center-col mono">H{v.rahuHouse}</td>
                            <td className="center-col mono">H{v.ketuHouse}</td>
                            <td className="reason-cell">{v.focus}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="empty-state">Select a dosha to view impacts and remedies.</div>
          )}
        </div>
      </div>
    </div>
  );
}
