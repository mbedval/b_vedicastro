import {
  ArrowRight,
  BookOpen,
  Clock3,
  FlaskConical,
  HeartHandshake,
  History,
  Orbit,
  Star,
  UserCheck,
  Users,
} from 'lucide-react';
import { formatProfileName } from '../astro/naming';
import type { KundaliChart } from '../astro/types';
import type { SavedProfile } from '../data/savedProfiles';
import { useDisplayLang } from '../context/DisplayLangContext';
import vedicBanner from '../assets/vedic-mandala-banner.svg';

export type WorkspaceApp = 'dashboard' | 'kundali' | 'match' | 'library' | 'tithi' | 'profiles';
export type KundaliSubTab = 'chart' | 'time' | 'backtest' | 'stars';

interface DashboardViewProps {
  activeChart: KundaliChart | null;
  savedProfiles: SavedProfile[];
  onOpenKundaliSuite: (subTab?: KundaliSubTab) => void;
  onOpenMatchMaking: () => void;
  onOpenDoshaLibrary: () => void;
  onOpenTithiLookup: () => void;
  onOpenStarsPlanets: () => void;
  onOpenProfiles: () => void;
  onSelectProfile: (profileId: string) => void;
}

export function DashboardView({
  activeChart,
  savedProfiles,
  onOpenKundaliSuite,
  onOpenMatchMaking,
  onOpenDoshaLibrary,
  onOpenTithiLookup,
  onOpenStarsPlanets,
  onOpenProfiles,
  onSelectProfile,
}: DashboardViewProps) {
  const { sign } = useDisplayLang();
  const activeName = activeChart ? formatProfileName(activeChart.input.name) || 'Current Chart' : 'Current Chart';
  const activeMoon = activeChart?.planets.find((p) => p.id === 'Moon');

  return (
    <div className="hub-page">
      {/* Welcome / Active Chart Context Strip with Original Vedic Mandala Artwork */}
      <div className="summary-strip hub-hero vedic-banner-hero">
        <img src={vedicBanner} alt="" aria-hidden="true" className="hub-banner-art no-print" />
        <div className="hub-hero-copy">
          <div className="guru-eyebrow">
            <Orbit size={14} />
            <span>Sidereal Jyotish Workspace</span>
          </div>
          <h2 className="chart-person-name hub-title">VedicAstro Dashboard</h2>
          <p className="chart-meta-line">
            Choose one of the modules below. Your selected profile stays synchronized across{' '}
            <strong>Kundali</strong>, <strong>Time Analysis</strong>, <strong>Backtest Lab</strong>, and{' '}
            <strong>Stars &amp; Planets</strong>.
          </p>
        </div>

        {activeChart && (
          <div className="hub-active-card">
            <div className="hub-active-head">
              <UserCheck size={14} />
              <span>Active Profile</span>
            </div>
            <div className="hub-active-name">{activeName}</div>
            <div className="hub-active-meta mono">
              {sign(activeChart.lagna.signIndex)} Lagna
              {activeMoon ? ` · ${sign(activeMoon.signIndex)} Moon` : ''}
            </div>
            {savedProfiles.length > 0 && (
              <select
                aria-label="Change active Kundali profile"
                className="input input-sm hub-profile-select"
                value={
                  savedProfiles.find(
                    (p) =>
                      p.date === activeChart.input.date &&
                      p.time.slice(0, 5) === activeChart.input.time.slice(0, 5) &&
                      p.placeLabel === activeChart.input.placeLabel &&
                      (p.name.trim() || p.displayName).toLowerCase() ===
                        (activeChart.input.name.trim() || activeName).toLowerCase()
                  )?.id ?? ''
                }
                onChange={(e) => onSelectProfile(e.target.value)}
              >
                <option value="">Current Moment (Now)</option>
                {savedProfiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.displayName} — {sign(p.lagnaSign)} / {sign(p.moonSign)}
                  </option>
                ))}
              </select>
            )}
          </div>
        )}
      </div>

      {/* 3 Main App Cards */}
      <div className="hub-apps-grid">
        {/* App 1: Kundali Suite */}
        <article className="hub-app-card hub-card-kundali">
          <div className="hub-card-top">
            <div className="hub-icon-box hub-icon-kundali" aria-hidden="true">
              <Orbit size={24} />
            </div>
            <span className="pada-chip mono">4 Tools · Synced Profile</span>
          </div>

          <div className="hub-card-body">
            <h3 className="hub-card-title">1. Kundali Suite</h3>
            <p className="hub-card-desc">
              Generate D1 Rashi &amp; D9 Navamsa charts, run confidence-scored Time Analysis reports,
              and validate Dasha timing in Backtest Lab — all locked to one selected person.
            </p>
          </div>

          <div className="hub-sublinks">
            <button
              type="button"
              className="hub-sublink-btn"
              onClick={() => onOpenKundaliSuite('chart')}
            >
              <Orbit size={13} /> Kundali Chart
            </button>
            <button
              type="button"
              className="hub-sublink-btn"
              onClick={() => onOpenKundaliSuite('time')}
            >
              <Clock3 size={13} /> Time Analysis
            </button>
            <button
              type="button"
              className="hub-sublink-btn"
              onClick={() => onOpenKundaliSuite('backtest')}
            >
              <FlaskConical size={13} /> Backtest Lab
            </button>
            <button
              type="button"
              className="hub-sublink-btn"
              onClick={() => onOpenKundaliSuite('stars')}
            >
              <Star size={13} /> Stars &amp; Planets
            </button>
          </div>

          <button
            type="button"
            className="submit-btn hub-open-btn"
            onClick={() => onOpenKundaliSuite('chart')}
          >
            Open Kundali Suite <ArrowRight size={15} />
          </button>
        </article>

        {/* App 2: Match Making */}
        <article className="hub-app-card hub-card-match">
          <div className="hub-card-top">
            <div className="hub-icon-box hub-icon-match" aria-hidden="true">
              <HeartHandshake size={24} />
            </div>
            <span className="pada-chip mono">Purush &amp; Prakriti</span>
          </div>

          <div className="hub-card-body">
            <h3 className="hub-card-title">2. Match Making</h3>
            <p className="hub-card-desc">
              Complete 36-point Ashtakoota Milan, couple Romance, Finance, Health &amp; Compatibility
              scoring, agreement vs disagreement map, cross-partner dosha cancellations, and example symptoms.
            </p>
          </div>

          <div className="hub-meta-row">
            <span><Users size={13} /> {savedProfiles.length} saved Kundali{savedProfiles.length === 1 ? '' : 's'} ready to pick</span>
          </div>

          <button
            type="button"
            className="submit-btn hub-open-btn"
            onClick={onOpenMatchMaking}
          >
            Open Match Making <ArrowRight size={15} />
          </button>
        </article>

        {/* App 3: Dosha Library */}
        <article className="hub-app-card hub-card-library">
          <div className="hub-card-top">
            <div className="hub-icon-box hub-icon-library" aria-hidden="true">
              <BookOpen size={24} />
            </div>
            <span className="pada-chip mono">Reference Encyclopedia</span>
          </div>

          <div className="hub-card-body">
            <h3 className="hub-card-title">3. Dosha Library</h3>
            <p className="hub-card-desc">
              Standalone classical reference covering natal &amp; compatibility doshas, authentic
              Bhanga cancellations, observable impacts, traditional remedies, and canonical texts.
            </p>
          </div>

          <div className="hub-meta-row">
            <span><BookOpen size={13} /> Works independently without selecting a chart</span>
          </div>

          <button
            type="button"
            className="submit-btn hub-open-btn"
            onClick={onOpenDoshaLibrary}
          >
            Open Dosha Library <ArrowRight size={15} />
          </button>
        </article>

        {/* Tool 4: Tithi Lookup */}
        <article className="hub-app-card hub-card-tithi">
          <div className="hub-card-top">
            <div className="hub-icon-box hub-icon-tithi" aria-hidden="true">
              <History size={24} />
            </div>
            <span className="pada-chip mono">Any Date · Past / Future</span>
          </div>

          <div className="hub-card-body">
            <h3 className="hub-card-title">4. Tithi Lookup</h3>
            <p className="hub-card-desc">
              Pick any historical, current, or future date to check exact Udaya Tithi start/end
              timings, Nakshatra, Nitya Yoga, Karana, Rahu Kaal, Abhijit &amp; nearby sacred tithis.
            </p>
          </div>

          <div className="hub-meta-row">
            <span><History size={13} /> Also linked from Upcoming Tithis &amp; Remedy Schedule</span>
          </div>

          <button
            type="button"
            className="submit-btn hub-open-btn"
            onClick={onOpenTithiLookup}
          >
            Open Tithi Lookup <ArrowRight size={15} />
          </button>
        </article>

        {/* Tool 5: Stars & Planets */}
        <article className="hub-app-card hub-card-stars">
          <div className="hub-card-top">
            <div className="hub-icon-box hub-icon-stars" aria-hidden="true">
              <Star size={24} />
            </div>
            <span className="pada-chip mono">27 Stars · 9 Planets</span>
          </div>

          <div className="hub-card-body">
            <h3 className="hub-card-title">5. Stars &amp; Planets</h3>
            <p className="hub-card-desc">
              Pick any Nakshatra to view exact running date/times, 4 Pada Navamsa transitions &amp;
              favorable/unfavorable day time slots, or pick any Graha for its full zodiac transit timeline table.
            </p>
          </div>

          <div className="hub-meta-row">
            <span><Star size={13} /> Choghadiya, Brahma/Abhijit Muhurta, Rahu Kaal &amp; Gochar</span>
          </div>

          <button
            type="button"
            className="submit-btn hub-open-btn"
            onClick={onOpenStarsPlanets}
          >
            Open Stars &amp; Planets <ArrowRight size={15} />
          </button>
        </article>

        {/* Tool 6: Profile Manager */}
        <article className="hub-app-card hub-card-profiles">
          <div className="hub-card-top">
            <div className="hub-icon-box hub-icon-profiles" aria-hidden="true">
              <Users size={24} />
            </div>
            <span className="pada-chip mono">{savedProfiles.length} Saved</span>
          </div>

          <div className="hub-card-body">
            <h3 className="hub-card-title">6. Profiles</h3>
            <p className="hub-card-desc">
              Dedicated page to add, edit, activate, search, delete, export, and import all saved
              Kundali profiles in one clean place.
            </p>
          </div>

          <div className="hub-meta-row">
            <span><UserCheck size={13} /> Active: <strong>{activeName}</strong></span>
          </div>

          <button
            type="button"
            className="submit-btn hub-open-btn"
            onClick={onOpenProfiles}
          >
            Manage Profiles <ArrowRight size={15} />
          </button>
        </article>
      </div>
    </div>
  );
}
