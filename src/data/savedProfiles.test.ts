import { describe, expect, it } from 'vitest';
import { calculateKundali } from '../astro/kundali';
import {
  clearSavedProfiles,
  deleteSavedProfile,
  exportProfilesJson,
  importProfilesJson,
  loadSavedProfiles,
  profileToBirthInput,
  saveProfileFromChart,
  updateProfileById,
} from './savedProfiles';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

describe('Saved Kundali profiles store', () => {
  it('saves, deduplicates, deletes, and converts profiles cleanly', () => {
    const storage = createMemoryStorage();
    const chart1 = calculateKundali({
      name: 'Aarav',
      date: '1990-11-18',
      time: '07:45:00',
      placeLabel: 'Jaipur, Rajasthan, India',
      latitude: 26.9124,
      longitude: 75.7873,
      timezone: 'Asia/Kolkata',
      ayanamsha: 'lahiri',
      nodeType: 'mean',
    });

    const first = saveProfileFromChart(chart1, storage);
    expect(first.updated).toBe(false);
    expect(first.profiles).toHaveLength(1);
    expect(first.saved.displayName).toBe('Aarav');
    expect(first.saved.lagnaSign).toBe(chart1.lagna.signName);

    // Re-saving identical birth details updates instead of duplicating
    const dup = saveProfileFromChart(chart1, storage);
    expect(dup.updated).toBe(true);
    expect(dup.profiles).toHaveLength(1);
    expect(dup.profiles[0].id).toBe(first.saved.id);

    // Blank name gets a readable fallback label
    const unnamedChart = calculateKundali({
      name: '',
      date: '1980-05-17',
      time: '08:50:00',
      placeLabel: 'Nawalgarh, Rajasthan, India',
      latitude: 27.8518,
      longitude: 75.274,
      timezone: 'Asia/Kolkata',
      ayanamsha: 'lahiri',
      nodeType: 'mean',
    });
    const second = saveProfileFromChart(unnamedChart, storage);
    expect(second.profiles).toHaveLength(2);
    expect(second.saved.displayName).toBe('1980-05-17 · Nawalgarh');
    expect(second.profiles[0].id).toBe(second.saved.id); // most recent first

    // Convert back with overridden ayanamsha/node settings
    const converted = profileToBirthInput(first.saved, { ayanamsha: 'kp', nodeType: 'true' });
    expect(converted.ayanamsha).toBe('kp');
    expect(converted.nodeType).toBe('true');
    expect(converted.name).toBe('Aarav');

    // Delete & clear
    const afterDelete = deleteSavedProfile(first.saved.id, storage);
    expect(afterDelete).toHaveLength(1);
    expect(clearSavedProfiles(storage)).toHaveLength(0);
    expect(loadSavedProfiles(storage)).toHaveLength(0);
  });

  it('recovers safely from corrupted storage data', () => {
    const storage = createMemoryStorage();
    storage.setItem('vedicastro.savedProfiles.v1', '{invalid-json');
    expect(loadSavedProfiles(storage)).toEqual([]);
  });

  it('updates a profile in-place and supports deduplicated JSON export/import', () => {
    const storageA = createMemoryStorage();
    const storageB = createMemoryStorage();

    const chart = calculateKundali({
      name: 'Mukesh',
      date: '1980-05-17',
      time: '08:50:00',
      placeLabel: 'Nawalgarh, Rajasthan, India',
      latitude: 27.8518,
      longitude: 75.274,
      timezone: 'Asia/Kolkata',
      ayanamsha: 'lahiri',
      nodeType: 'mean',
    });
    const saved = saveProfileFromChart(chart, storageA).saved;

    const renamedChart = calculateKundali({
      ...chart.input,
      name: 'Mukesh S.',
    });
    const upd = updateProfileById(saved.id, renamedChart, storageA);
    expect(upd.updated?.id).toBe(saved.id);
    expect(upd.updated?.displayName).toBe('Mukesh S.');

    const json = exportProfilesJson(upd.profiles);
    const imp1 = importProfilesJson(json, storageB);
    expect(imp1.added).toBe(1);
    expect(imp1.skipped).toBe(0);
    expect(imp1.profiles[0].displayName).toBe('Mukesh S.');

    // Re-importing same backup skips duplicates cleanly
    const imp2 = importProfilesJson(json, storageB);
    expect(imp2.added).toBe(0);
    expect(imp2.skipped).toBe(1);
    expect(imp2.profiles).toHaveLength(1);
  });
});
