export interface LocalDateTimeParts {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
  hour: number; // 0..23
  minute: number; // 0..59
  second: number; // 0..59
}

export interface ResolvedUtcResult {
  utcDate: Date;
  offsetMinutes: number; // East of UTC is positive (e.g. IST = +330, EDT = -240)
  offsetLabel: string; // e.g. UTC+05:30
}

/**
 * Parses YYYY-MM-DD and HH:MM[:SS] strings strictly into numeric parts.
 */
export function parseLocalDateTime(dateStr: string, timeStr: string): LocalDateTimeParts {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!dateMatch) {
    throw new Error('Please enter a valid birth date (YYYY-MM-DD).');
  }
  const timeMatch = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(timeStr.trim());
  if (!timeMatch) {
    throw new Error('Please enter a valid birth time (HH:MM or HH:MM:SS).');
  }

  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]);
  const day = Number(dateMatch[3]);
  const hour = Number(timeMatch[1]);
  const minute = Number(timeMatch[2]);
  const second = timeMatch[3] ? Number(timeMatch[3]) : 0;

  if (year < 1800 || year > 2200) {
    throw new Error('Birth year must be between 1800 and 2200.');
  }
  if (month < 1 || month > 12) throw new Error('Month must be between 1 and 12.');
  if (day < 1 || day > 31) throw new Error('Day must be between 1 and 31.');
  // Verify calendar day overflow (e.g. Feb 30)
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    throw new Error('The selected calendar date does not exist.');
  }
  if (hour < 0 || hour > 23) throw new Error('Hour must be between 0 and 23.');
  if (minute < 0 || minute > 59) throw new Error('Minute must be between 0 and 59.');
  if (second < 0 || second > 59) throw new Error('Second must be between 0 and 59.');

  return { year, month, day, hour, minute, second };
}

/**
 * Formats a UTC offset in minutes as "UTC+05:30" or "UTC-04:00".
 */
export function formatUtcOffset(offsetMinutes: number): string {
  const sign = offsetMinutes >= 0 ? '+' : '-';
  const abs = Math.abs(Math.round(offsetMinutes));
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  return `UTC${sign}${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/**
 * Extracts wall-clock date/time components of a UTC instant in an IANA timezone.
 */
function getZonedWallParts(utcDate: Date, timeZone: string): LocalDateTimeParts {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const parts = dtf.formatToParts(utcDate);
  const map: Record<string, number> = {};
  for (const part of parts) {
    if (part.type !== 'literal') {
      map[part.type] = Number(part.value);
    }
  }
  // Some ICU versions emit hour 24 for midnight
  const hour = map.hour === 24 ? 0 : map.hour;
  return {
    year: map.year,
    month: map.month,
    day: map.day,
    hour,
    minute: map.minute,
    second: map.second,
  };
}

/**
 * Computes timezone offset in minutes (local - UTC) at a given UTC instant.
 */
export function getTimeZoneOffsetMinutes(utcDate: Date, timeZone: string): number {
  const zoned = getZonedWallParts(utcDate, timeZone);
  const asUtcMs = Date.UTC(
    zoned.year,
    zoned.month - 1,
    zoned.day,
    zoned.hour,
    zoned.minute,
    zoned.second
  );
  // Strip milliseconds from utcDate for exact integer minute/second diff
  const roundedUtcMs = Math.floor(utcDate.getTime() / 1000) * 1000;
  return Math.round((asUtcMs - roundedUtcMs) / 60000);
}

/**
 * Checks whether an IANA timezone identifier is supported by the runtime.
 */
export function isValidTimeZone(timeZone: string): boolean {
  try {
    Intl.DateTimeFormat('en-US', { timeZone });
    return true;
  } catch {
    return false;
  }
}

/**
 * Converts a local birth date/time in a given IANA timezone to the exact UTC Date,
 * correctly resolving historical Daylight Saving Time transitions.
 */
export function localDateTimeToUtc(
  dateStr: string,
  timeStr: string,
  timeZone: string
): ResolvedUtcResult {
  if (!isValidTimeZone(timeZone)) {
    throw new Error(`Unsupported or invalid timezone: "${timeZone}".`);
  }
  const parts = parseLocalDateTime(dateStr, timeStr);
  const naiveUtcMs = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second
  );

  // Two-pass fixed-point iteration resolves DST boundaries cleanly
  let offsetMin = getTimeZoneOffsetMinutes(new Date(naiveUtcMs), timeZone);
  let candidateUtcMs = naiveUtcMs - offsetMin * 60000;
  const refinedOffsetMin = getTimeZoneOffsetMinutes(new Date(candidateUtcMs), timeZone);
  if (refinedOffsetMin !== offsetMin) {
    offsetMin = refinedOffsetMin;
    candidateUtcMs = naiveUtcMs - offsetMin * 60000;
  }

  return {
    utcDate: new Date(candidateUtcMs),
    offsetMinutes: offsetMin,
    offsetLabel: formatUtcOffset(offsetMin),
  };
}

/**
 * Common IANA timezones for quick manual selection / fallback.
 */
export const COMMON_TIMEZONES: readonly { value: string; label: string }[] = [
  { value: 'Asia/Kolkata', label: 'Asia/Kolkata (IST, UTC+05:30)' },
  { value: 'Asia/Kathmandu', label: 'Asia/Kathmandu (NPT, UTC+05:45)' },
  { value: 'Asia/Colombo', label: 'Asia/Colombo (IST, UTC+05:30)' },
  { value: 'Asia/Dhaka', label: 'Asia/Dhaka (BST, UTC+06:00)' },
  { value: 'Asia/Karachi', label: 'Asia/Karachi (PKT, UTC+05:00)' },
  { value: 'Asia/Dubai', label: 'Asia/Dubai (GST, UTC+04:00)' },
  { value: 'Asia/Singapore', label: 'Asia/Singapore (SGT, UTC+08:00)' },
  { value: 'Asia/Tokyo', label: 'Asia/Tokyo (JST, UTC+09:00)' },
  { value: 'Europe/London', label: 'Europe/London (GMT/BST)' },
  { value: 'Europe/Paris', label: 'Europe/Paris (CET/CEST)' },
  { value: 'Europe/Berlin', label: 'Europe/Berlin (CET/CEST)' },
  { value: 'America/New_York', label: 'America/New_York (EST/EDT)' },
  { value: 'America/Chicago', label: 'America/Chicago (CST/CDT)' },
  { value: 'America/Denver', label: 'America/Denver (MST/MDT)' },
  { value: 'America/Los_Angeles', label: 'America/Los_Angeles (PST/PDT)' },
  { value: 'America/Toronto', label: 'America/Toronto (EST/EDT)' },
  { value: 'Australia/Sydney', label: 'Australia/Sydney (AEST/AEDT)' },
  { value: 'Australia/Melbourne', label: 'Australia/Melbourne (AEST/AEDT)' },
  { value: 'Pacific/Auckland', label: 'Pacific/Auckland (NZST/NZDT)' },
  { value: 'UTC', label: 'UTC (UTC+00:00)' },
];
