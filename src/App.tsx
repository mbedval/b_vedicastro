import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookmarkCheck,
  Clock3,
  FlaskConical,
  Languages,
  Orbit,
  Printer,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import { computeVimshottariDasha } from './astro/dasha';
import type { DashaYearBasis } from './astro/dasha';
import { analyzeNatalDoshas } from './astro/doshas';
import { calculateKundali } from './astro/kundali';
import { computeNavamsaChart } from './astro/navamsa';
import type { BirthInput, ChartStyle, GrahaId, KundaliChart } from './astro/types';
import { useDisplayLang } from './context/DisplayLangContext';
import { BacktestLabView } from './components/BacktestLabView';
import { BirthForm } from './components/BirthForm';
import { ChartSummary } from './components/ChartSummary';
import { DashboardView } from './components/DashboardView';
import type { KundaliSubTab, WorkspaceApp } from './components/DashboardView';
import { DoshaLibraryView } from './components/DoshaLibraryView';
import { DoshaReportPanel } from './components/DoshaReportPanel';
import { MatchMakingView } from './components/MatchMakingView';
import { NorthIndianChart } from './components/NorthIndianChart';
import { PlanetTable } from './components/PlanetTable';
import { SouthIndianChart } from './components/SouthIndianChart';
import { VedicGuruView } from './components/VedicGuruView';
import { VimshottariDashaCard } from './components/VimshottariDashaCard';
import {
  buildProfileSignature,
  deleteSavedProfile,
  loadSavedProfiles,
  profileToBirthInput,
  saveProfileFromChart,
} from './data/savedProfiles';
import type { SavedProfile } from './data/savedProfiles';

const ACTIVE_PROFILE_STORAGE_KEY = 'vedicastro.activeProfileId.v1';

const INITIAL_INPUT: BirthInput = {
  name: '',
  date: '1995-05-15',
  time: '08:30:00',
  placeLabel: 'New Delhi, Delhi, India',
  latitude: 28.6139,
  longitude: 77.209,
  timezone: 'Asia/Kolkata',
  ayanamsha: 'lahiri',
  nodeType: 'mean',
};

const SAMPLE_INPUT: BirthInput = {
  name: 'India Independence',
  date: '1947-08-15',
  time: '00:00:00',
  placeLabel: 'New Delhi, Delhi, India',
  latitude: 28.6139,
  longitude: 77.209,
  timezone: 'Asia/Kolkata',
  ayanamsha: 'lahiri',
  nodeType: 'mean',
};

function loadInitialActiveId(): string {
  try {
    return typeof window !== 'undefined'
      ? window.localStorage.getItem(ACTIVE_PROFILE_STORAGE_KEY) ?? ''
      : '';
  } catch {
    return '';
  }
}

function persistActiveId(id: string): void {
  try {
    if (typeof window === 'undefined') return;
    if (id) window.localStorage.setItem(ACTIVE_PROFILE_STORAGE_KEY, id);
    else window.localStorage.removeItem(ACTIVE_PROFILE_STORAGE_KEY);
  } catch {
    // Ignore storage errors gracefully
  }
}

function resolveInitialInput(profiles: SavedProfile[], activeId: string): BirthInput {
  if (activeId) {
    const match = profiles.find((p) => p.id === activeId);
    if (match) return profileToBirthInput(match);
  }
  return INITIAL_INPUT;
}

function computeSafe(input: BirthInput): { chart: KundaliChart | null; error: string | null } {
  try {
    return { chart: calculateKundali(input), error: null };
  } catch (err) {
    return {
      chart: null,
      error: err instanceof Error ? err.message : 'Unable to calculate Kundali.',
    };
  }
}

export function App() {
  const { lang, setLang, sign } = useDisplayLang();
  const [activeApp, setActiveApp] = useState<WorkspaceApp>('dashboard');
  const [kundaliSubTab, setKundaliSubTab] = useState<KundaliSubTab>('chart');
  const [savedProfiles, setSavedProfiles] = useState<SavedProfile[]>(() => loadSavedProfiles());
  const [activeProfileId, setActiveProfileId] = useState<string>(() => {
    const initialProfiles = loadSavedProfiles();
    const storedId = loadInitialActiveId();
    return initialProfiles.some((p) => p.id === storedId) ? storedId : '';
  });
  const [formInput, setFormInput] = useState<BirthInput>(() =>
    resolveInitialInput(loadSavedProfiles(), loadInitialActiveId())
  );
  const [submittedInput, setSubmittedInput] = useState<BirthInput>(() =>
    resolveInitialInput(loadSavedProfiles(), loadInitialActiveId())
  );
  const [chartStyle, setChartStyle] = useState<ChartStyle>('north');
  const [division, setDivision] = useState<'D1' | 'D9'>('D1');
  const [dashaYearBasis, setDashaYearBasis] = useState<DashaYearBasis>('gregorian');
  const [highlightedGraha, setHighlightedGraha] = useState<GrahaId | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  const computed = useMemo(() => computeSafe(submittedInput), [submittedInput]);
  const chart = computed.chart;
  const navamsa = useMemo(() => (chart ? computeNavamsaChart(chart) : null), [chart]);
  const dasha = useMemo(
    () =>
      chart
        ? computeVimshottariDasha(chart, { yearBasis: dashaYearBasis })
        : null,
    [chart, dashaYearBasis]
  );
  const natalDoshas = useMemo(
    () =>
      chart
        ? analyzeNatalDoshas(chart, {
            navamsa: navamsa ?? undefined,
            dasha: dasha ?? undefined,
          })
        : null,
    [chart, navamsa, dasha]
  );
  const activeError = formError ?? computed.error;
  const displayedChart = division === 'D9' && navamsa ? navamsa.chart : chart;

  // Keep matched saved profile ID derived if user enters identical details directly
  const resolvedActiveProfileId = useMemo(() => {
    if (activeProfileId && savedProfiles.some((p) => p.id === activeProfileId)) {
      return activeProfileId;
    }
    const sig = buildProfileSignature(submittedInput);
    return savedProfiles.find((p) => buildProfileSignature(p) === sig)?.id ?? '';
  }, [activeProfileId, savedProfiles, submittedInput]);

  function handleFormChange(next: BirthInput) {
    const settingsChanged =
      next.ayanamsha !== formInput.ayanamsha || next.nodeType !== formInput.nodeType;
    setFormInput(next);
    setFormError(null);
    if (settingsChanged) {
      setSubmittedInput((prev) => ({
        ...prev,
        ayanamsha: next.ayanamsha,
        nodeType: next.nodeType,
      }));
    }
  }

  function handleSubmit(input: BirthInput) {
    const result = computeSafe(input);
    if (result.error || !result.chart) {
      setFormError(result.error);
      setSaveNotice(null);
      return;
    }
    setFormError(null);
    setSubmittedInput(input);
    const { profiles, saved, updated } = saveProfileFromChart(result.chart);
    setSavedProfiles(profiles);
    setActiveProfileId(saved.id);
    persistActiveId(saved.id);
    setSaveNotice(
      updated
        ? `Updated "${saved.displayName}" in saved list`
        : `Saved "${saved.displayName}" for future use`
    );
  }

  function handleSelectSaved(profile: SavedProfile) {
    const next = profileToBirthInput(profile, {
      ayanamsha: formInput.ayanamsha,
      nodeType: formInput.nodeType,
    });
    setFormInput(next);
    setSubmittedInput(next);
    setActiveProfileId(profile.id);
    persistActiveId(profile.id);
    setFormError(null);
    setSaveNotice(null);
  }

  function handleSelectProfileById(profileId: string) {
    if (!profileId) return;
    const match = savedProfiles.find((p) => p.id === profileId);
    if (match) handleSelectSaved(match);
  }

  function handleDeleteSaved(id: string) {
    const next = deleteSavedProfile(id);
    setSavedProfiles(next);
    if (activeProfileId === id) {
      setActiveProfileId('');
      persistActiveId('');
    }
  }

  function handleSaveChartDirect(chartToSave: KundaliChart) {
    const { profiles, saved, updated } = saveProfileFromChart(chartToSave);
    setSavedProfiles(profiles);
    return { saved, updated };
  }

  function handleLoadSample() {
    setFormInput(SAMPLE_INPUT);
    setSubmittedInput(SAMPLE_INPUT);
    setActiveProfileId('');
    persistActiveId('');
    setFormError(null);
    setSaveNotice(null);
  }

  function openKundaliSuite(subTab: KundaliSubTab = 'chart') {
    setActiveApp('kundali');
    setKundaliSubTab(subTab);
  }

  const activeName = chart?.input.name.trim() || 'Current Chart';
  const activeMoon = chart?.planets.find((p) => p.id === 'Moon');

  return (
    <div className="app-shell">
      <header className="app-header">
        <button
          type="button"
          className="brand-group brand-home-btn"
          onClick={() => setActiveApp('dashboard')}
          title="Return to VedicAstro Dashboard"
        >
          <div className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 36 36" width="32" height="32">
              <rect x="4" y="4" width="28" height="28" rx="3" fill="#fffdf7" stroke="#9a3412" strokeWidth="1.8" />
              <polygon points="18,4 32,18 18,32 4,18" fill="#f5e6cb" stroke="#7c5630" strokeWidth="1.4" />
              <circle cx="18" cy="18" r="3.2" fill="#9a3412" />
            </svg>
          </div>
          <div className="brand-copy">
            <h1 className="brand-title">VedicAstro</h1>
            <p className="brand-tagline">3-Module Sidereal Jyotish Workspace</p>
          </div>
        </button>

        <div className="header-actions no-print">
          {activeApp !== 'dashboard' && (
            <div className="app-return-bar">
              <button
                type="button"
                className="secondary-btn back-dashboard-btn"
                onClick={() => setActiveApp('dashboard')}
              >
                <ArrowLeft size={14} />
                Dashboard
              </button>
              <span className="current-app-chip">
                {activeApp === 'kundali'
                  ? 'Kundali Suite'
                  : activeApp === 'match'
                  ? 'Match Making'
                  : 'Dosha Library'}
              </span>
            </div>
          )}

          <div
            className="segmented lang-segmented"
            role="radiogroup"
            aria-label="Planet and zodiac naming language"
            title="Switch planet & zodiac names between English (Mercury/Gemini) and Hindi (Budh/Mithun)"
          >
            <span className="lang-icon" aria-hidden="true"><Languages size={13} /></span>
            <button
              type="button"
              role="radio"
              aria-checked={lang === 'en'}
              className={`seg-btn${lang === 'en' ? ' is-active' : ''}`}
              onClick={() => setLang('en')}
            >
              EN
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={lang === 'hi'}
              className={`seg-btn${lang === 'hi' ? ' is-active' : ''}`}
              onClick={() => setLang('hi')}
            >
              Hindi
            </button>
          </div>

          {activeApp !== 'dashboard' && (
            <button
              type="button"
              className="secondary-btn"
              onClick={() => window.print()}
            >
              <Printer size={15} />
              Print
            </button>
          )}
        </div>
      </header>

      {/* DASHBOARD (Home Hub) */}
      {activeApp === 'dashboard' ? (
        <main>
          <DashboardView
            activeChart={chart}
            savedProfiles={savedProfiles}
            onOpenKundaliSuite={openKundaliSuite}
            onOpenMatchMaking={() => setActiveApp('match')}
            onOpenDoshaLibrary={() => setActiveApp('library')}
            onSelectProfile={handleSelectProfileById}
          />
        </main>
      ) : activeApp === 'match' ? (
        /* APP 2: MATCH MAKING */
        <main>
          <MatchMakingView
            savedProfiles={savedProfiles}
            onSaveChart={handleSaveChartDirect}
          />
        </main>
      ) : activeApp === 'library' ? (
        /* APP 3: DOSHA LIBRARY */
        <main>
          <DoshaLibraryView />
        </main>
      ) : (
        /* APP 1: KUNDALI SUITE (Kundali | Time Analysis | Backtest Lab with shared active selection) */
        <div className="suite-shell">
          <div className="suite-subnav no-print">
            <div className="segmented" role="tablist" aria-label="Kundali Suite views">
              <button
                type="button"
                role="tab"
                aria-selected={kundaliSubTab === 'chart'}
                className={`seg-btn app-nav-btn${kundaliSubTab === 'chart' ? ' is-active' : ''}`}
                onClick={() => setKundaliSubTab('chart')}
              >
                <Orbit size={13} />
                Kundali
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={kundaliSubTab === 'time'}
                className={`seg-btn app-nav-btn${kundaliSubTab === 'time' ? ' is-active' : ''}`}
                onClick={() => setKundaliSubTab('time')}
              >
                <Clock3 size={13} />
                Time Analysis
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={kundaliSubTab === 'backtest'}
                className={`seg-btn app-nav-btn${kundaliSubTab === 'backtest' ? ' is-active' : ''}`}
                onClick={() => setKundaliSubTab('backtest')}
              >
                <FlaskConical size={13} />
                Backtest Lab
              </button>
            </div>

            <div className="suite-active-bar">
              <span className="suite-active-pill" title="Same profile stays active across Kundali, Time Analysis & Backtest Lab">
                <UserCheck size={13} />
                <strong>{activeName}</strong>
                {chart && (
                  <span className="mono suite-active-meta">
                    {sign(chart.lagna.signIndex)}
                    {activeMoon ? ` / ${sign(activeMoon.signIndex)}` : ''}
                  </span>
                )}
              </span>

              {savedProfiles.length > 0 && (
                <select
                  aria-label="Active profile across Kundali, Time Analysis & Backtest Lab"
                  className="input input-sm suite-profile-select"
                  value={resolvedActiveProfileId}
                  onChange={(e) => handleSelectProfileById(e.target.value)}
                >
                  <option value="">Switch saved profile…</option>
                  {savedProfiles.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.displayName} — {sign(p.lagnaSign)} / {sign(p.moonSign)}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          {kundaliSubTab === 'time' ? (
            <main>
              <VedicGuruView
                activeChart={chart}
                savedProfiles={savedProfiles}
                selectedProfileId={resolvedActiveProfileId}
                onSelectProfile={handleSelectProfileById}
              />
            </main>
          ) : kundaliSubTab === 'backtest' ? (
            <main>
              <BacktestLabView
                activeChart={chart}
                activeProfileId={resolvedActiveProfileId}
                savedProfiles={savedProfiles}
                onSelectProfile={handleSelectProfileById}
                onSaveChart={handleSaveChartDirect}
              />
            </main>
          ) : (
            <main className="app-main">
              <aside className="sidebar no-print">
                <BirthForm
                  value={formInput}
                  onChange={handleFormChange}
                  onSubmit={handleSubmit}
                  onLoadSample={handleLoadSample}
                  error={activeError}
                />

                {saveNotice && (
                  <div className="save-notice" role="status">
                    <BookmarkCheck size={14} />
                    <span>{saveNotice}</span>
                  </div>
                )}

                {/* Saved Kundalis User List */}
                <div className="saved-list-card">
                  <div className="saved-list-head">
                    <div className="saved-list-title">
                      <Users size={14} />
                      <span>Saved Kundalis</span>
                    </div>
                    <span className="pada-chip">{savedProfiles.length}</span>
                  </div>

                  {savedProfiles.length === 0 ? (
                    <p className="saved-list-empty">
                      Click <strong>Generate Kundali</strong> to save charts here for quick reload across{' '}
                      <strong>Time Analysis</strong>, <strong>Backtest Lab</strong> &amp; <strong>Match Making</strong>.
                    </p>
                  ) : (
                    <div className="saved-list-items">
                      {savedProfiles.map((profile) => {
                        const isActive = profile.id === resolvedActiveProfileId;
                        return (
                          <div
                            key={profile.id}
                            className={`saved-item${isActive ? ' is-active' : ''}`}
                          >
                            <button
                              type="button"
                              className="saved-item-main"
                              onClick={() => handleSelectSaved(profile)}
                            >
                              <div className="saved-item-name">{profile.displayName}</div>
                              <div className="saved-item-meta mono">
                                {sign(profile.lagnaSign)} · {sign(profile.moonSign)} ({profile.date})
                              </div>
                            </button>
                            <button
                              type="button"
                              className="saved-item-del"
                              aria-label={`Remove ${profile.displayName}`}
                              title="Remove from saved list"
                              onClick={() => handleDeleteSaved(profile.id)}
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <p className="engine-note">
                  Calculations run locally in your browser using VSOP87/ELP2000 ephemeris
                  (<code>astronomy-engine</code>) with IAU precession, nutation in longitude,
                  and true obliquity of date.
                </p>
              </aside>

              <section className="results-pane">
                {chart ? (
                  <>
                    <ChartSummary chart={chart} />

                    <div className="chart-and-info">
                      <div className="chart-card">
                        <div className="chart-card-header">
                          <div>
                            <h3 className="section-title">
                              {division === 'D9' ? 'Navamsa Chart (D9)' : 'Lagna Chart (D1 Rashi)'}
                            </h3>
                            <p className="section-subtitle">
                              {division === 'D9'
                                ? `${navamsa ? sign(navamsa.chart.lagna.signIndex) : ''} Navamsa Lagna · Marriage, dharma & planetary strength`
                                : chartStyle === 'north'
                                ? 'North Indian diamond · Houses fixed counter-clockwise'
                                : 'South Indian square · Signs fixed clockwise'}
                            </p>
                          </div>

                          <div className="chart-toggles no-print">
                            <div className="segmented" role="radiogroup" aria-label="Chart division">
                              <button
                                type="button"
                                role="radio"
                                aria-checked={division === 'D1'}
                                className={`seg-btn${division === 'D1' ? ' is-active' : ''}`}
                                onClick={() => setDivision('D1')}
                              >
                                D1 Rashi
                              </button>
                              <button
                                type="button"
                                role="radio"
                                aria-checked={division === 'D9'}
                                className={`seg-btn${division === 'D9' ? ' is-active' : ''}`}
                                onClick={() => setDivision('D9')}
                              >
                                D9 Navamsa
                              </button>
                            </div>

                            <div
                              className="segmented"
                              role="radiogroup"
                              aria-label="Chart layout style"
                            >
                              <button
                                type="button"
                                role="radio"
                                aria-checked={chartStyle === 'north'}
                                className={`seg-btn${chartStyle === 'north' ? ' is-active' : ''}`}
                                onClick={() => setChartStyle('north')}
                              >
                                North Indian
                              </button>
                              <button
                                type="button"
                                role="radio"
                                aria-checked={chartStyle === 'south'}
                                className={`seg-btn${chartStyle === 'south' ? ' is-active' : ''}`}
                                onClick={() => setChartStyle('south')}
                              >
                                South Indian
                              </button>
                            </div>
                          </div>
                        </div>

                        {displayedChart && chartStyle === 'north' ? (
                          <NorthIndianChart
                            chart={displayedChart}
                            highlightedGraha={highlightedGraha}
                            onHighlightGraha={setHighlightedGraha}
                          />
                        ) : displayedChart ? (
                          <SouthIndianChart
                            chart={displayedChart}
                            highlightedGraha={highlightedGraha}
                            onHighlightGraha={setHighlightedGraha}
                          />
                        ) : null}

                        <div className="chart-footnote">
                          <span>Hover any planet in the chart or table to highlight it.</span>
                          <span className="mono">
                            LST {chart.localSiderealTimeDeg.toFixed(2)}° · ε {chart.obliquityDeg.toFixed(4)}°
                          </span>
                        </div>
                      </div>
                    </div>

                    <PlanetTable
                      chart={chart}
                      navamsa={navamsa ?? undefined}
                      highlightedGraha={highlightedGraha}
                      onHighlightGraha={setHighlightedGraha}
                    />

                    {dasha && (
                      <VimshottariDashaCard
                        timeline={dasha}
                        yearBasis={dashaYearBasis}
                        onChangeYearBasis={setDashaYearBasis}
                      />
                    )}

                    {natalDoshas && (
                      <DoshaReportPanel
                        title="Dosha Analysis & Remedies"
                        subtitle="15 classical checks · D-9 Navamsa protection, Vimshottari timing, Bhanga cancellations & remedies"
                        items={natalDoshas.all}
                        context="natal"
                        d9ProtectedCount={natalDoshas.d9ProtectedCount}
                        combustPlanets={natalDoshas.combustPlanets}
                        defaultExpandActive
                        showClearGrid
                      />
                    )}
                  </>
                ) : (
                  <div className="empty-state">
                    <p>Enter your birth details and click <strong>Generate Kundali</strong>.</p>
                  </div>
                )}
              </section>
            </main>
          )}
        </div>
      )}
    </div>
  );
}
export default App;
