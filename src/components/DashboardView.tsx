import {
  ArrowRight,
  BookOpen,
  Clock3,
  FlaskConical,
  HeartHandshake,
  Orbit,
  UserCheck,
  Users,
} from 'lucide-react';
import type { KundaliChart } from '../astro/types';
import type { SavedProfile } from '../data/savedProfiles';
import { useDisplayLang } from '../context/DisplayLangContext';

export type WorkspaceApp = 'dashboard' | 'kundali' | 'match' | 'library';
export type KundaliSubTab = 'chart' | 'time' | 'backtest';

interface DashboardViewProps {
  activeChart: KundaliChart | null;
  savedProfiles: SavedProfile[];
  onOpenKundaliSuite: (subTab?: KundaliSubTab) => void;
  onOpenMatchMaking: () => void;
  onOpenDoshaLibrary: () => void;
  onSelectProfile: (profileId: string) => void;
}

export function DashboardView({
  activeChart,
  savedProfiles,
  onOpenKundaliSuite,
  onOpenMatchMaking,
  onOpenDoshaLibrary,
  onSelectProfile,
}: DashboardViewProps) {
  const { sign } = useDisplayLang();
  const activeName = activeChart?.input.name.trim() || 'Current Chart';
  const activeMoon = activeChart?.planets.find((p) => p.id === 'Moon');

  return (
    <div className="hub-page">
      {/* Welcome / Active Chart Context Strip */}
      <div className="summary-strip hub-hero">
        <div className="hub-hero-copy">
          <div className="guru-eyebrow">
            <Orbit size={14} />
            <span>Sidereal Jyotish Workspace</span>
          </div>
          <h2 className="chart-person-name hub-title">VedicAstro Dashboard</h2>
          <p className="chart-meta-line">
            Choose one of the 3 modules below. Your selected profile stays synchronized across{' '}
            <strong>Kundali</strong>, <strong>Time Analysis</strong>, and <strong>Backtest Lab</strong>.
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
                onChange={(e) => {
                  if (e.target.value) onSelectProfile(e.target.value);
                }}
              >
                <option value="">Switch saved profile ({savedProfiles.length})…</option>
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
            <span className="pada-chip mono">3 Tools · Synced Profile</span>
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
      </div>
    </div>
  );
}
