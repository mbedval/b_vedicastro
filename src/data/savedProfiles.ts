import { formatProfileName } from '../astro/naming';
import type { BirthInput, KundaliChart } from '../astro/types';

export { formatProfileName };

export interface SavedProfile extends BirthInput {
  id: string;
  displayName: string;
  savedAt: string; // ISO timestamp
  lagnaSign: string;
  moonSign: string;
  nakshatraName: string;
}

const STORAGE_KEY = 'vedicastro.savedProfiles.v1';

function makeProfileId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `p_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function deriveDisplayName(input: BirthInput): string {
  const formatted = formatProfileName(input.name);
  if (formatted) return formatted;
  const shortPlace = input.placeLabel.split(',')[0]?.trim() || 'Unknown place';
  return `${input.date} · ${formatProfileName(shortPlace)}`;
}

export function buildProfileSignature(input: BirthInput): string {
  return [
    deriveDisplayName(input).toLowerCase(),
    input.date.trim(),
    input.time.trim().slice(0, 5), // match HH:MM
    input.placeLabel.trim().toLowerCase(),
  ].join('|');
}

function getStorage(customStorage?: Storage): Storage | null {
  if (customStorage) return customStorage;
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function loadSavedProfiles(customStorage?: Storage): SavedProfile[] {
  const storage = getStorage(customStorage);
  if (!storage) return [];
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is SavedProfile =>
          item &&
          typeof item === 'object' &&
          typeof item.id === 'string' &&
          typeof item.date === 'string' &&
          typeof item.time === 'string' &&
          typeof item.latitude === 'number' &&
          typeof item.longitude === 'number' &&
          typeof item.timezone === 'string'
      )
      .map((item) => ({
        ...item,
        name: formatProfileName(item.name || ''),
        displayName: formatProfileName(item.displayName || deriveDisplayName(item)),
      }));
  } catch {
    return [];
  }
}

function persistProfiles(profiles: SavedProfile[], customStorage?: Storage): void {
  const storage = getStorage(customStorage);
  if (!storage) return;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(profiles));
  } catch {
    // Ignore storage quota/access errors gracefully
  }
}

/**
 * Saves or updates a Kundali chart in the persistent user list.
 * Deduplicates by (displayName, date, HH:MM, placeLabel) and moves the saved entry to the top.
 */
export function saveProfileFromChart(
  chart: KundaliChart,
  customStorage?: Storage
): { profiles: SavedProfile[]; saved: SavedProfile; updated: boolean } {
  const existing = loadSavedProfiles(customStorage);
  const moon = chart.planets.find((p) => p.id === 'Moon')!;
  const sig = buildProfileSignature(chart.input);
  const existingIndex = existing.findIndex((p) => buildProfileSignature(p) === sig);
  const displayName = deriveDisplayName(chart.input);

  const entry: SavedProfile = {
    ...chart.input,
    name: formatProfileName(chart.input.name),
    id: existingIndex >= 0 ? existing[existingIndex].id : makeProfileId(),
    displayName,
    savedAt: new Date().toISOString(),
    lagnaSign: chart.lagna.signName,
    moonSign: moon.signName,
    nakshatraName: moon.nakshatraName,
  };

  const next = [entry, ...existing.filter((_, idx) => idx !== existingIndex)];
  persistProfiles(next, customStorage);
  return { profiles: next, saved: entry, updated: existingIndex >= 0 };
}

export function deleteSavedProfile(
  id: string,
  customStorage?: Storage
): SavedProfile[] {
  const next = loadSavedProfiles(customStorage).filter((p) => p.id !== id);
  persistProfiles(next, customStorage);
  return next;
}

/**
 * Updates an existing saved profile in-place by its ID using a freshly computed Kundali chart.
 */
export function updateProfileById(
  id: string,
  chart: KundaliChart,
  customStorage?: Storage
): { profiles: SavedProfile[]; updated: SavedProfile | null } {
  const existing = loadSavedProfiles(customStorage);
  const idx = existing.findIndex((p) => p.id === id);
  if (idx < 0) return { profiles: existing, updated: null };

  const moon = chart.planets.find((p) => p.id === 'Moon')!;
  const entry: SavedProfile = {
    ...chart.input,
    name: formatProfileName(chart.input.name),
    id,
    displayName: deriveDisplayName(chart.input),
    savedAt: new Date().toISOString(),
    lagnaSign: chart.lagna.signName,
    moonSign: moon.signName,
    nakshatraName: moon.nakshatraName,
  };
  const next = existing.map((p) => (p.id === id ? entry : p));
  persistProfiles(next, customStorage);
  return { profiles: next, updated: entry };
}

/**
 * Serializes all saved profiles into a portable JSON backup string.
 */
export function exportProfilesJson(profiles: SavedProfile[]): string {
  return JSON.stringify(
    {
      format: 'vedicastro-profiles-v1',
      exportedAt: new Date().toISOString(),
      profiles,
    },
    null,
    2
  );
}

/**
 * Merges imported profiles from a JSON backup string, deduplicating by signature.
 */
export function importProfilesJson(
  rawJson: string,
  customStorage?: Storage
): { profiles: SavedProfile[]; added: number; skipped: number } {
  const parsed = JSON.parse(rawJson);
  const incoming: unknown[] = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed?.profiles)
    ? parsed.profiles
    : [];

  if (!Array.isArray(incoming)) {
    throw new Error('Invalid profile backup format.');
  }

  const existing = loadSavedProfiles(customStorage);
  const sigSet = new Set(existing.map((p) => buildProfileSignature(p)));
  const additions: SavedProfile[] = [];
  let skipped = 0;

  for (const item of incoming) {
    if (
      !item ||
      typeof item !== 'object' ||
      typeof (item as SavedProfile).date !== 'string' ||
      typeof (item as SavedProfile).time !== 'string' ||
      typeof (item as SavedProfile).latitude !== 'number' ||
      typeof (item as SavedProfile).longitude !== 'number' ||
      typeof (item as SavedProfile).timezone !== 'string'
    ) {
      skipped += 1;
      continue;
    }
    const p = item as SavedProfile;
    const sig = buildProfileSignature(p);
    if (sigSet.has(sig)) {
      skipped += 1;
      continue;
    }
    sigSet.add(sig);
    additions.push({
      ...p,
      id: p.id && !existing.some((e) => e.id === p.id) ? p.id : makeProfileId(),
      name: formatProfileName(p.name || ''),
      displayName: formatProfileName(p.displayName || deriveDisplayName(p)),
      savedAt: p.savedAt || new Date().toISOString(),
      lagnaSign: p.lagnaSign || 'Aries',
      moonSign: p.moonSign || 'Aries',
      nakshatraName: p.nakshatraName || 'Ashwini',
    });
  }

  const next = [...additions, ...existing];
  persistProfiles(next, customStorage);
  return { profiles: next, added: additions.length, skipped };
}

export function clearSavedProfiles(customStorage?: Storage): SavedProfile[] {
  persistProfiles([], customStorage);
  return [];
}

export function profileToBirthInput(
  profile: SavedProfile,
  overrideSettings?: Pick<BirthInput, 'ayanamsha' | 'nodeType'>
): BirthInput {
  return {
    name: formatProfileName(profile.name || profile.displayName),
    date: profile.date,
    time: profile.time,
    placeLabel: profile.placeLabel,
    latitude: profile.latitude,
    longitude: profile.longitude,
    timezone: profile.timezone,
    ayanamsha: overrideSettings?.ayanamsha ?? profile.ayanamsha,
    nodeType: overrideSettings?.nodeType ?? profile.nodeType,
  };
}
