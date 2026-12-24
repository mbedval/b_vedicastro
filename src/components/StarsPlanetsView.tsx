import { useEffect, useMemo, useState } from 'react';
import {
  Clock,
  Orbit,
  Sparkles,
  Star,
  UserCheck,
} from 'lucide-react';
import { GRAHA_ORDER } from '../astro/constants';
import { formatProfileName } from '../astro/naming';
import vedicLotus from '../assets/vedic-panchang-lotus.svg';
import {
  computeNakshatraStudy,
  computePersonalPlanetProfile,
  computePersonalStarPractice,
  computePlanetStudy,
  GRAHA_CATALOG,
  NAKSHATRA_CATALOG,
} from '../astro/starPlanetExplorer';
import type { ExplorerLocation } from '../astro/starPlanetExplorer';
import type { GrahaId, KundaliChart } from '../astro/types';
import { useDisplayLang } from '../context/DisplayLangContext';

interface StarsPlanetsViewProps {
  activeChart: KundaliChart | null;
  selectedProfileId: string;
}

const FALLBACK_LOC: ExplorerLocation = {
  placeLabel: 'New Delhi, Delhi, India',
  latitude: 28.6139,
  longitude: 77.209,
  timezone: 'Asia/Kolkata',
  ayanamsha: 'lahiri',
  nodeType: 'mean',
};

function getTodayStr(): string {
  const n = new Date();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`;
}

function dignityBadgeCls(dignity: string): string {
  if (dignity === 'Exalted' || dignity === 'Own Sign' || dignity === 'Moolatrikona') {
    return 'badge badge-exalted';
  }
  if (dignity === 'Debilitated') return 'badge badge-debilitated';
  return 'badge badge-own';
}

export function StarsPlanetsView({
  activeChart,
  selectedProfileId,
}: StarsPlanetsViewProps) {
  const { planet, sign } = useDisplayLang();
  const [mode, setMode] = useState<'stars' | 'planets'>('stars');

  // Always default to the selected user's Janma Nakshatra (and update when switching users!)
  const userJanmaNakIdx = activeChart?.planets.find((p) => p.id === 'Moon')?.nakshatraIndex ?? 0;
  const [selectedNakIdx, setSelectedNakIdx] = useState<number>(userJanmaNakIdx);
  const [selectedOccIdx, setSelectedOccIdx] = useState<number>(0);
  const [selectedPlanet, setSelectedPlanet] = useState<GrahaId>('Jupiter');

  useEffect(() => {
    setSelectedNakIdx(userJanmaNakIdx);
    setSelectedOccIdx(0);
  }, [selectedProfileId, userJanmaNakIdx]);

  // Location, timezone, ayanamsha & node type automatically come from the selected user!
  const location: ExplorerLocation = useMemo(() => {
    if (activeChart) {
      return {
        placeLabel: activeChart.input.placeLabel,
        latitude: activeChart.input.latitude,
        longitude: activeChart.input.longitude,
        timezone: activeChart.input.timezone,
        ayanamsha: activeChart.input.ayanamsha,
        nodeType: activeChart.input.nodeType,
      };
    }
    return FALLBACK_LOC;
  }, [activeChart]);

  const todayStr = getTodayStr();
  const personName = activeChart ? formatProfileName(activeChart.input.name) || 'Active Chart' : 'Active Chart';

  const starReport = useMemo(() => {
    if (mode !== 'stars') return null;
    try {
      return computeNakshatraStudy(selectedNakIdx, todayStr, location, {
        count: 6,
        activeChart,
      });
    } catch {
      return null;
    }
  }, [mode, selectedNakIdx, todayStr, location, activeChart]);

  const activeOccurrence =
    starReport?.occurrences[selectedOccIdx] ?? starReport?.occurrences[0] ?? null;

  const starPractice = useMemo(() => {
    if (!activeChart || !starReport) return null;
    return computePersonalStarPractice(activeChart, starReport, activeOccurrence);
  }, [activeChart, starReport, activeOccurrence]);

  const planetReport = useMemo(() => {
    if (mode !== 'planets') return null;
    try {
      return computePlanetStudy(selectedPlanet, location, { activeChart });
    } catch {
      return null;
    }
  }, [mode, selectedPlanet, location, activeChart]);

  const planetProfile = useMemo(() => {
    if (!activeChart || !planetReport) return null;
    return computePersonalPlanetProfile(activeChart, planetReport);
  }, [activeChart, planetReport]);

  if (!activeChart) {
    return (
      <div className="empty-state">
        <p>
          Select or generate a Kundali first to research personalized{' '}
          <strong>Stars &amp; Planets</strong> timings and suggested practices.
        </p>
      </div>
    );
  }

  return (
    <div className="sp-page">
      {/* Shared Header — Mode Switcher (Profile selection lives in the shared Kundali Suite bar above) */}
      <div className="summary-strip vedic-ornament-header">
        <img src={vedicLotus} alt="" aria-hidden="true" className="header-lotus-art no-print" />
        <div className="guru-top-row">
          <div>
            <div className="guru-eyebrow">
              <Star size={14} />
              <span>Personalized Nakshatra &amp; Graha Research</span>
            </div>
            <h2 className="chart-person-name">
              Stars &amp; Planets — {personName}
            </h2>
            <p className="chart-meta-line">
              Janma Star: <strong>{activeChart.planets.find((p) => p.id === 'Moon')?.nakshatraName}</strong> ·
              Moon Sign: <strong>{sign(activeChart.planets.find((p) => p.id === 'Moon')!.signIndex)}</strong> ·
              Lagna: <strong>{sign(activeChart.lagna.signIndex)}</strong> ·
              All timings automatically computed for <strong>{personName}</strong>&apos;s timezone ({location.timezone}).
            </p>
          </div>
        </div>

        <div className="guru-toolbar no-print">
          <div className="segmented" role="tablist" aria-label="Research mode">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'stars'}
              className={`seg-btn app-nav-btn${mode === 'stars' ? ' is-active' : ''}`}
              onClick={() => setMode('stars')}
            >
              <Star size={13} /> Stars (Nakshatra)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'planets'}
              className={`seg-btn app-nav-btn${mode === 'planets' ? ' is-active' : ''}`}
              onClick={() => setMode('planets')}
            >
              <Orbit size={13} /> Planets (Graha)
            </button>
          </div>
        </div>
      </div>

      {/* ============================ STARS MODE ============================ */}
      {mode === 'stars' && (
        <div className="sp-section">
          {/* Star Picker Bar (no date/location inputs) */}
          <div className="table-card sp-picker-card no-print">
            <div className="sp-field">
              <label htmlFor="star-select" className="field-label-sm">
                Research Star (Nakshatra) for {personName}
              </label>
              <select
                id="star-select"
                className="input input-sm"
                value={selectedNakIdx}
                onChange={(e) => {
                  setSelectedNakIdx(Number(e.target.value));
                  setSelectedOccIdx(0);
                }}
              >
                {NAKSHATRA_CATALOG.map((nk) => {
                  const natalMoon = activeChart.planets.find((p) => p.id === 'Moon')!;
                  const isJanma = natalMoon.nakshatraIndex === nk.index;
                  const relTara = ((nk.index - natalMoon.nakshatraIndex + 27) % 27) % 9;
                  const taraNames = ['Janma', 'Sampat', 'Vipat', 'Kshema', 'Pratyari', 'Sadhaka', 'Naidhana', 'Mitra', 'Parama Mitra'];
                  return (
                    <option key={nk.index} value={nk.index}>
                      {nk.index + 1}. {nk.name} ({nk.sanskrit}) — {taraNames[relTara]} Tara · Lord {planet(nk.lord)}
                      {isJanma ? ' ★ Your Janma Star' : ''}
                    </option>
                  );
                })}
              </select>
            </div>
          </div>

          {starReport && (
            <>
              {/* Dedicated Selected Profile Highlight Card (Star Mode) */}
              {starReport.personalRelation && starPractice && (
                <div
                  className={`table-card sp-highlight-card ${
                    starReport.personalRelation.isJanmaStar
                      ? 'sp-hl-good'
                      : starReport.personalRelation.tara.quality === 'auspicious'
                      ? 'sp-hl-good'
                      : starReport.personalRelation.tara.quality === 'caution'
                      ? 'sp-hl-caution'
                      : 'sp-hl-mixed'
                  }`}
                >
                  <div className="sp-hl-head">
                    <div className="sp-hl-title">
                      <UserCheck size={16} />
                      <span>Profile Highlight — {personName} × {starReport.meta.name}</span>
                    </div>
                    <div className="tithi-title-badges" style={{ marginBottom: 0 }}>
                      {starReport.personalRelation.isJanmaStar && (
                        <span className="badge badge-exalted">★ Janma Star</span>
                      )}
                      <span
                        className={`badge ${
                          starReport.personalRelation.tara.quality === 'auspicious'
                            ? 'badge-exalted'
                            : starReport.personalRelation.tara.quality === 'caution'
                            ? 'badge-debilitated'
                            : 'badge-own'
                        }`}
                      >
                        {starReport.personalRelation.tara.name} Tara
                      </span>
                      <span
                        className={`badge ${
                          starPractice.starLordRelation === 'friend'
                            ? 'badge-exalted'
                            : starPractice.starLordRelation === 'enemy'
                            ? 'badge-debilitated'
                            : 'badge-own'
                        }`}
                      >
                        {starPractice.starLordRelationLabel}
                      </span>
                      {starPractice.starLordDashaTag && (
                        <span className="pada-chip tara-active-chip">
                          Active {starPractice.starLordDashaTag} Lord
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="sp-hl-grid">
                    <div className="sp-hl-stat">
                      <span className="stat-label">Navatara Effect</span>
                      <strong>{starReport.personalRelation.tara.meaning}</strong>
                    </div>
                    <div className="sp-hl-stat">
                      <span className="stat-label">Distance from Birth Star</span>
                      <strong className="mono">
                        {starReport.personalRelation.isJanmaStar
                          ? `Same Star (${activeChart.planets.find((p) => p.id === 'Moon')!.nakshatraName})`
                          : `${((starReport.meta.index - activeChart.planets.find((p) => p.id === 'Moon')!.nakshatraIndex + 27) % 27) + 1} of 27 from ${activeChart.planets.find((p) => p.id === 'Moon')!.nakshatraName}`}
                      </strong>
                    </div>
                    <div className="sp-hl-stat">
                      <span className="stat-label">Best Window ({activeOccurrence?.startDateStr ?? 'Next'})</span>
                      <strong className="mono">
                        {starPractice.bestOverlapWindows[0] ?? 'Check slots below'}
                      </strong>
                    </div>
                    <div className="sp-hl-stat">
                      <span className="stat-label">Avoid Window</span>
                      <strong className="mono">
                        {starPractice.avoidOverlapWindows[0] ?? 'None overlapping'}
                      </strong>
                    </div>
                  </div>
                </div>
              )}

              {/* Rich Star Profile Card */}
              <div className="table-card sp-profile-card">
                <div className="table-header-row">
                  <div>
                    <div className="tithi-title-badges">
                      <span className="pada-chip mono">#{starReport.meta.index + 1} / 27</span>
                      <span className="badge badge-own">{starReport.meta.nature}</span>
                      <span className="pada-chip">{starReport.meta.gana} Gana</span>
                      <span className="pada-chip">{starReport.meta.element}</span>
                      {starReport.personalRelation?.isJanmaStar && (
                        <span className="badge badge-exalted">
                          <UserCheck size={11} style={{ marginRight: 3 }} />
                          Janma Star ({personName})
                        </span>
                      )}
                      {starPractice?.starLordDashaTag && (
                        <span className="pada-chip tara-active-chip">
                          Active {starPractice.starLordDashaTag} Lord
                        </span>
                      )}
                    </div>
                    <h3 className="tithi-big-title">
                      {starReport.meta.name}{' '}
                      <span className="tithi-sanskrit-title">({starReport.meta.sanskrit})</span>
                    </h3>
                    <p className="chart-meta-line">{starReport.meta.meaning}</p>
                  </div>
                </div>

                <div className="summary-stats">
                  <div className="stat-box">
                    <span className="stat-label">Ruling Lord</span>
                    <span className="stat-value">{planet(starReport.meta.lord)}</span>
                    <span className="stat-detail">
                      {starPractice?.starLordRelationLabel ?? 'Vimshottari ruler'}
                    </span>
                  </div>
                  <div className="stat-box">
                    <span className="stat-label">Presiding Deity</span>
                    <span className="stat-value">{starReport.meta.deity}</span>
                    <span className="stat-detail">Symbol: {starReport.meta.symbol}</span>
                  </div>
                  <div className="stat-box">
                    <span className="stat-label">Zodiac Span</span>
                    <span className="stat-value mono sp-span-val">{starReport.meta.zodiacSpan}</span>
                    <span className="stat-detail">Sidereal (13°20′ arc)</span>
                  </div>
                  {starReport.personalRelation && (
                    <div className="stat-box">
                      <span className="stat-label">{personName}&apos;s Navatara</span>
                      <span className="stat-value">{starReport.personalRelation.tara.name} Tara</span>
                      <span className="stat-detail">{starReport.personalRelation.tara.meaning}</span>
                    </div>
                  )}
                </div>

                {/* Personalized Suggested Practice based on calculated period */}
                {starPractice && (
                  <div className="sp-practice-box">
                    <div className="sp-practice-head">
                      <Sparkles size={15} />
                      <span>Suggested Practice for {personName} ({starReport.meta.name}{activeOccurrence ? ` · ${activeOccurrence.startDateStr}` : ''})</span>
                    </div>
                    <p className="sp-practice-headline">{starPractice.practiceHeadline}</p>
                    <ul className="dosha-kb-list">
                      {starPractice.recommendedSteps.map((step, i) => (
                        <li key={i}>{step}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="dosha-kb-grid">
                  <div className="verdict-callout verdict-cancelled">
                    <div className="verdict-callout-head">
                      <Sparkles size={15} />
                      <span className="verdict-callout-title">Traditionally Best For</span>
                    </div>
                    <p className="dosha-detail">{starReport.meta.bestFor}</p>
                  </div>
                  <div className="verdict-callout verdict-active">
                    <div className="verdict-callout-head">
                      <Clock size={15} />
                      <span className="verdict-callout-title">Traditionally Avoid / Caution</span>
                    </div>
                    <p className="dosha-detail">{starReport.meta.avoidFor}</p>
                  </div>
                </div>
              </div>

              {/* Exact Star Running Periods Table */}
              <div className="table-card">
                <div className="table-header-row">
                  <div>
                    <h3 className="section-title">
                      {starReport.meta.name} Running Periods ({location.timezone})
                    </h3>
                    <p className="section-subtitle">
                      Upcoming &amp; currently active Moon periods · Click any row to update {personName}&apos;s suggested practice, Padas &amp; day time slots
                    </p>
                  </div>
                </div>

                <div className="table-scroll">
                  <table className="planet-table">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Status</th>
                        <th>Start Date &amp; Time</th>
                        <th>End Date &amp; Time</th>
                        <th>Duration</th>
                        <th>Day / Sun</th>
                      </tr>
                    </thead>
                    <tbody>
                      {starReport.occurrences.map((occ, idx) => {
                        const isSel = idx === selectedOccIdx;
                        return (
                          <tr
                            key={occ.startLocal}
                            className={`planet-row clickable-row${isSel ? ' is-highlighted' : ''}`}
                            onClick={() => setSelectedOccIdx(idx)}
                          >
                            <td className="mono">{occ.index}</td>
                            <td>
                              <span
                                className={`badge ${
                                  occ.status === 'running'
                                    ? 'badge-exalted'
                                    : occ.status === 'upcoming'
                                    ? 'badge-own'
                                    : 'badge-debilitated'
                                }`}
                              >
                                {occ.status === 'running'
                                  ? 'Running Now'
                                  : occ.status === 'upcoming'
                                  ? 'Upcoming'
                                  : 'Past'}
                              </span>
                            </td>
                            <td className="mono"><strong>{occ.startLocal}</strong></td>
                            <td className="mono"><strong>{occ.endLocal}</strong></td>
                            <td className="mono">{occ.durationLabel}</td>
                            <td>
                              <div>{occ.weekdayName}</div>
                              <div className="graha-sanskrit mono">
                                {occ.sunriseLocal} / {occ.sunsetLocal}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Selected Occurrence: 4 Pada Transitions + Favorable/Unfavorable Time Slots */}
              {activeOccurrence && (
                <>
                  <div className="table-card">
                    <div className="table-header-row">
                      <div>
                        <h3 className="section-title">
                          4 Pada (Navamsa) Transitions — {starReport.meta.name} ({activeOccurrence.startDateStr})
                        </h3>
                        <p className="section-subtitle">
                          Each Nakshatra divides into 4 equal 3°20′ quarters linked to D9 Navamsa signs
                        </p>
                      </div>
                    </div>

                    <div className="table-scroll">
                      <table className="planet-table">
                        <thead>
                          <tr>
                            <th>Pada</th>
                            <th>Navamsa Sign (D9)</th>
                            <th>Start Time</th>
                            <th>End Time</th>
                          </tr>
                        </thead>
                        <tbody>
                          {activeOccurrence.padas.map((pd) => (
                            <tr key={pd.pada} className="planet-row">
                              <td><span className="pada-chip mono">Pada {pd.pada}</span></td>
                              <td><strong>{sign(pd.navamsaSign)}</strong></td>
                              <td className="mono">{pd.startLocal}</td>
                              <td className="mono">{pd.endLocal}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className="table-card">
                    <div className="table-header-row">
                      <div>
                        <h3 className="section-title">
                          Favorable &amp; Unfavorable Time Slots — {activeOccurrence.startDateStr} ({activeOccurrence.weekdayName})
                        </h3>
                        <p className="section-subtitle">
                          Brahma Muhurta, Abhijit Muhurta, 8 Daytime Choghadiya slots, Rahu Kaal, Yamaganda &amp; Gulika Kaal
                        </p>
                      </div>
                    </div>

                    <div className="table-scroll">
                      <table className="planet-table">
                        <thead>
                          <tr>
                            <th>Time Slot</th>
                            <th>Window ({location.timezone})</th>
                            <th>Quality</th>
                            <th>Star Active?</th>
                            <th>Guidance</th>
                          </tr>
                        </thead>
                        <tbody>
                          {activeOccurrence.daySlots.map((slot, i) => (
                            <tr key={`${slot.label}-${i}`} className="planet-row">
                              <td><strong>{slot.label}</strong></td>
                              <td className="mono">
                                <strong>{slot.startLocal} – {slot.endLocal}</strong>
                              </td>
                              <td>
                                <span
                                  className={`badge ${
                                    slot.tone === 'favorable'
                                      ? 'badge-exalted'
                                      : slot.tone === 'neutral'
                                      ? 'badge-own'
                                      : 'badge-debilitated'
                                  }`}
                                >
                                  {slot.tone === 'favorable'
                                    ? 'Favorable'
                                    : slot.tone === 'neutral'
                                    ? 'Neutral'
                                    : 'Unfavorable'}
                                </span>
                              </td>
                              <td>
                                {slot.overlapsStar ? (
                                  <span className="pada-chip tara-active-chip">Inside {starReport.meta.name}</span>
                                ) : (
                                  <span className="muted-cell">Outside</span>
                                )}
                              </td>
                              <td className="reason-cell">{slot.note}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              )}
            </>
          )}
        </div>
      )}

      {/* =========================== PLANETS MODE =========================== */}
      {mode === 'planets' && (
        <div className="sp-section">
          {/* Planet Selector Pills */}
          <div className="table-card sp-picker-card no-print">
            <div className="sp-planet-pills" role="tablist" aria-label="Choose planet">
              {GRAHA_ORDER.map((id) => {
                const gm = GRAHA_CATALOG[id];
                const isActive = selectedPlanet === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={`bt-profile-pill sp-planet-pill${isActive ? ' is-active' : ''}`}
                    onClick={() => setSelectedPlanet(id)}
                  >
                    <span className="bt-pill-name" style={{ color: gm.color }}>
                      {gm.symbol} {planet(id)}
                    </span>
                    <span className="bt-pill-meta">{gm.avgTransitLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {planetReport && (
            <>
              {/* Dedicated Selected Profile Highlight Card (Planet Mode) */}
              {planetProfile && (
                <div
                  className={`table-card sp-highlight-card ${
                    planetReport.timeline[0]?.personalGochar?.polarity === 'benefic'
                      ? 'sp-hl-good'
                      : planetReport.timeline[0]?.personalGochar?.polarity === 'challenging'
                      ? 'sp-hl-caution'
                      : 'sp-hl-mixed'
                  }`}
                >
                  <div className="sp-hl-head">
                    <div className="sp-hl-title">
                      <UserCheck size={16} />
                      <span>Profile Highlight — {personName} × {planet(planetReport.meta.id)}</span>
                    </div>
                    <div className="tithi-title-badges" style={{ marginBottom: 0 }}>
                      {planetReport.current.gocharLabel && (
                        <span
                          className={`badge ${
                            planetReport.timeline[0]?.personalGochar?.polarity === 'benefic'
                              ? 'badge-exalted'
                              : planetReport.timeline[0]?.personalGochar?.polarity === 'challenging'
                              ? 'badge-debilitated'
                              : 'badge-own'
                          }`}
                        >
                          {planetReport.current.gocharLabel}
                        </span>
                      )}
                      <span
                        className={`badge ${
                          planetProfile.relationToJanmaLord === 'friend'
                            ? 'badge-exalted'
                            : planetProfile.relationToJanmaLord === 'enemy'
                            ? 'badge-debilitated'
                            : 'badge-own'
                        }`}
                      >
                        {planetProfile.relationLabel}
                      </span>
                      {planetProfile.dashaTag && (
                        <span className="pada-chip tara-active-chip">
                          Active {planetProfile.dashaTag} Lord
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="sp-hl-grid">
                    <div className="sp-hl-stat">
                      <span className="stat-label">Natal Placement</span>
                      <strong>
                        {sign(planetProfile.natalSignName)} · H{planetProfile.natalHouse} ({planetProfile.natalDignity})
                      </strong>
                    </div>
                    <div className="sp-hl-stat">
                      <span className="stat-label">Houses Ruled (Lagna)</span>
                      <strong className="mono">
                        {planetProfile.housesRuled.length > 0
                          ? `H${planetProfile.housesRuled.join(' & H')}`
                          : 'Chaya Graha (Node)'}
                      </strong>
                    </div>
                    <div className="sp-hl-stat">
                      <span className="stat-label">Current Gochar</span>
                      <strong className="mono">
                        H{planetReport.current.houseFromMoon} Moon / H{planetReport.current.houseFromLagna} Lagna
                      </strong>
                    </div>
                    <div className="sp-hl-stat">
                      <span className="stat-label">Next Sign Move</span>
                      <strong className="mono">
                        {planetReport.timeline[1]
                          ? `${sign(planetReport.timeline[1].signIndex)} (${planetReport.timeline[1].startLocal.slice(0, 10)})`
                          : 'Beyond scan window'}
                      </strong>
                    </div>
                  </div>
                </div>
              )}

              {/* Current Planet Status & Personal Profile Card */}
              <div className="table-card sp-profile-card">
                <div className="table-header-row">
                  <div>
                    <div className="tithi-title-badges">
                      <span className={dignityBadgeCls(planetReport.current.dignity)}>
                        {planetReport.current.dignity}
                      </span>
                      <span className={`badge ${planetReport.current.isRetrograde ? 'badge-combust' : 'badge-exalted'}`}>
                        {planetReport.current.isRetrograde ? 'Retrograde (Vakri)' : 'Direct (Margi)'}
                      </span>
                      {planetReport.current.isCombust && (
                        <span className="badge badge-debilitated">Combust (Ast)</span>
                      )}
                      {planetReport.current.gocharLabel && (
                        <span className="pada-chip tara-active-chip">
                          {planetReport.current.gocharLabel}
                        </span>
                      )}
                      {planetProfile?.dashaTag && (
                        <span className="badge badge-exalted">
                          Active {planetProfile.dashaTag} Lord
                        </span>
                      )}
                    </div>
                    <h3 className="tithi-big-title">
                      <span style={{ color: planetReport.meta.color, marginRight: 6 }}>
                        {planetReport.meta.symbol}
                      </span>
                      {planet(planetReport.meta.id)}{' '}
                      <span className="tithi-sanskrit-title">({planetReport.meta.sanskritName})</span>
                    </h3>
                    <p className="chart-meta-line">{planetReport.nextMoveSummary}</p>
                  </div>
                </div>

                <div className="summary-stats">
                  <div className="stat-box">
                    <span className="stat-label">Current Transit</span>
                    <span className="stat-value">{sign(planetReport.current.signIndex)}</span>
                    <span className="stat-detail mono">{planetReport.current.degreeFormatted} · {planetReport.current.speedDegPerDay}°/day</span>
                  </div>
                  <div className="stat-box">
                    <span className="stat-label">Current Nakshatra</span>
                    <span className="stat-value">{planetReport.current.nakshatraName} P{planetReport.current.pada}</span>
                    <span className="stat-detail">Lord: {planet(planetReport.current.nakshatraLord)}</span>
                  </div>
                  {planetProfile && (
                    <>
                      <div className="stat-box">
                        <span className="stat-label">{personName}&apos;s Natal</span>
                        <span className="stat-value">
                          {sign(planetProfile.natalSignName)} (H{planetProfile.natalHouse})
                        </span>
                        <span className="stat-detail">
                          {planetProfile.natalDignity} · {planetProfile.natalNakshatra}
                        </span>
                      </div>
                      <div className="stat-box">
                        <span className="stat-label">Relation to Janma Lord</span>
                        <span className="stat-value">{planetProfile.relationLabel}</span>
                        <span className="stat-detail">
                          {planetProfile.housesRuled.length > 0
                            ? `Rules H${planetProfile.housesRuled.join(' & H')} from Lagna`
                            : 'Chaya Graha (Node)'}
                        </span>
                      </div>
                    </>
                  )}
                  {planetReport.current.houseFromMoon !== null && (
                    <div className="stat-box">
                      <span className="stat-label">Gochar Position</span>
                      <span className="stat-value mono">
                        H{planetReport.current.houseFromMoon} Moon / H{planetReport.current.houseFromLagna} Lagna
                      </span>
                      <span className="stat-detail">Ruled day: {planetReport.meta.dayRuled}</span>
                    </div>
                  )}
                </div>

                {/* Personalized Transit Practice Box */}
                {planetProfile && (
                  <div className="sp-practice-box">
                    <div className="sp-practice-head">
                      <Sparkles size={15} />
                      <span>Suggested {planet(planetReport.meta.id)} Practice for {personName}</span>
                    </div>
                    <p className="sp-practice-headline">{planetProfile.suggestedPractice}</p>
                    <ul className="dosha-kb-list">
                      <li><strong>Best Day:</strong> {planetProfile.weekday} · <strong>Mantra:</strong> <span className="mono">{planetProfile.mantra}</span></li>
                      <li><strong>Traditional Daan:</strong> {planetProfile.daan}</li>
                      <li><strong>Significations (Karakatwa):</strong> {planetReport.meta.karakatwa}</li>
                    </ul>
                  </div>
                )}
              </div>

              {/* Start Time → End Time Sign Transit Timeline Table */}
              <div className="table-card">
                <div className="table-header-row">
                  <div>
                    <h3 className="section-title">
                      {planet(planetReport.meta.id)} Zodiac Transit Timeline for {personName}
                    </h3>
                    <p className="section-subtitle">
                      Start Date/Time &amp; End Date/Time table showing current sign and upcoming moves
                      (as of <span className="mono">{planetReport.asOfLocal}</span> · {location.timezone})
                    </p>
                  </div>
                </div>

                <div className="table-scroll">
                  <table className="planet-table">
                    <thead>
                      <tr>
                        <th>Status</th>
                        <th>Zodiac Sign (Rashi)</th>
                        <th>Start Date &amp; Time</th>
                        <th>End Date &amp; Time</th>
                        <th>Duration</th>
                        <th>Motion</th>
                        <th>Dignity</th>
                        <th>Personal Gochar</th>
                        <th>Astrological Note</th>
                      </tr>
                    </thead>
                    <tbody>
                      {planetReport.timeline.map((row) => (
                        <tr
                          key={`${row.signIndex}-${row.startLocal}`}
                          className={`planet-row${row.status === 'current' ? ' is-highlighted' : ''}`}
                        >
                          <td>
                            <span className={`badge ${row.status === 'current' ? 'badge-exalted' : 'badge-own'}`}>
                              {row.status === 'current' ? 'Current' : 'Upcoming'}
                            </span>
                          </td>
                          <td>
                            <strong>{sign(row.signIndex)}</strong>
                            <div className="graha-sanskrit">Lord: {planet(row.signLord)}</div>
                          </td>
                          <td className="mono"><strong>{row.startLocal}</strong></td>
                          <td className="mono"><strong>{row.endLocal}</strong></td>
                          <td className="mono">{row.durationLabel}</td>
                          <td>
                            <span className={`pada-chip${row.entryMotion === 'Retrograde' ? ' tara-active-chip' : ''}`}>
                              {row.entryMotion}
                            </span>
                          </td>
                          <td>
                            <span className={dignityBadgeCls(row.dignity)}>{row.dignity}</span>
                          </td>
                          <td>
                            {row.personalGochar ? (
                              <div>
                                <span
                                  className={`badge ${
                                    row.personalGochar.polarity === 'benefic'
                                      ? 'badge-exalted'
                                      : row.personalGochar.polarity === 'challenging'
                                      ? 'badge-debilitated'
                                      : 'badge-own'
                                  }`}
                                >
                                  H{row.personalGochar.houseFromMoon} Moon
                                </span>
                                <div className="graha-sanskrit">
                                  H{row.personalGochar.houseFromLagna} Lagna · {row.personalGochar.label}
                                </div>
                              </div>
                            ) : '—'}
                          </td>
                          <td className="reason-cell">{row.note}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <p className="dosha-disclaimer">
                  Exact ingress timings are calculated locally using VSOP87/ELP2000 ephemeris minus
                  {location.ayanamsha.toUpperCase()} ayanamsha ({location.nodeType === 'true' ? 'True' : 'Mean'} nodes).
                  Retrograde planets can temporarily re-enter a previous sign — every crossing appears as its own row.
                </p>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
