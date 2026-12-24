import { useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock3,
  Download,
  FileDown,
  Pencil,
  Plus,
  Trash2,
  Upload,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { calculateKundali } from '../astro/kundali';
import type { BirthInput, KundaliChart } from '../astro/types';
import {
  exportProfilesJson,
  importProfilesJson,
  profileToBirthInput,
} from '../data/savedProfiles';
import type { SavedProfile } from '../data/savedProfiles';
import { useDisplayLang } from '../context/DisplayLangContext';
import { buildKundaliA4PdfHtml } from '../utils/kundaliPdfReport';
import { openA4PdfPreviewWindow } from '../utils/matchPdfReport';
import { BirthForm } from './BirthForm';

interface ProfilesViewProps {
  activeChart: KundaliChart | null;
  activeProfileId: string;
  savedProfiles: SavedProfile[];
  onSaveProfile: (chart: KundaliChart) => { saved: SavedProfile; updated: boolean };
  onUpdateProfile: (id: string, chart: KundaliChart) => SavedProfile | null;
  onSelectProfile: (profileId: string) => void;
  onDeleteProfile: (id: string) => void;
  onProfilesImported: (profiles: SavedProfile[]) => void;
  createDefaultInput: () => BirthInput;
}

export function ProfilesView({
  activeChart,
  activeProfileId,
  savedProfiles,
  onSaveProfile,
  onUpdateProfile,
  onSelectProfile,
  onDeleteProfile,
  onProfilesImported,
  createDefaultInput,
}: ProfilesViewProps) {
  const { lang, sign } = useDisplayLang();
  const [formInput, setFormInput] = useState<BirthInput>(() => createDefaultInput());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const visibleProfiles = savedProfiles.filter((p) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      p.displayName.toLowerCase().includes(q) ||
      p.placeLabel.toLowerCase().includes(q) ||
      p.nakshatraName.toLowerCase().includes(q) ||
      p.date.includes(q)
    );
  });

  function handleSubmit(input: BirthInput) {
    try {
      const chart = calculateKundali(input);
      if (editingId) {
        const updated = onUpdateProfile(editingId, chart);
        if (updated) {
          setNotice(`Updated profile "${updated.displayName}".`);
        }
        setEditingId(null);
      } else {
        const { saved, updated } = onSaveProfile(chart);
        setNotice(
          updated
            ? `Updated existing profile "${saved.displayName}".`
            : `Added new profile "${saved.displayName}".`
        );
      }
      setError(null);
      setFormInput(createDefaultInput());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
      setNotice(null);
    }
  }

  function handleStartEdit(profile: SavedProfile) {
    setEditingId(profile.id);
    setFormInput(profileToBirthInput(profile));
    setError(null);
    setNotice(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleCancelEdit() {
    setEditingId(null);
    setFormInput(createDefaultInput());
    setError(null);
  }

  function handleOpenPdfForProfile(profile: SavedProfile) {
    try {
      const targetChart = calculateKundali(profileToBirthInput(profile));
      const html = buildKundaliA4PdfHtml({ chart: targetChart, lang });
      const opened = openA4PdfPreviewWindow(html);
      if (!opened) {
        setError('Popup blocked by browser — please allow popups for this site to view the A4 PDF report.');
      } else {
        setError(null);
        setNotice(`Opened 11-page A4 PDF report for "${profile.displayName}".`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate A4 PDF report.');
    }
  }

  function handleOpenPdfForCurrentMoment() {
    if (!activeChart) return;
    const html = buildKundaliA4PdfHtml({ chart: activeChart, lang });
    const opened = openA4PdfPreviewWindow(html);
    if (!opened) {
      setError('Popup blocked by browser — please allow popups for this site to view the A4 PDF report.');
    } else {
      setError(null);
    }
  }

  function handleExport() {
    const json = exportProfilesJson(savedProfiles);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vedicastro-profiles-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setNotice(`Exported ${savedProfiles.length} profile${savedProfiles.length === 1 ? '' : 's'} to JSON.`);
  }

  function handleImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const raw = String(reader.result ?? '');
        const { profiles, added, skipped } = importProfilesJson(raw);
        onProfilesImported(profiles);
        setError(null);
        setNotice(`Imported ${added} new profile${added === 1 ? '' : 's'}${skipped ? ` (${skipped} skipped/duplicate)` : ''}.`);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not read profile backup file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  const editingProfile = editingId
    ? savedProfiles.find((p) => p.id === editingId) ?? null
    : null;

  return (
    <div className="pm-page">
      {/* Header & Backup Actions */}
      <div className="summary-strip pm-header">
        <div>
          <div className="guru-eyebrow">
            <Users size={14} />
            <span>Central Profile Directory · Local Storage</span>
          </div>
          <h2 className="chart-person-name">Profile Manager</h2>
          <p className="chart-meta-line">
            Add, edit, activate, delete, or back up your saved Kundali profiles in one place.
            Selected profiles stay available across <strong>Kundali Suite</strong>,{' '}
            <strong>Match Making</strong>, <strong>Tithi Lookup</strong>, and{' '}
            <strong>Stars &amp; Planets</strong>.
          </p>
        </div>

        <div className="pm-backup-actions no-print">
          <button
            type="button"
            className="secondary-btn"
            onClick={handleExport}
            disabled={savedProfiles.length === 0}
          >
            <Download size={14} /> Export JSON
          </button>
          <button
            type="button"
            className="secondary-btn"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={14} /> Import JSON
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            style={{ display: 'none' }}
            onChange={handleImportFile}
          />
        </div>
      </div>

      {notice && (
        <div className="save-notice" role="status">
          <CheckCircle2 size={14} />
          <span>{notice}</span>
        </div>
      )}

      {/* Main Split Layout: Form + Saved Profiles List */}
      <div className="pm-layout">
        <aside className="pm-form-col no-print">
          {editingProfile && (
            <div className="pm-edit-banner">
              <span>Editing <strong>{editingProfile.displayName}</strong></span>
              <button
                type="button"
                className="link-button-inline"
                onClick={handleCancelEdit}
              >
                <X size={13} /> Cancel
              </button>
            </div>
          )}

          <BirthForm
            idPrefix="pm"
            title={editingProfile ? 'Edit Profile' : 'Add New Profile'}
            subtitle={
              editingProfile
                ? 'Update birth details and save changes'
                : 'Creates its Kundali and opens the Kundali page automatically'
            }
            submitLabel={editingProfile ? 'Save Changes' : 'Add Profile & Open Kundali'}
            namePlaceholder="e.g. Mukesh, Usha, Alpa, Manish"
            value={formInput}
            onChange={(next) => {
              setFormInput(next);
              setError(null);
            }}
            onSubmit={handleSubmit}
            error={error}
          />
        </aside>

        <section className="pm-list-col">
          {/* Current Moment (Now) Default Card */}
          <div className={`table-card pm-live-card${!activeProfileId ? ' is-active-profile' : ''}`}>
            <div className="pm-card-head">
              <div>
                <div className="pm-card-title-row">
                  <Clock3 size={15} />
                  <strong>Current Moment (Now)</strong>
                  {!activeProfileId && (
                    <span className="badge badge-exalted">Active Default</span>
                  )}
                </div>
                <p className="pm-card-meta">
                  Live local date, time &amp; detected timezone
                  {activeChart && !activeProfileId
                    ? ` · ${activeChart.input.placeLabel}`
                    : ''}
                </p>
              </div>
              <div className="pm-card-actions no-print">
                {activeChart && !activeProfileId && (
                  <button
                    type="button"
                    className="secondary-btn pm-btn-sm"
                    onClick={handleOpenPdfForCurrentMoment}
                  >
                    <FileDown size={13} /> A4 PDF Report
                  </button>
                )}
                {activeProfileId && (
                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={() => {
                      onSelectProfile('');
                      setNotice('Switched active profile back to Current Moment (Now).');
                    }}
                  >
                    Use Current Moment
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Saved Profiles Directory */}
          <div className="table-card">
            <div className="table-header-row">
              <div>
                <h3 className="section-title">
                  Saved Profiles ({savedProfiles.length})
                </h3>
                <p className="section-subtitle">
                  Stored locally in this browser — export a JSON backup to transfer to another browser or device
                </p>
              </div>
              {savedProfiles.length > 0 && (
                <input
                  type="search"
                  className="input input-sm pm-search"
                  aria-label="Filter saved profiles"
                  placeholder="Search name, city, star…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              )}
            </div>

            {savedProfiles.length === 0 ? (
              <div className="pm-empty">
                <Plus size={20} />
                <p>
                  No saved profiles yet. Use the form on the left to add profiles (e.g.,{' '}
                  <strong>Mukesh</strong>, <strong>Usha</strong>, <strong>Alpa</strong>,{' '}
                  <strong>Manish</strong>) or click <strong>Import JSON</strong>.
                </p>
              </div>
            ) : visibleProfiles.length === 0 ? (
              <p className="muted-cell">No profiles match “{search}”.</p>
            ) : (
              <div className="pm-cards-grid">
                {visibleProfiles.map((p) => {
                  const isActive = p.id === activeProfileId;
                  return (
                    <article
                      key={p.id}
                      className={`pm-profile-card${isActive ? ' is-active-profile' : ''}`}
                    >
                      <div className="pm-card-head">
                        <div>
                          <div className="pm-card-title-row">
                            <span className="pm-profile-name">{p.displayName}</span>
                            {isActive && (
                              <span className="badge badge-exalted">
                                <UserCheck size={11} style={{ marginRight: 3 }} /> Active
                              </span>
                            )}
                          </div>
                          <div className="pm-card-meta mono">
                            {p.date} · {p.time.slice(0, 5)}
                          </div>
                        </div>
                        <span className="pada-chip mono">{p.ayanamsha.toUpperCase()}</span>
                      </div>

                      <div className="pm-card-place">{p.placeLabel}</div>

                      <div className="pm-card-stats">
                        <div>
                          <span className="stat-label">Lagna</span>
                          <div className="pm-stat-val">{sign(p.lagnaSign)}</div>
                        </div>
                        <div>
                          <span className="stat-label">Moon</span>
                          <div className="pm-stat-val">{sign(p.moonSign)}</div>
                        </div>
                        <div>
                          <span className="stat-label">Janma Star</span>
                          <div className="pm-stat-val">{p.nakshatraName}</div>
                        </div>
                      </div>

                      <div className="pm-card-actions no-print">
                        <button
                          type="button"
                          className={isActive ? 'secondary-btn pm-btn-sm' : 'submit-btn pm-btn-sm'}
                          disabled={isActive}
                          onClick={() => {
                            onSelectProfile(p.id);
                            setNotice(`Activated "${p.displayName}" across the workspace.`);
                          }}
                        >
                          <UserCheck size={13} /> {isActive ? 'Active' : 'Set Active'}
                        </button>
                        <button
                          type="button"
                          className="secondary-btn pm-btn-sm"
                          onClick={() => handleOpenPdfForProfile(p)}
                          title={`Generate 11-page printable A4 PDF report for ${p.displayName}`}
                        >
                          <FileDown size={13} /> A4 PDF
                        </button>
                        <button
                          type="button"
                          className="secondary-btn pm-btn-sm"
                          onClick={() => handleStartEdit(p)}
                        >
                          <Pencil size={13} /> Edit
                        </button>
                        <button
                          type="button"
                          className="secondary-btn pm-btn-sm pm-del-btn"
                          aria-label={`Delete ${p.displayName}`}
                          onClick={() => {
                            onDeleteProfile(p.id);
                            if (editingId === p.id) handleCancelEdit();
                            setNotice(`Removed "${p.displayName}".`);
                          }}
                        >
                          <Trash2 size={13} /> Delete
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
