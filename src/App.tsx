import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Clock3,
  FlaskConical,
  Languages,
  Orbit,
  Printer,
  Star,
  UserCheck,
} from 'lucide-react';
import { AYANAMSHA_OPTIONS } from './astro/constants';
import { computeVimshottariDasha } from './astro/dasha';
import type { DashaYearBasis } from './astro/dasha';
import { analyzeNatalDoshas } from './astro/doshas';
import { calculateKundali } from './astro/kundali';
import { formatProfileName } from './astro/naming';
import { computeNavamsaChart } from './astro/navamsa';
import vedicEmblem from './assets/vedic-kundali-emblem.svg';
import type { AyanamshaType, BirthInput, ChartStyle, GrahaId, KundaliChart } from './astro/types';
import { useDisplayLang } from './context/DisplayLangContext';
import { BacktestLabView } from './components/BacktestLabView';
import { ChartSummary } from './components/ChartSummary';
import { DashboardView } from './components/DashboardView';
import type { KundaliSubTab, WorkspaceApp } from './components/DashboardView';
import { DoshaLibraryView } from './components/DoshaLibraryView';
import { DoshaReportPanel } from './components/DoshaReportPanel';
import { MatchMakingView } from './components/MatchMakingView';
import { NorthIndianChart } from './components/NorthIndianChart';
import { PlanetTable } from './components/PlanetTable';
import { ProfilesView } from './components/ProfilesView';
import { SouthIndianChart } from './components/SouthIndianChart';
import { StarsPlanetsView } from './components/StarsPlanetsView';
import { TithiLookupView } from './components/TithiLookupView';
import { VedicGuruView } from './components/VedicGuruView';
import { VimshottariDashaCard } from './components/VimshottariDashaCard';
import {
  buildProfileSignature,
  deleteSavedProfile,
  loadSavedProfiles,
  profileToBirthInput,
  saveProfileFromChart,
  updateProfileById,
} from './data/savedProfiles';
import type { SavedProfile } from './data/savedProfiles';

const ACTIVE_PROFILE_STORAGE_KEY = 'vedicastro.activeProfileId.v1';

const TZ_DEFAULT_PLACE: Record<string, { placeLabel: string; latitude: number; longitude: number }> = {
  'Asia/Kolkata': { placeLabel: 'New Delhi, Delhi, India', latitude: 28.6139, longitude: 77.209 },
  'Asia/Calcutta': { placeLabel: 'New Delhi, Delhi, India', latitude: 28.6139, longitude: 77.209 },
  'Asia/Dubai': { placeLabel: 'Dubai, UAE', latitude: 25.2048, longitude: 55.2708 },
  'Asia/Singapore': { placeLabel: 'Singapore', latitude: 1.3521, longitude: 103.8198 },
  'Asia/Tokyo': { placeLabel: 'Tokyo, Japan', latitude: 35.6762, longitude: 139.6503 },
  'Europe/London': { placeLabel: 'London, United Kingdom', latitude: 51.5074, longitude: -0.1278 },
  'Europe/Paris': { placeLabel: 'Paris, France', latitude: 48.8566, longitude: 2.3522 },
  'Europe/Berlin': { placeLabel: 'Berlin, Germany', latitude: 52.52, longitude: 13.405 },
  'America/New_York': { placeLabel: 'New York, United States', latitude: 40.7128, longitude: -74.006 },
  'America/Chicago': { placeLabel: 'Chicago, United States', latitude: 41.8781, longitude: -87.6298 },
  'America/Los_Angeles': { placeLabel: 'Los Angeles, United States', latitude: 34.0522, longitude: -118.2437 },
  'Australia/Sydney': { placeLabel: 'Sydney, Australia', latitude: -33.8688, longitude: 151.2093 },
};

function buildCurrentMomentInput(coords?: { latitude: number; longitude: number }): BirthInput {
  const now = new Date();
  const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
  const detectedTz = (() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata';
    } catch {
      return 'Asia/Kolkata';
    }
  })();

  if (coords && Number.isFinite(coords.latitude) && Number.isFinite(coords.longitude)) {
    const latLabel = `${Math.abs(coords.latitude).toFixed(2)}°${coords.latitude >= 0 ? 'N' : 'S'}`;
    const lonLabel = `${Math.abs(coords.longitude).toFixed(2)}°${coords.longitude >= 0 ? 'E' : 'W'}`;
    return {
      name: 'Current Moment (Now)',
      date,
      time,
      placeLabel: `Current Location (${latLabel}, ${lonLabel})`,
      latitude: Number(coords.latitude.toFixed(4)),
      longitude: Number(coords.longitude.toFixed(4)),
      timezone: detectedTz,
      ayanamsha: 'lahiri',
      nodeType: 'mean',
    };
  }

  const fallback = TZ_DEFAULT_PLACE[detectedTz] ?? TZ_DEFAULT_PLACE['Asia/Kolkata'];
  return {
    name: 'Current Moment (Now)',
    date,
    time,
    placeLabel: `${fallback.placeLabel} (Local TZ)`,
    latitude: fallback.latitude,
    longitude: fallback.longitude,
    timezone: detectedTz,
    ayanamsha: 'lahiri',
    nodeType: 'mean',
  };
}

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
  return buildCurrentMomentInput();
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
  const [tithiInitialDate, setTithiInitialDate] = useState<string | undefined>(undefined);
  const [savedProfiles, setSavedProfiles] = useState<SavedProfile[]>(() => loadSavedProfiles());
  const [activeProfileId, setActiveProfileId] = useState<string>(() => {
    const initialProfiles = loadSavedProfiles();
    const storedId = loadInitialActiveId();
    return initialProfiles.some((p) => p.id === storedId) ? storedId : '';
  });
  const [submittedInput, setSubmittedInput] = useState<BirthInput>(() =>
    resolveInitialInput(loadSavedProfiles(), loadInitialActiveId())
  );
  const userTouchedProfileRef = useRef(false);
  const [chartStyle, setChartStyle] = useState<ChartStyle>('north');
  const [division, setDivision] = useState<'D1' | 'D9'>('D1');
  const [dashaYearBasis, setDashaYearBasis] = useState<DashaYearBasis>('gregorian');
  const [highlightedGraha, setHighlightedGraha] = useState<GrahaId | null>(null);

  // When no saved profile is selected, refine the default "Current Moment (Now)" chart
  // with the user's actual browser coordinates (never overwriting a saved/edited profile).
  useEffect(() => {
    if (activeProfileId || userTouchedProfileRef.current) return;
    if (typeof navigator === 'undefined' || !navigator.geolocation) return;
    let cancelled = false;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (cancelled || userTouchedProfileRef.current) return;
        const live = buildCurrentMomentInput({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        });
        setSubmittedInput((prev) => ({
          ...live,
          ayanamsha: prev.ayanamsha,
          nodeType: prev.nodeType,
        }));
      },
      () => {
        // Permission denied / unavailable — cleanly keep today/now + detected timezone fallback
      },
      { enableHighAccuracy: false, timeout: 6000, maximumAge: 300000 }
    );
    return () => {
      cancelled = true;
    };
  }, [activeProfileId]);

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
  const displayedChart = division === 'D9' && navamsa ? navamsa.chart : chart;

  // Keep matched saved profile ID derived if user enters identical details directly
  const resolvedActiveProfileId = useMemo(() => {
    if (activeProfileId && savedProfiles.some((p) => p.id === activeProfileId)) {
      return activeProfileId;
    }
    const sig = buildProfileSignature(submittedInput);
    return savedProfiles.find((p) => buildProfileSignature(p) === sig)?.id ?? '';
  }, [activeProfileId, savedProfiles, submittedInput]);

  function handleSelectSaved(profile: SavedProfile) {
    userTouchedProfileRef.current = true;
    const next = profileToBirthInput(profile, {
      ayanamsha: submittedInput.ayanamsha,
      nodeType: submittedInput.nodeType,
    });
    setSubmittedInput(next);
    setActiveProfileId(profile.id);
    persistActiveId(profile.id);
  }

  function handleSelectProfileById(profileId: string) {
    if (!profileId) {
      userTouchedProfileRef.current = true;
      const live = buildCurrentMomentInput();
      setActiveProfileId('');
      persistActiveId('');
      setSubmittedInput((prev) => ({ ...live, ayanamsha: prev.ayanamsha, nodeType: prev.nodeType }));
      return;
    }
    const match = savedProfiles.find((p) => p.id === profileId);
    if (match) handleSelectSaved(match);
  }

  function handleDeleteSaved(id: string) {
    const next = deleteSavedProfile(id);
    setSavedProfiles(next);
    if (activeProfileId === id) {
      const live = buildCurrentMomentInput();
      setActiveProfileId('');
      persistActiveId('');
      setSubmittedInput(live);
    }
  }

  function handleSaveChartDirect(chartToSave: KundaliChart) {
    const { profiles, saved, updated } = saveProfileFromChart(chartToSave);
    setSavedProfiles(profiles);
    return { saved, updated };
  }

  function handleCreateProfileAndOpenKundali(chartToSave: KundaliChart) {
    userTouchedProfileRef.current = true;
    const { profiles, saved, updated } = saveProfileFromChart(chartToSave);
    setSavedProfiles(profiles);
    setActiveProfileId(saved.id);
    persistActiveId(saved.id);
    setSubmittedInput(chartToSave.input);
    setActiveApp('kundali');
    setKundaliSubTab('chart');
    return { saved, updated };
  }

  function handleUpdateProfile(id: string, chartToSave: KundaliChart) {
    const { profiles, updated } = updateProfileById(id, chartToSave);
    setSavedProfiles(profiles);
    if (updated && activeProfileId === id) {
      const next = profileToBirthInput(updated, {
        ayanamsha: submittedInput.ayanamsha,
        nodeType: submittedInput.nodeType,
      });
      setSubmittedInput(next);
    }
    return updated;
  }

  function handleProfilesImported(profiles: SavedProfile[]) {
    setSavedProfiles(profiles);
  }

  function openKundaliSuite(subTab: KundaliSubTab = 'chart') {
    setActiveApp('kundali');
    setKundaliSubTab(subTab);
  }

  function openTithiLookup(dateStr?: string) {
    setTithiInitialDate(dateStr);
    setActiveApp('tithi');
  }

  const activeName = chart ? formatProfileName(chart.input.name) || 'Current Chart' : 'Current Chart';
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
            <img src={vedicEmblem} alt="" width="38" height="38" className="brand-emblem-img" />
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
                  : activeApp === 'tithi'
                  ? 'Tithi Lookup'
                  : activeApp === 'profiles'
                  ? 'Profiles'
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
            onOpenTithiLookup={() => openTithiLookup()}
            onOpenStarsPlanets={() => openKundaliSuite('stars')}
            onOpenProfiles={() => setActiveApp('profiles')}
            onSelectProfile={handleSelectProfileById}
          />
        </main>
      ) : activeApp === 'profiles' ? (
        /* PROFILE MANAGER (Dedicated Add/Edit/Delete/Backup page) */
        <main>
          <ProfilesView
            activeChart={chart}
            activeProfileId={resolvedActiveProfileId}
            savedProfiles={savedProfiles}
            onSaveProfile={handleCreateProfileAndOpenKundali}
            onUpdateProfile={handleUpdateProfile}
            onSelectProfile={handleSelectProfileById}
            onDeleteProfile={handleDeleteSaved}
            onProfilesImported={handleProfilesImported}
            createDefaultInput={() => buildCurrentMomentInput()}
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
      ) : activeApp === 'tithi' ? (
        /* TOOL 4: TITHI LOOKUP (Historical & Future Date Panchang) */
        <main>
          <TithiLookupView activeChart={chart} initialDate={tithiInitialDate} />
        </main>
      ) : (
        /* APP 1: KUNDALI SUITE (Kundali | Time Analysis | Backtest Lab | Stars & Planets with shared active selection) */
        <div className="suite-shell">
          <div className="suite-subnav no-print">
            <div className="segmented suite-tabs-segmented" role="tablist" aria-label="Kundali Suite views">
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
              <button
                type="button"
                role="tab"
                aria-selected={kundaliSubTab === 'stars'}
                className={`seg-btn app-nav-btn${kundaliSubTab === 'stars' ? ' is-active' : ''}`}
                onClick={() => setKundaliSubTab('stars')}
              >
                <Star size={13} />
                Stars &amp; Planets
              </button>
            </div>

            <div className="suite-active-bar">
              <span
                className="suite-active-pill"
                title="Same profile stays active across Kundali, Time Analysis, Backtest Lab & Stars & Planets"
              >
                <UserCheck size={13} />
                <strong>{activeName}</strong>
                {chart && (
                  <span className="mono suite-active-meta">
                    {sign(chart.lagna.signIndex)}
                    {activeMoon ? ` / ${sign(activeMoon.signIndex)}` : ''}
                  </span>
                )}
              </span>

              <select
                aria-label="Active profile across Kundali Suite"
                className="input input-sm suite-profile-select"
                value={resolvedActiveProfileId}
                onChange={(e) => handleSelectProfileById(e.target.value)}
              >
                <option value="">Current Moment (Now)</option>
                {savedProfiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.displayName} — {p.nakshatraName} ({sign(p.moonSign)})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {kundaliSubTab === 'time' ? (
            <main>
              <VedicGuruView
                activeChart={chart}
                onOpenTithiLookup={openTithiLookup}
              />
            </main>
          ) : kundaliSubTab === 'backtest' ? (
            <main>
              <BacktestLabView
                activeChart={chart}
                activeProfileId={resolvedActiveProfileId}
              />
            </main>
          ) : kundaliSubTab === 'stars' ? (
            <main>
              <StarsPlanetsView
                activeChart={chart}
                selectedProfileId={resolvedActiveProfileId}
              />
            </main>
          ) : (
            <main className="app-main-full">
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
                            <select
                              aria-label="Ayanamsha system"
                              className="input input-sm"
                              value={submittedInput.ayanamsha}
                              onChange={(e) =>
                                setSubmittedInput((prev) => ({
                                  ...prev,
                                  ayanamsha: e.target.value as AyanamshaType,
                                }))
                              }
                            >
                              {AYANAMSHA_OPTIONS.map((opt) => (
                                <option key={opt.id} value={opt.id}>
                                  {opt.shortLabel}
                                </option>
                              ))}
                            </select>

                            <div className="segmented" role="radiogroup" aria-label="Lunar node type">
                              <button
                                type="button"
                                role="radio"
                                aria-checked={submittedInput.nodeType === 'mean'}
                                className={`seg-btn${submittedInput.nodeType === 'mean' ? ' is-active' : ''}`}
                                onClick={() =>
                                  setSubmittedInput((prev) => ({ ...prev, nodeType: 'mean' }))
                                }
                              >
                                Mean
                              </button>
                              <button
                                type="button"
                                role="radio"
                                aria-checked={submittedInput.nodeType === 'true'}
                                className={`seg-btn${submittedInput.nodeType === 'true' ? ' is-active' : ''}`}
                                onClick={() =>
                                  setSubmittedInput((prev) => ({ ...prev, nodeType: 'true' }))
                                }
                              >
                                True
                              </button>
                            </div>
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
                    <p>Open <strong>Profiles</strong> from the Dashboard to add a profile and view its Kundali.</p>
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
