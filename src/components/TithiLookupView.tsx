import { useMemo, useState } from 'react';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  History,
  MapPin,
  Moon,
  ShieldAlert,
  Sparkles,
  Sun,
  UserCheck,
} from 'lucide-react';
import { addDaysToDateStr } from '../astro/nakshatraTiming';
import vedicLotus from '../assets/vedic-panchang-lotus.svg';
import { lookupTithiByDate } from '../astro/tithiLookup';
import type { TithiLookupLocation } from '../astro/tithiLookup';
import type { KundaliChart } from '../astro/types';
import { useDisplayLang } from '../context/DisplayLangContext';

interface TithiLookupViewProps {
  activeChart: KundaliChart | null;
  initialDate?: string;
}

const DEFAULT_LOCATION: TithiLookupLocation = {
  placeLabel: 'New Delhi, Delhi, India',
  latitude: 28.6139,
  longitude: 77.209,
  timezone: 'Asia/Kolkata',
  ayanamsha: 'lahiri',
};

const PRESET_LOCATIONS: TithiLookupLocation[] = [
  DEFAULT_LOCATION,
  { placeLabel: 'Mumbai, Maharashtra, India', latitude: 19.076, longitude: 72.8777, timezone: 'Asia/Kolkata', ayanamsha: 'lahiri' },
  { placeLabel: 'Varanasi, Uttar Pradesh, India', latitude: 25.3176, longitude: 82.9739, timezone: 'Asia/Kolkata', ayanamsha: 'lahiri' },
  { placeLabel: 'Jaipur, Rajasthan, India', latitude: 26.9124, longitude: 75.7873, timezone: 'Asia/Kolkata', ayanamsha: 'lahiri' },
  { placeLabel: 'Bengaluru, Karnataka, India', latitude: 12.9716, longitude: 77.5946, timezone: 'Asia/Kolkata', ayanamsha: 'lahiri' },
  { placeLabel: 'London, United Kingdom', latitude: 51.5074, longitude: -0.1278, timezone: 'Europe/London', ayanamsha: 'lahiri' },
  { placeLabel: 'New York, United States', latitude: 40.7128, longitude: -74.006, timezone: 'America/New_York', ayanamsha: 'lahiri' },
];

function getTodayStr(): string {
  const n = new Date();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`;
}

export function TithiLookupView({ activeChart, initialDate }: TithiLookupViewProps) {
  const { planet, sign } = useDisplayLang();
  const [dateStr, setDateStr] = useState<string>(() => initialDate || getTodayStr());
  const [locationKey, setLocationKey] = useState<string>(() =>
    activeChart ? 'active' : DEFAULT_LOCATION.placeLabel
  );

  const location: TithiLookupLocation = useMemo(() => {
    if (locationKey === 'active' && activeChart) {
      return {
        placeLabel: activeChart.input.placeLabel,
        latitude: activeChart.input.latitude,
        longitude: activeChart.input.longitude,
        timezone: activeChart.input.timezone,
        ayanamsha: activeChart.input.ayanamsha,
      };
    }
    return PRESET_LOCATIONS.find((l) => l.placeLabel === locationKey) ?? DEFAULT_LOCATION;
  }, [locationKey, activeChart]);

  const report = useMemo(() => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
    try {
      return lookupTithiByDate(dateStr, location, { activeChart });
    } catch {
      return null;
    }
  }, [dateStr, location, activeChart]);

  const relationBadge =
    report?.dateRelation === 'past'
      ? { label: 'Historical Date', cls: 'badge badge-own' }
      : report?.dateRelation === 'today'
      ? { label: 'Today', cls: 'badge badge-exalted' }
      : { label: 'Upcoming Date', cls: 'badge badge-exalted' };

  return (
    <div className="tithi-page">
      {/* Control Header */}
      <div className="summary-strip vedic-ornament-header">
        <img src={vedicLotus} alt="" aria-hidden="true" className="header-lotus-art no-print" />
        <div className="tithi-header-top">
          <div>
            <div className="guru-eyebrow">
              <History size={14} />
              <span>Historical, Present &amp; Future Panchang · Surya Siddhanta Udaya Tithi</span>
            </div>
            <h2 className="chart-person-name">Tithi Lookup</h2>
            <p className="chart-meta-line">
              Pick any calendar date (past or future) to inspect exact Tithi start/end timings,
              Nakshatra, Nitya Yoga, Karana, Muhurta windows &amp; sacred observances.
            </p>
          </div>
        </div>

        <div className="tithi-toolbar no-print">
          <div className="tithi-date-controls">
            <button
              type="button"
              className="secondary-btn nav-icon-btn"
              aria-label="Previous day"
              onClick={() => setDateStr((d) => addDaysToDateStr(d, -1))}
            >
              <ChevronLeft size={16} />
            </button>
            <label className="tithi-date-field">
              <CalendarDays size={14} />
              <input
                type="date"
                className="input input-sm mono"
                aria-label="Select date for Tithi lookup"
                value={dateStr}
                onChange={(e) => {
                  if (e.target.value) setDateStr(e.target.value);
                }}
              />
            </label>
            <button
              type="button"
              className="secondary-btn nav-icon-btn"
              aria-label="Next day"
              onClick={() => setDateStr((d) => addDaysToDateStr(d, 1))}
            >
              <ChevronRight size={16} />
            </button>
            <button
              type="button"
              className="secondary-btn"
              onClick={() => setDateStr(getTodayStr())}
            >
              Today
            </button>
          </div>

          <div className="tithi-loc-control">
            <MapPin size={14} />
            <select
              aria-label="Select location for sunrise and Tithi calculation"
              className="input input-sm"
              value={locationKey}
              onChange={(e) => setLocationKey(e.target.value)}
            >
              {activeChart && (
                <option value="active">
                  Active Chart: {activeChart.input.placeLabel} ({activeChart.input.timezone})
                </option>
              )}
              {PRESET_LOCATIONS.map((loc) => (
                <option key={loc.placeLabel} value={loc.placeLabel}>
                  {loc.placeLabel} ({loc.timezone})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {report ? (
        <>
          {/* Main Tithi Hero Card */}
          <div className="table-card tithi-hero-card">
            <div className="tithi-hero-main">
              <div>
                <div className="tithi-title-badges">
                  <span className={relationBadge.cls}>{relationBadge.label}</span>
                  <span className={`badge ${report.category === 'Rikta' ? 'badge-debilitated' : 'badge-own'}`}>
                    {report.category} Tithi
                  </span>
                  {report.observances.map((obs) => (
                    <span key={obs} className="pada-chip tara-active-chip">{obs}</span>
                  ))}
                </div>
                <h3 className="tithi-big-title">
                  {report.paksha} {report.tithiName}{' '}
                  <span className="tithi-sanskrit-title">({report.sanskritName})</span>
                </h3>
                <p className="chart-meta-line">
                  <strong className="mono">{report.dateStr}</strong> · {report.weekdayName} (Lord {planet(report.weekdayLord)}) ·{' '}
                  Deity: <strong>{report.deity}</strong> · {report.categoryMeaning}
                </p>
              </div>

              <div className="tithi-span-box">
                <div className="tithi-span-head">
                  <Clock size={13} />
                  <span>Exact Tithi Span ({report.timezone})</span>
                </div>
                <div className="tithi-span-row mono">
                  <span className="stat-label">Starts</span>
                  <strong>{report.tithiStartLocal}</strong>
                </div>
                <div className="tithi-span-row mono">
                  <span className="stat-label">Ends</span>
                  <strong>{report.tithiEndLocal}</strong>
                </div>
                {report.noonTithiDiffers && (
                  <div className="tithi-noon-note">
                    Shifts to <strong>{report.noonTithiLabel}</strong> by local solar noon
                  </div>
                )}
              </div>
            </div>

            {/* Complete Panchang Grid */}
            <div className="guru-panchang-grid tithi-panchang-grid">
              <div className="stat-box">
                <span className="stat-label"><Moon size={11} /> Paksha &amp; Number</span>
                <span className="stat-value">{report.paksha} ({report.tithiInPaksha}/15)</span>
                <span className="stat-detail mono">Lunar day #{report.tithiNumber}/30 at sunrise</span>
              </div>
              <div className="stat-box">
                <span className="stat-label">Moon Nakshatra</span>
                <span className="stat-value">{report.moonNakshatraName} P{report.moonPada}</span>
                <span className="stat-detail">Lord: {planet(report.moonNakshatraLord)} · {sign(report.moonSignIndex)}</span>
              </div>
              <div className="stat-box">
                <span className="stat-label">Nitya Yoga &amp; Karana</span>
                <span className="stat-value">{report.nityaYogaName}</span>
                <span className="stat-detail">
                  Karana: {report.karanaName}{report.isVishtiBhadra ? ' ⚠' : ''}
                </span>
              </div>
              <div className="stat-box">
                <span className="stat-label"><Sun size={11} /> Sunrise / Sunset</span>
                <span className="stat-value mono">{report.sunriseLocal} / {report.sunsetLocal}</span>
                <span className="stat-detail">Sun in {sign(report.sunSignName)}</span>
              </div>
              <div className="stat-box muhurta-good">
                <span className="stat-label">Abhijit Muhurta</span>
                <span className="stat-value mono">{report.abhijitWindow}</span>
                <span className="stat-detail">Auspicious mid-day window</span>
              </div>
            </div>

            <div className="tithi-avoid-windows">
              <div className="stat-box muhurta-bad">
                <span className="stat-label"><ShieldAlert size={11} /> Rahu Kaal</span>
                <span className="stat-value mono">{report.rahuKaalWindow}</span>
              </div>
              <div className="stat-box">
                <span className="stat-label">Yamaganda</span>
                <span className="stat-value mono">{report.yamagandaWindow}</span>
              </div>
              <div className="stat-box">
                <span className="stat-label">Gulika Kaal</span>
                <span className="stat-value mono">{report.gulikaWindow}</span>
              </div>
            </div>
          </div>

          {/* Optional Personal Overlay from Active Kundali */}
          {report.personalOverlay && (
            <div className="table-card tithi-personal-card">
              <div className="tithi-personal-head">
                <div className="tithi-personal-title">
                  <UserCheck size={16} />
                  <span>Personal Alignment for {report.personalOverlay.personName}</span>
                </div>
                <span
                  className={`badge ${
                    report.personalOverlay.isChandraAshtama
                      ? 'badge-debilitated'
                      : report.personalOverlay.tara.quality === 'auspicious'
                      ? 'badge-exalted'
                      : 'badge-own'
                  }`}
                >
                  {report.personalOverlay.tara.name} Tara
                  {report.personalOverlay.isJanmaStarReturn ? ' · Janma Star Return' : ''}
                </span>
              </div>
              <p className="chart-meta-line">
                Chandra Bala: <strong>House {report.personalOverlay.chandraBalaHouse} from Natal Moon</strong>
                {report.personalOverlay.isChandraAshtama ? ' (Chandra Ashtama — caution)' : ''} ·{' '}
                {report.personalOverlay.tara.guidance}
              </p>
            </div>
          )}

          {/* Significance & Guidance */}
          <div className="table-card">
            <h3 className="section-title">Traditional Significance &amp; Guidance</h3>
            <p className="cd-narrative">{report.significance}</p>
            <div className="dosha-kb-grid">
              <div className="verdict-callout verdict-cancelled">
                <div className="verdict-callout-head">
                  <Sparkles size={15} />
                  <span className="verdict-callout-title">Traditionally Best For</span>
                </div>
                <ul className="dosha-kb-list">
                  {report.bestFor.map((b, i) => (
                    <li key={i}>{b}</li>
                  ))}
                </ul>
              </div>
              <div className="verdict-callout verdict-active">
                <div className="verdict-callout-head">
                  <ShieldAlert size={15} />
                  <span className="verdict-callout-title">Traditionally Avoid / Pause</span>
                </div>
                <ul className="dosha-kb-list">
                  {report.avoidFor.length > 0 ? (
                    report.avoidFor.map((a, i) => <li key={i}>{a}</li>)
                  ) : (
                    <li>No major Tithi-specific restrictions apply at sunrise.</li>
                  )}
                </ul>
              </div>
            </div>
          </div>

          {/* Nearby Sacred Tithis (±18 Days) */}
          <div className="table-card">
            <div className="table-header-row">
              <div>
                <h3 className="section-title">Nearby Key Tithis (±18 Days)</h3>
                <p className="section-subtitle">
                  Jump directly to surrounding Ekadashi, Pradosh, Purnima &amp; Amavasya dates
                </p>
              </div>
            </div>
            <div className="tithi-nearby-grid">
              {report.nearbyKeyTithis.map((nt) => (
                <button
                  key={`${nt.dateStr}-${nt.label}`}
                  type="button"
                  className={`tithi-nearby-pill${nt.daysFromSelected < 0 ? ' is-past' : ''}`}
                  onClick={() => setDateStr(nt.dateStr)}
                >
                  <span className="mono tithi-nearby-date">{nt.dateStr}</span>
                  <strong>{nt.paksha} {nt.tithiName}</strong>
                  <span className="pada-chip">{nt.label}</span>
                  <span className="mono tithi-nearby-delta">
                    {nt.daysFromSelected > 0 ? `+${nt.daysFromSelected}d` : `${nt.daysFromSelected}d`}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <p className="dosha-disclaimer">
            Tithi is evaluated at local sunrise (Udaya Tithi convention) using VSOP87/ELP2000 lunar
            elongation. Regional Panchangs may vary by 1 day around Dashami-Viddha Ekadashi or
            timezone boundaries.
          </p>
        </>
      ) : (
        <div className="empty-state">
          <p>Select a valid calendar date to inspect its Tithi &amp; Panchang details.</p>
        </div>
      )}
    </div>
  );
}
