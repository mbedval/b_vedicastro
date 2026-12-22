import type { EventCategory, PhaseRating, ReferenceEvent } from '../astro/backtest';

const STORAGE_KEY = 'vedicastro.customBacktestEvents.v1';

type EventStoreMap = Record<string, ReferenceEvent[]>;

function loadMap(): EventStoreMap {
  try {
    if (typeof window === 'undefined') return {};
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as EventStoreMap) : {};
  } catch {
    return {};
  }
}

function saveMap(map: EventStoreMap): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore quota errors gracefully
  }
}

export function loadCustomEventsForSubject(subjectKey: string): ReferenceEvent[] {
  return loadMap()[subjectKey] ?? [];
}

export function addCustomEvent(
  subjectKey: string,
  payload: {
    eventDate: string;
    title: string;
    category: EventCategory;
    actualRating: PhaseRating;
    description: string;
  }
): ReferenceEvent[] {
  const map = loadMap();
  const nextItem: ReferenceEvent = {
    id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    eventDate: payload.eventDate,
    title: payload.title.trim(),
    category: payload.category,
    actualRating: payload.actualRating,
    description: payload.description.trim() || 'User-logged milestone for backtest calibration.',
    isCustom: true,
  };
  const nextList = [...(map[subjectKey] ?? []), nextItem].sort((a, b) =>
    a.eventDate.localeCompare(b.eventDate)
  );
  map[subjectKey] = nextList;
  saveMap(map);
  return nextList;
}

export function deleteCustomEvent(subjectKey: string, eventId: string | number): ReferenceEvent[] {
  const map = loadMap();
  const nextList = (map[subjectKey] ?? []).filter((e) => e.id !== eventId);
  map[subjectKey] = nextList;
  saveMap(map);
  return nextList;
}
