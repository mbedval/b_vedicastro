import { useEffect, useRef, useState } from 'react';
import {
  Calendar,
  ChevronDown,
  ChevronUp,
  Clock,
  Globe,
  Loader2,
  MapPin,
  Sparkles,
  User,
} from 'lucide-react';
import { AYANAMSHA_OPTIONS } from '../astro/constants';
import { COMMON_TIMEZONES } from '../astro/timezone';
import type { AyanamshaType, BirthInput, CityResult, NodeType } from '../astro/types';
import { filterOfflineCities, searchCities } from '../data/cities';

interface BirthFormProps {
  value: BirthInput;
  onChange: (next: BirthInput) => void;
  onSubmit?: (input: BirthInput) => void;
  onLoadSample?: () => void;
  error?: string | null;
  title?: string;
  subtitle?: string;
  submitLabel?: string;
  sampleLabel?: string;
  namePlaceholder?: string;
  idPrefix?: string;
  headerSlot?: React.ReactNode;
  topSlot?: React.ReactNode;
  hideSubmit?: boolean;
  hideSettings?: boolean;
}

export function BirthForm({
  value,
  onChange,
  onSubmit,
  onLoadSample,
  error = null,
  title = 'Birth Details',
  subtitle = 'Enter exact local time and place of birth',
  submitLabel = 'Generate Kundali',
  sampleLabel = 'Sample',
  namePlaceholder = 'e.g. Aarav Sharma',
  idPrefix = 'birth',
  headerSlot,
  topSlot,
  hideSubmit = false,
  hideSettings = false,
}: BirthFormProps) {
  const [placeQuery, setPlaceQuery] = useState(value.placeLabel);
  const [suggestions, setSuggestions] = useState<CityResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [searchSource, setSearchSource] = useState<'online' | 'offline'>('offline');
  const [showManualCoords, setShowManualCoords] = useState(false);

  const dropdownRef = useRef<HTMLDivElement>(null);
  const skipNextFetchRef = useRef(true);

  // Sync external value changes (e.g. clicking Load Sample)
  useEffect(() => {
    if (value.placeLabel !== placeQuery) {
      skipNextFetchRef.current = true;
      setPlaceQuery(value.placeLabel);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value.placeLabel]);

  // Close dropdown on outside click
  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  // Debounced city search
  useEffect(() => {
    if (skipNextFetchRef.current) {
      skipNextFetchRef.current = false;
      return;
    }

    const q = placeQuery.trim();
    if (q.length < 2) {
      setSuggestions(filterOfflineCities(q, 8));
      setSearchSource('offline');
      setIsSearching(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await searchCities(q, controller.signal);
        setSuggestions(res.results);
        setSearchSource(res.source);
        setActiveIndex(-1);
      } catch (err) {
        if (!(err instanceof DOMException && err.name === 'AbortError')) {
          setSuggestions(filterOfflineCities(q, 8));
          setSearchSource('offline');
        }
      } finally {
        setIsSearching(false);
      }
    }, 280);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [placeQuery]);

  function selectCity(city: CityResult) {
    skipNextFetchRef.current = true;
    setPlaceQuery(city.label);
    setIsDropdownOpen(false);
    setActiveIndex(-1);
    onChange({
      ...value,
      placeLabel: city.label,
      latitude: city.latitude,
      longitude: city.longitude,
      timezone: city.timezone,
    });
  }

  function handlePlaceKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!isDropdownOpen || suggestions.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
    } else if (e.key === 'Enter' && activeIndex >= 0) {
      e.preventDefault();
      selectCity(suggestions[activeIndex]);
    } else if (e.key === 'Escape') {
      setIsDropdownOpen(false);
    }
  }

  function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    onSubmit?.(value);
  }

  function updateAyanamsha(ayanamsha: AyanamshaType) {
    const next = { ...value, ayanamsha };
    onChange(next);
  }

  function updateNodeType(nodeType: NodeType) {
    const next = { ...value, nodeType };
    onChange(next);
  }

  return (
    <form className="birth-form-card" onSubmit={handleFormSubmit} noValidate>
      <div className="form-header">
        <div>
          <h2 className="form-title">{title}</h2>
          <p className="form-subtitle">{subtitle}</p>
        </div>
        {headerSlot}
        {onLoadSample && (
          <button
            type="button"
            className="link-button"
            onClick={onLoadSample}
            title="Load sample birth details"
          >
            {sampleLabel}
          </button>
        )}
      </div>

      {topSlot}

      {/* Name */}
      <div className="field">
        <label htmlFor={`${idPrefix}-name-input`} className="field-label">
          <User size={14} /> Name <span className="optional-tag">optional</span>
        </label>
        <input
          id={`${idPrefix}-name-input`}
          type="text"
          className="input"
          placeholder={namePlaceholder}
          value={value.name}
          onChange={(e) => onChange({ ...value, name: e.target.value })}
        />
      </div>

      {/* Date & Time row */}
      <div className="field-row">
        <div className="field">
          <label htmlFor={`${idPrefix}-date-input`} className="field-label">
            <Calendar size={14} /> Date of Birth
          </label>
          <input
            id={`${idPrefix}-date-input`}
            type="date"
            className="input"
            value={value.date}
            min="1800-01-01"
            max="2200-12-31"
            required
            onChange={(e) => onChange({ ...value, date: e.target.value })}
          />
        </div>

        <div className="field">
          <label htmlFor={`${idPrefix}-time-input`} className="field-label">
            <Clock size={14} /> Time <span className="optional-tag">24h</span>
          </label>
          <input
            id={`${idPrefix}-time-input`}
            type="time"
            step="1"
            className="input"
            value={value.time}
            required
            onChange={(e) => onChange({ ...value, time: e.target.value })}
          />
        </div>
      </div>

      {/* Birth Place autocomplete */}
      <div className="field" ref={dropdownRef}>
        <label htmlFor={`${idPrefix}-place-input`} className="field-label">
          <MapPin size={14} /> Place of Birth
        </label>
        <div className="autocomplete-wrap">
          <input
            id={`${idPrefix}-place-input`}
            type="text"
            className="input"
            placeholder="Search city (e.g. Mumbai, Varanasi, London)..."
            value={placeQuery}
            autoComplete="off"
            aria-autocomplete="list"
            aria-expanded={isDropdownOpen}
            onFocus={() => {
              if (suggestions.length === 0) {
                setSuggestions(filterOfflineCities(placeQuery, 8));
              }
              setIsDropdownOpen(true);
            }}
            onChange={(e) => {
              const text = e.target.value;
              setPlaceQuery(text);
              setIsDropdownOpen(true);
            }}
            onKeyDown={handlePlaceKeyDown}
          />
          {isSearching && (
            <span className="input-spinner" aria-hidden="true">
              <Loader2 size={15} className="spin" />
            </span>
          )}

          {isDropdownOpen && suggestions.length > 0 && (
            <ul className="suggestions-list" role="listbox">
              {suggestions.map((city, idx) => (
                <li
                  key={`${city.label}-${city.latitude}-${city.longitude}`}
                  role="option"
                  aria-selected={idx === activeIndex}
                  className={`suggestion-item${idx === activeIndex ? ' is-active' : ''}`}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    selectCity(city);
                  }}
                >
                  <div className="suggestion-main">{city.label}</div>
                  <div className="suggestion-meta mono">
                    {city.latitude.toFixed(2)}°, {city.longitude.toFixed(2)}° · {city.timezone}
                  </div>
                </li>
              ))}
              <li className="suggestions-footer">
                {searchSource === 'online'
                  ? 'Results via Open-Meteo Geocoding'
                  : 'Major cities (offline list) · type to search worldwide'}
              </li>
            </ul>
          )}
        </div>

        {/* Resolved coordinate pill */}
        <div className="coord-pill mono">
          <Globe size={12} />
          <span>
            {value.latitude.toFixed(4)}°{value.latitude >= 0 ? 'N' : 'S'},{' '}
            {Math.abs(value.longitude).toFixed(4)}°{value.longitude >= 0 ? 'E' : 'W'}
          </span>
          <span className="sep">·</span>
          <span>{value.timezone}</span>
        </div>
      </div>

      {/* Manual coordinates & timezone toggle */}
      <button
        type="button"
        className="accordion-toggle"
        onClick={() => setShowManualCoords((prev) => !prev)}
      >
        <span>Adjust coordinates or timezone</span>
        {showManualCoords ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
      </button>

      {showManualCoords && (
        <div className="manual-coords-box">
          <div className="field-row">
            <div className="field">
              <label htmlFor={`${idPrefix}-lat-input`} className="field-label-sm">
                Latitude (−90 to +90)
              </label>
              <input
                id={`${idPrefix}-lat-input`}
                type="number"
                step="0.0001"
                min="-90"
                max="90"
                className="input input-sm mono"
                value={value.latitude}
                onChange={(e) =>
                  onChange({ ...value, latitude: Number(e.target.value) })
                }
              />
            </div>
            <div className="field">
              <label htmlFor={`${idPrefix}-lon-input`} className="field-label-sm">
                Longitude (−180 to +180)
              </label>
              <input
                id={`${idPrefix}-lon-input`}
                type="number"
                step="0.0001"
                min="-180"
                max="180"
                className="input input-sm mono"
                value={value.longitude}
                onChange={(e) =>
                  onChange({ ...value, longitude: Number(e.target.value) })
                }
              />
            </div>
          </div>
          <div className="field">
            <label htmlFor={`${idPrefix}-tz-select`} className="field-label-sm">
              IANA Timezone
            </label>
            <input
              id={`${idPrefix}-tz-select`}
              type="text"
              list={`${idPrefix}-common-tz-list`}
              className="input input-sm mono"
              value={value.timezone}
              onChange={(e) => onChange({ ...value, timezone: e.target.value })}
            />
            <datalist id={`${idPrefix}-common-tz-list`}>
              {COMMON_TIMEZONES.map((tz) => (
                <option key={tz.value} value={tz.value}>
                  {tz.label}
                </option>
              ))}
            </datalist>
          </div>
        </div>
      )}

      {!hideSettings && (
        <>
          <div className="form-divider" />

          {/* Calculation settings */}
          <div className="settings-row">
            <div className="field">
              <label htmlFor={`${idPrefix}-ayanamsha-select`} className="field-label-sm">
                Ayanamsha
              </label>
              <select
                id={`${idPrefix}-ayanamsha-select`}
                className="input input-sm"
                value={value.ayanamsha}
                onChange={(e) => updateAyanamsha(e.target.value as AyanamshaType)}
              >
                {AYANAMSHA_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <span className="field-label-sm">Rahu / Ketu Node</span>
              <div className="segmented segmented-sm" role="radiogroup" aria-label="Lunar node type">
                <button
                  type="button"
                  role="radio"
                  aria-checked={value.nodeType === 'mean'}
                  className={`seg-btn${value.nodeType === 'mean' ? ' is-active' : ''}`}
                  onClick={() => updateNodeType('mean')}
                >
                  Mean
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={value.nodeType === 'true'}
                  className={`seg-btn${value.nodeType === 'true' ? ' is-active' : ''}`}
                  onClick={() => updateNodeType('true')}
                >
                  True
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {error && (
        <div className="form-error" role="alert">
          {error}
        </div>
      )}

      {!hideSubmit && (
        <button type="submit" className="submit-btn">
          <Sparkles size={16} />
          {submitLabel}
        </button>
      )}
    </form>
  );
}
