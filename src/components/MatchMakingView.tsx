import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  BookmarkPlus,
  CheckCircle2,
  FileDown,
  HeartHandshake,
  Info,
  MinusCircle,
  ShieldAlert,
  Sparkles,
  Users,
  XCircle,
} from 'lucide-react';
import { AYANAMSHA_OPTIONS } from '../astro/constants';
import { formatProfileName } from '../astro/naming';
import { computeRelationshipSynastry, RELATIONSHIP_META } from '../astro/relationshipSynastry';
import type { RelationshipMode } from '../astro/relationshipSynastry';
import { computeCoupleDynamics } from '../astro/coupleDynamics';
import { enrichMatchDoshas } from '../astro/doshas';
import { calculateKundali } from '../astro/kundali';
import { calculateMatchFromInputs } from '../astro/matchmaking';
import type {
  FriendshipRelation,
  KootaStatus,
  MatchReport,
  PairHarmony,
  PlanetaryFriendshipRow,
} from '../astro/matchmaking';
import type { AyanamshaType, BirthInput, ChartStyle, GrahaId, KundaliChart, NodeType } from '../astro/types';
import { profileToBirthInput } from '../data/savedProfiles';
import type { SavedProfile } from '../data/savedProfiles';
import { useDisplayLang } from '../context/DisplayLangContext';
import { BirthForm } from './BirthForm';
import { CoupleDynamicsPanel } from './CoupleDynamicsPanel';
import { DoshaReportPanel } from './DoshaReportPanel';
import { NorthIndianChart } from './NorthIndianChart';
import { RelationshipSynastryPanel } from './RelationshipSynastryPanel';
import { SouthIndianChart } from './SouthIndianChart';
import {
  buildCoupleMatchPdfHtml,
  buildRelationshipPdfHtml,
  openA4PdfPreviewWindow,
} from '../utils/matchPdfReport';

type MatchMode = 'couple' | RelationshipMode;
type RoleType = 'purush' | 'prakriti';

const INITIAL_FIRST: BirthInput = {
  name: '',
  date: '1992-04-12',
  time: '09:15:00',
  placeLabel: 'New Delhi, Delhi, India',
  latitude: 28.6139,
  longitude: 77.209,
  timezone: 'Asia/Kolkata',
  ayanamsha: 'lahiri',
  nodeType: 'mean',
};

const INITIAL_SECOND: BirthInput = {
  name: '',
  date: '1994-08-22',
  time: '14:40:00',
  placeLabel: 'Mumbai, Maharashtra, India',
  latitude: 19.076,
  longitude: 72.8777,
  timezone: 'Asia/Kolkata',
  ayanamsha: 'lahiri',
  nodeType: 'mean',
};

const SAMPLE_COUPLE: [BirthInput, BirthInput] = [
  {
    name: 'Aarav',
    date: '1990-11-18',
    time: '07:45:00',
    placeLabel: 'Jaipur, Rajasthan, India',
    latitude: 26.9124,
    longitude: 75.7873,
    timezone: 'Asia/Kolkata',
    ayanamsha: 'lahiri',
    nodeType: 'mean',
  },
  {
    name: 'Ananya',
    date: '1993-02-09',
    time: '16:20:00',
    placeLabel: 'Pune, Maharashtra, India',
    latitude: 18.5204,
    longitude: 73.8567,
    timezone: 'Asia/Kolkata',
    ayanamsha: 'lahiri',
    nodeType: 'mean',
  },
];

function computeSafeMatch(
  p1: BirthInput,
  p2: BirthInput
): { report: MatchReport | null; error: string | null } {
  try {
    return { report: calculateMatchFromInputs(p1, p2), error: null };
  } catch (err) {
    return {
      report: null,
      error: err instanceof Error ? err.message : 'Unable to compute match report.',
    };
  }
}

function getKootaBadge(status: KootaStatus): { label: string; cls: string } {
  switch (status) {
    case 'matched':
      return { label: 'Matched', cls: 'badge badge-exalted' };
    case 'partial':
      return { label: 'Partial', cls: 'badge badge-own' };
    case 'dosha':
      return { label: 'Dosha', cls: 'badge badge-debilitated' };
    default:
      return { label: 'Not Matched', cls: 'badge badge-debilitated' };
  }
}

function getHarmonyBadgeCls(harmony: PairHarmony): string {
  if (harmony === 'same' || harmony === 'friendly' || harmony === 'mixed-friendly') {
    return 'badge badge-exalted';
  }
  if (harmony === 'neutral') return 'badge badge-own';
  return 'badge badge-debilitated';
}

function getRelationPillCls(rel: FriendshipRelation): string {
  if (rel === 'friend') return 'rel-pill rel-friend';
  if (rel === 'enemy') return 'rel-pill rel-enemy';
  return 'rel-pill rel-neutral';
}

function ScoreGauge({ points, maxPoints, tone }: { points: number; maxPoints: number; tone: string }) {
  const radius = 50;
  const circumference = 2 * Math.PI * radius;
  const pct = Math.max(0, Math.min(1, points / maxPoints));
  const strokeDashoffset = circumference * (1 - pct);
  const strokeColor =
    tone === 'excellent'
      ? '#166534'
      : tone === 'good'
      ? '#a16207'
      : tone === 'average'
      ? '#b45309'
      : '#991b1b';

  return (
    <div className="score-gauge-wrap" aria-label={`Score ${points} out of ${maxPoints}`}>
      <svg viewBox="0 0 124 124" className="score-gauge-svg">
        <circle cx="62" cy="62" r={radius} fill="none" stroke="#efe6d5" strokeWidth="10" />
        <circle
          cx="62"
          cy="62"
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          transform="rotate(-90 62 62)"
        />
        <text x="62" y="57" textAnchor="middle" className="score-gauge-value">
          {Number.isInteger(points) ? points : points.toFixed(1)}
        </text>
        <text x="62" y="77" textAnchor="middle" className="score-gauge-max">
          / {maxPoints} Gunas
        </text>
      </svg>
    </div>
  );
}

function FriendshipTableRows({
  rows,
  p1Label,
  p2Label,
}: {
  rows: PlanetaryFriendshipRow[];
  p1Label: string;
  p2Label: string;
}) {
  const { planet, planetAbbr, sign } = useDisplayLang();
  return (
    <>
      {rows.map((row) => (
        <tr key={row.key} className="planet-row">
          <td>
            <div className="graha-cell">
              <span className="graha-symbol" style={{ color: row.color }}>
                {row.symbol}
              </span>
              <div>
                <div className="graha-name">
                  {row.key.startsWith('planet-') ? planet(row.label) : row.label}
                </div>
                <div className="graha-sanskrit">{row.sublabel}</div>
              </div>
            </div>
          </td>
          <td>
            <div className="sign-name">
              {sign(row.partner1Sign)} <span className="pada-chip">H{row.partner1House}</span>
            </div>
            <div className="sign-sanskrit">Lord: {planet(row.partner1Lord)}</div>
          </td>
          <td>
            <div className="sign-name">
              {sign(row.partner2Sign)} <span className="pada-chip">H{row.partner2House}</span>
            </div>
            <div className="sign-sanskrit">Lord: {planet(row.partner2Lord)}</div>
          </td>
          <td className="center-col mono">{row.relativeAxis}</td>
          <td>
            <div className="rel-pair" title={`${p1Label} lord → ${p2Label} lord and reverse`}>
              <span className={getRelationPillCls(row.p1ToP2)}>
                {planetAbbr(row.partner1Lord)}→{planetAbbr(row.partner2Lord)}: {row.p1ToP2}
              </span>
              <span className={getRelationPillCls(row.p2ToP1)}>
                {planetAbbr(row.partner2Lord)}→{planetAbbr(row.partner1Lord)}: {row.p2ToP1}
              </span>
            </div>
          </td>
          <td>
            <span className={getHarmonyBadgeCls(row.harmony)}>{row.harmonyLabel}</span>
          </td>
          <td className="reason-cell">{row.reason}</td>
        </tr>
      ))}
    </>
  );
}

function formatRoleName(name: string, role: RoleType): string {
  const roleLabel = role === 'purush' ? 'Purush' : 'Prakriti';
  const trimmed = formatProfileName(name);
  if (!trimmed || trimmed.toLowerCase() === roleLabel.toLowerCase()) {
    return roleLabel;
  }
  return `${trimmed} (${roleLabel})`;
}

function RoleRadioGroup({
  value,
  onChange,
  label,
  labelA = 'Purush',
  labelB = 'Prakriti',
}: {
  value: RoleType;
  onChange: (next: RoleType) => void;
  label: string;
  labelA?: string;
  labelB?: string;
}) {
  return (
    <div className="segmented" role="radiogroup" aria-label={label}>
      <button
        type="button"
        role="radio"
        aria-checked={value === 'purush'}
        className={`seg-btn${value === 'purush' ? ' is-active' : ''}`}
        onClick={() => onChange('purush')}
      >
        {labelA}
      </button>
      <button
        type="button"
        role="radio"
        aria-checked={value === 'prakriti'}
        className={`seg-btn${value === 'prakriti' ? ' is-active' : ''}`}
        onClick={() => onChange('prakriti')}
      >
        {labelB}
      </button>
    </div>
  );
}

interface MatchMakingViewProps {
  savedProfiles: SavedProfile[];
  onSaveChart: (chart: KundaliChart) => { saved: SavedProfile; updated: boolean };
}

function SavedProfilePicker({
  id,
  roleLabel,
  profiles,
  selectedId,
  onSelect,
  onSaveCurrent,
}: {
  id: string;
  roleLabel: string;
  profiles: SavedProfile[];
  selectedId: string;
  onSelect: (profileId: string) => void;
  onSaveCurrent: () => void;
}) {
  const { sign } = useDisplayLang();
  return (
    <div className="saved-picker-box">
      <div className="saved-picker-head">
        <label htmlFor={id} className="field-label-sm">
          <Users size={12} /> Select saved {roleLabel}
        </label>
        <button
          type="button"
          className="link-button-inline"
          onClick={onSaveCurrent}
          title={`Save current ${roleLabel} details to Saved Kundalis`}
        >
          <BookmarkPlus size={12} /> Save to list
        </button>
      </div>
      {profiles.length === 0 ? (
        <div className="saved-picker-empty">
          No saved Kundalis yet — generate one in the <strong>Kundali</strong> tab or click{' '}
          <strong>Save to list</strong>.
        </div>
      ) : (
        <select
          id={id}
          className="input input-sm"
          value={selectedId}
          onChange={(e) => onSelect(e.target.value)}
        >
          <option value="">Choose from saved users ({profiles.length})…</option>
          {profiles.map((p) => (
            <option key={p.id} value={p.id}>
              {p.displayName} — {sign(p.lagnaSign)} / {sign(p.moonSign)} ({p.date})
            </option>
          ))}
        </select>
      )}
    </div>
  );
}

export function MatchMakingView({ savedProfiles, onSaveChart }: MatchMakingViewProps) {
  const { lang, planet, sign } = useDisplayLang();
  const [matchMode, setMatchMode] = useState<MatchMode>('couple');
  const [p1Form, setP1Form] = useState<BirthInput>(INITIAL_FIRST);
  const [p2Form, setP2Form] = useState<BirthInput>(INITIAL_SECOND);
  const [selectedId1, setSelectedId1] = useState<string>('');
  const [selectedId2, setSelectedId2] = useState<string>('');
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [firstRole, setFirstRole] = useState<RoleType>('purush');
  const [submitted, setSubmitted] = useState<[BirthInput, BirthInput, RoleType]>([
    INITIAL_FIRST,
    INITIAL_SECOND,
    'purush',
  ]);
  const [ayanamsha, setAyanamsha] = useState<AyanamshaType>('lahiri');
  const [nodeType, setNodeType] = useState<NodeType>('mean');
  const [chartStyle, setChartStyle] = useState<ChartStyle>('north');
  const [showCharts, setShowCharts] = useState(false);
  const [highlightGraha, setHighlightGraha] = useState<GrahaId | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const secondRole: RoleType = firstRole === 'purush' ? 'prakriti' : 'purush';

  // Always orient Purush first and Prakriti second for direction-sensitive Ashtakoota math
  const computed = useMemo(() => {
    const [sub1, sub2, subFirstRole] = submitted;
    const purushInput = subFirstRole === 'purush' ? sub1 : sub2;
    const prakritiInput = subFirstRole === 'purush' ? sub2 : sub1;
    return computeSafeMatch(
      { ...purushInput, ayanamsha, nodeType },
      { ...prakritiInput, ayanamsha, nodeType }
    );
  }, [submitted, ayanamsha, nodeType]);

  const report = computed.report;
  const enrichedDoshas = useMemo(
    () => (report && matchMode === 'couple' ? enrichMatchDoshas(report) : []),
    [report, matchMode]
  );
  const coupleDynamics = useMemo(
    () => (report && matchMode === 'couple' ? computeCoupleDynamics(report) : null),
    [report, matchMode]
  );
  const relationshipSynastry = useMemo(() => {
    if (!report || matchMode === 'couple') return null;
    // In `computed`, report.partner1 is always Role A (Purush / Father / Mother / Sibling A / Friend A)
    // and report.partner2 is always Role B (Prakriti / Child / Sibling B / Friend B)
    return computeRelationshipSynastry(report.partner1, report.partner2, matchMode);
  }, [report, matchMode]);
  const activeError = formError ?? computed.error;

  const relRoleA =
    matchMode === 'couple' ? 'Purush' : RELATIONSHIP_META[matchMode].roleALabel;
  const relRoleB =
    matchMode === 'couple' ? 'Prakriti' : RELATIONSHIP_META[matchMode].roleBLabel;

  const purushDisplay = report
    ? formatRoleName(report.partner1.input.name, 'purush')
    : 'Purush';
  const prakritiDisplay = report
    ? formatRoleName(report.partner2.input.name, 'prakriti')
    : 'Prakriti';

  function handleRoleChange(cardIndex: 1 | 2, role: RoleType) {
    const nextFirstRole: RoleType =
      cardIndex === 1 ? role : role === 'purush' ? 'prakriti' : 'purush';
    setFirstRole(nextFirstRole);
    setSubmitted((prev) => [prev[0], prev[1], nextFirstRole]);
  }

  function handleCalculate() {
    const purushInput = firstRole === 'purush' ? p1Form : p2Form;
    const prakritiInput = firstRole === 'purush' ? p2Form : p1Form;
    const res = computeSafeMatch(
      { ...purushInput, ayanamsha, nodeType },
      { ...prakritiInput, ayanamsha, nodeType }
    );
    if (res.error) {
      setFormError(res.error);
      return;
    }
    setFormError(null);
    setSubmitted([p1Form, p2Form, firstRole]);
  }

  function handleSelectSavedForCard(cardIndex: 1 | 2, profileId: string) {
    if (!profileId) {
      if (cardIndex === 1) setSelectedId1('');
      else setSelectedId2('');
      return;
    }
    const profile = savedProfiles.find((p) => p.id === profileId);
    if (!profile) return;
    const nextInput = profileToBirthInput(profile, { ayanamsha, nodeType });
    const nextP1 = cardIndex === 1 ? nextInput : p1Form;
    const nextP2 = cardIndex === 2 ? nextInput : p2Form;
    if (cardIndex === 1) {
      setSelectedId1(profileId);
      setP1Form(nextInput);
    } else {
      setSelectedId2(profileId);
      setP2Form(nextInput);
    }
    setSaveNotice(null);
    // Live-recalculate the match immediately when loading a saved user
    const purushInput = firstRole === 'purush' ? nextP1 : nextP2;
    const prakritiInput = firstRole === 'purush' ? nextP2 : nextP1;
    const res = computeSafeMatch(
      { ...purushInput, ayanamsha, nodeType },
      { ...prakritiInput, ayanamsha, nodeType }
    );
    if (!res.error) {
      setFormError(null);
      setSubmitted([nextP1, nextP2, firstRole]);
    }
  }

  function handleSaveCard(cardIndex: 1 | 2) {
    const target = cardIndex === 1 ? p1Form : p2Form;
    try {
      const chart = calculateKundali({ ...target, ayanamsha, nodeType });
      const { saved, updated } = onSaveChart(chart);
      if (cardIndex === 1) setSelectedId1(saved.id);
      else setSelectedId2(saved.id);
      setSaveNotice(
        updated
          ? `Updated "${saved.displayName}" in Saved Kundalis`
          : `Saved "${saved.displayName}" to Saved Kundalis`
      );
      setFormError(null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save birth details.');
    }
  }

  function handleSwap() {
    const nextFirst = p2Form;
    const nextSecond = p1Form;
    const nextRole: RoleType = firstRole === 'purush' ? 'prakriti' : 'purush';
    setP1Form(nextFirst);
    setP2Form(nextSecond);
    setSelectedId1(selectedId2);
    setSelectedId2(selectedId1);
    setFirstRole(nextRole);
    setSubmitted([submitted[1], submitted[0], nextRole]);
    setFormError(null);
    setSaveNotice(null);
  }

  function handleLoadSample() {
    setP1Form(SAMPLE_COUPLE[0]);
    setP2Form(SAMPLE_COUPLE[1]);
    setSelectedId1('');
    setSelectedId2('');
    setFirstRole('purush');
    setSubmitted([SAMPLE_COUPLE[0], SAMPLE_COUPLE[1], 'purush']);
    setFormError(null);
    setSaveNotice(null);
  }

  function handleOpenA4Pdf() {
    if (!report) return;
    const html =
      matchMode === 'couple' && coupleDynamics
        ? buildCoupleMatchPdfHtml({
            report,
            dynamics: coupleDynamics,
            enrichedDoshas,
            lang,
          })
        : relationshipSynastry
        ? buildRelationshipPdfHtml({ synastry: relationshipSynastry, lang })
        : '';
    if (!html) return;
    const opened = openA4PdfPreviewWindow(html);
    if (!opened) {
      setFormError('Popup blocked by browser — please allow popups for this site to open the A4 PDF report preview.');
    } else {
      setFormError(null);
    }
  }

  return (
    <div className="match-page">
      {/* Relationship Type Selector */}
      <div className="summary-strip rs-mode-strip no-print">
        <div className="rs-mode-copy">
          <div className="guru-eyebrow">
            <HeartHandshake size={14} />
            <span>Couple &amp; Non-Couple Vedic Synastry</span>
          </div>
          <p className="chart-meta-line" style={{ margin: 0 }}>
            {matchMode === 'couple'
              ? 'Couple Mode: 36-point Ashtakoota Milan, Romance, Finance, Health, Dosha cancellations & Symptoms (Purush & Prakriti).'
              : `${RELATIONSHIP_META[matchMode].label} Mode (${RELATIONSHIP_META[matchMode].sanskritLabel}): ${RELATIONSHIP_META[matchMode].focusSummary}`}
          </p>
        </div>

        <div className="segmented rs-mode-segmented" role="tablist" aria-label="Relationship type">
          {(
            [
              { id: 'couple', label: 'Couple (Marriage)' },
              { id: 'father_child', label: 'Father & Child (H9)' },
              { id: 'mother_child', label: 'Mother & Child (H4)' },
              { id: 'sibling', label: 'Sibling (H3)' },
              { id: 'friend', label: 'Friend (H11)' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={matchMode === tab.id}
              className={`seg-btn${matchMode === tab.id ? ' is-active' : ''}`}
              onClick={() => setMatchMode(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Dual Role A / Role B Input Grid */}
      <div className="match-inputs-grid no-print">
        <BirthForm
          idPrefix="p1"
          title={firstRole === 'purush' ? relRoleA : relRoleB}
          subtitle="Select a saved profile or enter birth details"
          namePlaceholder={firstRole === 'purush' ? 'e.g. Mukesh' : 'e.g. Bhavyaa'}
          value={{ ...p1Form, ayanamsha, nodeType }}
          onChange={(next) => {
            setP1Form(next);
            setSelectedId1('');
          }}
          headerSlot={
            <RoleRadioGroup
              value={firstRole}
              onChange={(r) => handleRoleChange(1, r)}
              label="Role for first birth chart"
              labelA={relRoleA}
              labelB={relRoleB}
            />
          }
          topSlot={
            <SavedProfilePicker
              id="p1-saved-select"
              roleLabel={firstRole === 'purush' ? relRoleA : relRoleB}
              profiles={savedProfiles}
              selectedId={selectedId1}
              onSelect={(pid) => handleSelectSavedForCard(1, pid)}
              onSaveCurrent={() => handleSaveCard(1)}
            />
          }
          hideSettings
          hideSubmit
        />

        <BirthForm
          idPrefix="p2"
          title={secondRole === 'purush' ? relRoleA : relRoleB}
          subtitle="Select a saved profile or enter birth details"
          namePlaceholder={secondRole === 'purush' ? 'e.g. Mukesh' : 'e.g. Bhavyaa'}
          value={{ ...p2Form, ayanamsha, nodeType }}
          onChange={(next) => {
            setP2Form(next);
            setSelectedId2('');
          }}
          headerSlot={
            <RoleRadioGroup
              value={secondRole}
              onChange={(r) => handleRoleChange(2, r)}
              label="Role for second birth chart"
              labelA={relRoleA}
              labelB={relRoleB}
            />
          }
          topSlot={
            <SavedProfilePicker
              id="p2-saved-select"
              roleLabel={secondRole === 'purush' ? relRoleA : relRoleB}
              profiles={savedProfiles}
              selectedId={selectedId2}
              onSelect={(pid) => handleSelectSavedForCard(2, pid)}
              onSaveCurrent={() => handleSaveCard(2)}
            />
          }
          hideSettings
          hideSubmit
        />
      </div>

      {saveNotice && (
        <div className="save-notice no-print" role="status">
          <CheckCircle2 size={14} />
          <span>{saveNotice}</span>
        </div>
      )}

      {/* Shared Match Control Bar */}
      <div className="match-controls-bar no-print">
        <div className="match-controls-left">
          <div className="control-inline">
            <label htmlFor="match-ayanamsha" className="field-label-sm">
              Ayanamsha
            </label>
            <select
              id="match-ayanamsha"
              className="input input-sm"
              value={ayanamsha}
              onChange={(e) => setAyanamsha(e.target.value as AyanamshaType)}
            >
              {AYANAMSHA_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="control-inline">
            <span className="field-label-sm">Nodes</span>
            <div className="segmented" role="radiogroup" aria-label="Match lunar node type">
              <button
                type="button"
                role="radio"
                aria-checked={nodeType === 'mean'}
                className={`seg-btn${nodeType === 'mean' ? ' is-active' : ''}`}
                onClick={() => setNodeType('mean')}
              >
                Mean
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={nodeType === 'true'}
                className={`seg-btn${nodeType === 'true' ? ' is-active' : ''}`}
                onClick={() => setNodeType('true')}
              >
                True
              </button>
            </div>
          </div>
        </div>

        <div className="match-controls-right">
          <button type="button" className="secondary-btn" onClick={handleSwap}>
            <ArrowLeftRight size={15} />
            Swap
          </button>
          <button type="button" className="secondary-btn" onClick={handleLoadSample}>
            Sample Couple
          </button>
          {report && (
            <button type="button" className="secondary-btn" onClick={handleOpenA4Pdf}>
              <FileDown size={15} />
              A4 PDF Report
            </button>
          )}
          <button type="button" className="submit-btn match-submit-btn" onClick={handleCalculate}>
            <HeartHandshake size={16} />
            Calculate Match
          </button>
        </div>
      </div>

      {activeError && (
        <div className="form-error" role="alert">
          {activeError}
        </div>
      )}

      {report && matchMode !== 'couple' && relationshipSynastry && (
        <RelationshipSynastryPanel synastry={relationshipSynastry} />
      )}

      {report && matchMode === 'couple' && (
        <>
          {/* Score Hero Strip */}
          <div className="summary-strip match-hero-card">
            <div className="match-hero-top">
              <ScoreGauge
                points={report.totalPoints}
                maxPoints={report.maxPoints}
                tone={report.verdict.tone}
              />

              <div className="match-hero-copy">
                <div className="match-title-row">
                  <h2 className="chart-person-name">
                    {purushDisplay} &amp; {prakritiDisplay}
                  </h2>
                  <span
                    className={`badge ${
                      report.verdict.tone === 'excellent'
                        ? 'badge-exalted'
                        : report.verdict.tone === 'good'
                        ? 'badge-own'
                        : 'badge-debilitated'
                    }`}
                  >
                    {report.verdict.label} ({report.percentage}%)
                  </span>
                </div>
                <p className="chart-meta-line">{report.verdict.description}</p>
                <p className="chart-meta-sub mono">
                  Ashtakoota Milan · {report.partner1.ayanamshaLabel} ·{' '}
                  {nodeType === 'true' ? 'True' : 'Mean'} Nodes · Whole-Sign Houses
                </p>
              </div>
            </div>

            <div className="match-partner-summary-grid">
              {[
                { label: purushDisplay, chart: report.partner1, manglik: report.manglik.partner1 },
                { label: prakritiDisplay, chart: report.partner2, manglik: report.manglik.partner2 },
              ].map((item) => {
                const moon = item.chart.planets.find((p) => p.id === 'Moon')!;
                return (
                  <div key={item.label} className="partner-chip-card">
                    <div className="partner-chip-title">{item.label}</div>
                    <div className="partner-chip-grid">
                      <div>
                        <span className="stat-label">Lagna</span>
                        <div className="partner-chip-val">{sign(item.chart.lagna.signIndex)}</div>
                      </div>
                      <div>
                        <span className="stat-label">Moon (Rashi)</span>
                        <div className="partner-chip-val">{sign(moon.signIndex)}</div>
                      </div>
                      <div>
                        <span className="stat-label">Nakshatra</span>
                        <div className="partner-chip-val">
                          {moon.nakshatraName} <span className="pada-chip">P{moon.pada}</span>
                        </div>
                      </div>
                      <div>
                        <span className="stat-label">Manglik</span>
                        <div className="partner-chip-val">
                          {item.manglik.isManglikLagna ? (
                            <span className="badge badge-combust">Yes (H{item.manglik.marsHouseLagna})</span>
                          ) : (
                            <span className="badge badge-exalted">No (H{item.manglik.marsHouseLagna})</span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Dosha Overview Cards */}
          <div className="dosha-grid">
            {report.doshas.map((d) => (
                <div
                  key={d.id}
                  className={`dosha-card${!d.present ? ' dosha-clear' : d.cancelled ? ' dosha-mitigated' : ' dosha-active'}`}
                >
                  <div className="dosha-card-header">
                    <div className="dosha-card-title">
                      {!d.present ? (
                        <CheckCircle2 size={16} />
                      ) : d.cancelled ? (
                        <Info size={16} />
                      ) : (
                        <ShieldAlert size={16} />
                      )}
                      <span>{d.name}</span>
                    </div>
                    <span
                      className={`badge ${
                        !d.present ? 'badge-exalted' : d.cancelled ? 'badge-own' : 'badge-debilitated'
                      }`}
                    >
                      {d.summary}
                    </span>
                  </div>
                  <p className="dosha-detail">{d.detail}</p>
                </div>
            ))}
          </div>

          {/* Couple Romance, Finance, Health, Agreement/Disagreement & Cross-Partner Dosha Symptoms */}
          {coupleDynamics && (
            <CoupleDynamicsPanel
              dynamics={coupleDynamics}
              purushLabel={purushDisplay}
              prakritiLabel={prakritiDisplay}
            />
          )}

          {/* Detailed Dosha Impacts, Cancellations & Remedies (SQLite Knowledge Base) */}
          <DoshaReportPanel
            title="Dosha Impacts, Cancellations & Remedies"
            subtitle="Plain-English verdict showing whether each dosha is active, partial, or cancelled for Purush and Prakriti"
            items={enrichedDoshas}
            context="match"
            defaultExpandActive
            showClearGrid
          />

          {/* Ashtakoota Guna Breakdown Table */}
          <div className="table-card">
            <div className="table-header-row">
              <div>
                <h3 className="section-title">Ashtakoota Guna Matching (36 Points)</h3>
                <p className="section-subtitle">
                  Detailed breakdown of what matches, partially matches, and does not match
                </p>
              </div>
              <div className="legend-row">
                <span className="legend-item mono">
                  Total: <strong>{report.totalPoints} / {report.maxPoints}</strong>
                </span>
              </div>
            </div>

            <div className="table-scroll">
              <table className="planet-table">
                <thead>
                  <tr>
                    <th>Koota</th>
                    <th>{purushDisplay}</th>
                    <th>{prakritiDisplay}</th>
                    <th className="num-col">Score</th>
                    <th>Status</th>
                    <th>Observation</th>
                  </tr>
                </thead>
                <tbody>
                  {report.kootas.map((k) => {
                    const badge = getKootaBadge(k.status);
                    const pct = Math.round((k.points / k.maxPoints) * 100);
                    return (
                      <tr key={k.id} className="planet-row">
                        <td>
                          <div className="graha-name">{k.name}</div>
                          <div className="graha-sanskrit">{k.aspect}</div>
                        </td>
                        <td>{k.partner1Value}</td>
                        <td>{k.partner2Value}</td>
                        <td className="num-col">
                          <div className="score-cell">
                            <span className="mono">
                              <strong>{k.points}</strong> / {k.maxPoints}
                            </span>
                            <div className="mini-bar" aria-hidden="true">
                              <div
                                className={`mini-bar-fill bar-${k.status}`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        </td>
                        <td>
                          <span className={badge.cls}>{badge.label}</span>
                        </td>
                        <td className="reason-cell">
                          <div>{k.explanation}</div>
                          {k.note && <div className="graha-sanskrit">{k.note}</div>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Friendly vs Unfriendly Highlights */}
          <div className="friendship-highlights">
            <div className="highlight-card highlight-friendly">
              <div className="highlight-card-head">
                <CheckCircle2 size={17} />
                <h3>Friendly &amp; Supportive ({report.friendlySummary.length})</h3>
              </div>
              {report.friendlySummary.length === 0 ? (
                <p className="muted-cell">No strongly friendly sign-lord pairs detected.</p>
              ) : (
                <div className="highlight-chips">
                  {report.friendlySummary.map((r) => (
                    <div key={r.key} className="highlight-chip">
                      <span className="graha-symbol" style={{ color: r.color }}>{r.symbol}</span>
                      <span>
                        <strong>{r.key.startsWith('planet-') ? planet(r.label) : r.label}</strong> ({planet(r.partner1Lord)} / {planet(r.partner2Lord)})
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="highlight-card highlight-neutral">
              <div className="highlight-card-head">
                <MinusCircle size={17} />
                <h3>Neutral ({report.neutralSummary.length})</h3>
              </div>
              {report.neutralSummary.length === 0 ? (
                <p className="muted-cell">No purely neutral sign-lord pairs detected.</p>
              ) : (
                <div className="highlight-chips">
                  {report.neutralSummary.map((r) => (
                    <div key={r.key} className="highlight-chip">
                      <span className="graha-symbol" style={{ color: r.color }}>{r.symbol}</span>
                      <span>
                        <strong>{r.key.startsWith('planet-') ? planet(r.label) : r.label}</strong> ({planet(r.partner1Lord)} / {planet(r.partner2Lord)})
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="highlight-card highlight-unfriendly">
              <div className="highlight-card-head">
                {report.unfriendlySummary.length > 0 ? (
                  <XCircle size={17} />
                ) : (
                  <Sparkles size={17} />
                )}
                <h3>Unfriendly / Tension ({report.unfriendlySummary.length})</h3>
              </div>
              {report.unfriendlySummary.length === 0 ? (
                <p className="muted-cell">No unfriendly sign-lord friction found.</p>
              ) : (
                <div className="highlight-chips">
                  {report.unfriendlySummary.map((r) => (
                    <div key={r.key} className="highlight-chip">
                      <span className="graha-symbol" style={{ color: r.color }}>{r.symbol}</span>
                      <span>
                        <strong>{r.key.startsWith('planet-') ? planet(r.label) : r.label}</strong> ({planet(r.partner1Lord)} / {planet(r.partner2Lord)})
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Detailed Planetary & Lord Friendship Table */}
          <div className="table-card">
            <div className="table-header-row">
              <div>
                <h3 className="section-title">Planetary Friendship Comparison</h3>
                <p className="section-subtitle">
                  Cross-chart Naisargika Maitri (natural sign-lord friendship) across key lords &amp; all 9 Grahas
                </p>
              </div>
              <div className="legend-row">
                <span className="legend-item">
                  <AlertTriangle size={13} /> Rahu/Ketu use traditional Parashari commentary
                </span>
              </div>
            </div>

            <div className="table-scroll">
              <table className="planet-table">
                <thead>
                  <tr>
                    <th>Factor / Graha</th>
                    <th>{purushDisplay}</th>
                    <th>{prakritiDisplay}</th>
                    <th className="center-col">Axis</th>
                    <th>Lord Relationship</th>
                    <th>Harmony</th>
                    <th>Observation</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="table-group-row">
                    <td colSpan={7}>Key Chart Lords</td>
                  </tr>
                  <FriendshipTableRows
                    rows={report.keyLordComparisons}
                    p1Label={purushDisplay}
                    p2Label={prakritiDisplay}
                  />
                  <tr className="table-group-row">
                    <td colSpan={7}>Planetary Placements (9 Grahas)</td>
                  </tr>
                  <FriendshipTableRows
                    rows={report.planetComparisons}
                    p1Label={purushDisplay}
                    p2Label={prakritiDisplay}
                  />
                </tbody>
              </table>
            </div>
          </div>

          {/* Optional Side-by-Side Kundali Charts */}
          <div className="chart-card">
            <div className="chart-card-header">
              <div>
                <h3 className="section-title">Couple Kundali Charts (D1 Rashi)</h3>
                <p className="section-subtitle">Compare both Lagna charts visually side by side</p>
              </div>
              <div className="match-charts-actions no-print">
                {showCharts && (
                  <div className="segmented" role="radiogroup" aria-label="Couple chart style">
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
                )}
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => setShowCharts((prev) => !prev)}
                >
                  {showCharts ? 'Hide Charts' : 'Show Both Charts'}
                </button>
              </div>
            </div>

            {showCharts && (
              <div className="couple-charts-grid">
                <div className="couple-chart-box">
                  <div className="couple-chart-title">
                    {purushDisplay} — {sign(report.partner1.lagna.signIndex)} Lagna
                  </div>
                  {chartStyle === 'north' ? (
                    <NorthIndianChart
                      chart={report.partner1}
                      highlightedGraha={highlightGraha}
                      onHighlightGraha={setHighlightGraha}
                    />
                  ) : (
                    <SouthIndianChart
                      chart={report.partner1}
                      highlightedGraha={highlightGraha}
                      onHighlightGraha={setHighlightGraha}
                    />
                  )}
                </div>

                <div className="couple-chart-box">
                  <div className="couple-chart-title">
                    {prakritiDisplay} — {sign(report.partner2.lagna.signIndex)} Lagna
                  </div>
                  {chartStyle === 'north' ? (
                    <NorthIndianChart
                      chart={report.partner2}
                      highlightedGraha={highlightGraha}
                      onHighlightGraha={setHighlightGraha}
                    />
                  ) : (
                    <SouthIndianChart
                      chart={report.partner2}
                      highlightedGraha={highlightGraha}
                      onHighlightGraha={setHighlightGraha}
                    />
                  )}
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
