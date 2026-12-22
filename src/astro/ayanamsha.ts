import * as Astronomy from 'astronomy-engine';
import type { AyanamshaType, DmsValue } from './types';

const DEG_PER_ARCSEC = 1 / 3600;

/**
 * Normalizes an angle in degrees to [0, 360).
 */
export function normalizeDeg(deg: number): number {
  const m = deg % 360;
  return m < 0 ? m + 360 : m;
}

/**
 * Converts decimal degrees to Degrees / Minutes / Seconds with clean carry-over
 * (e.g. 14° 59′ 59.9″ rounds to 15° 00′ 00″ instead of 14° 59′ 60″).
 */
export function formatDms(deg: number): DmsValue {
  const totalSeconds = Math.round(normalizeDeg(deg) * 3600);
  const degrees = Math.floor(totalSeconds / 3600);
  const rem = totalSeconds % 3600;
  const minutes = Math.floor(rem / 60);
  const seconds = rem % 60;

  const minStr = String(minutes).padStart(2, '0');
  const secStr = String(seconds).padStart(2, '0');
  return {
    degrees,
    minutes,
    seconds,
    formatted: `${degrees}° ${minStr}′ ${secStr}″`,
    short: `${degrees}°${minStr}′`,
  };
}

/**
 * Converts a JS Date (UTC) to Julian Day UT.
 */
export function dateToJulianDayUT(date: Date): number {
  return date.getTime() / 86400000 + 2440587.5;
}

/**
 * IAU 1976 Lieske general precession in longitude p(T) in degrees
 * accumulated from J2000.0 (JD 2451545.0).
 * T is Julian centuries of TT since J2000.0.
 */
export function generalPrecessionDeg(tCenturies: number): number {
  const arcsec =
    5029.0966 * tCenturies +
    1.11113 * tCenturies * tCenturies -
    0.000006 * tCenturies * tCenturies * tCenturies;
  return arcsec * DEG_PER_ARCSEC;
}

/**
 * Mean ayanamsha values at J2000.0 (JD 2451545.0, TT) in degrees.
 *
 * - Lahiri (Chitrapaksha): 23° 51′ 25.5324″ mean at J2000.0
 *   (matches Indian Astronomical Ephemeris anchor of 23° 15′ 00.658″ true on 1956-03-21
 *   and Swiss Ephemeris SE_SIDM_LAHIRI within ~1 arcsecond across modern centuries).
 * - KP (Krishnamurti New / KPNA): ~5′ 26″ less than Lahiri (classic 1900 epoch 22° 22′ 23″).
 * - B.V. Raman: 22° 25′ 08″ mean at J2000.0 (standard SE_SIDM_RAMAN anchor).
 */
const MEAN_AYANAMSHA_J2000_DEG: Record<AyanamshaType, number> = {
  lahiri: 23 + 51 / 60 + 25.5324 / 3600,
  kp: 23 + 45 / 60 + 59.5 / 3600,
  raman: 22 + 25 / 60 + 8.0 / 3600,
};

export const AYANAMSHA_LABELS: Record<AyanamshaType, string> = {
  lahiri: 'Lahiri (Chitrapaksha)',
  kp: 'KP (Krishnamurti)',
  raman: 'B.V. Raman',
};

/**
 * Computes the true (nutation-adjusted) ayanamsha in degrees for the given AstroTime.
 *
 * Note: astronomy-engine `e_tilt(time).dpsi` returns nutation in longitude in arcseconds.
 * Adding `dpsi / 3600` aligns the mean precession baseline with the apparent (true)
 * equinox of date used by `Astronomy.Ecliptic()` and `Astronomy.SiderealTime()`.
 */
export function computeAyanamsha(time: Astronomy.AstroTime, type: AyanamshaType): number {
  // time.tt is days since J2000.0 in Terrestrial Time
  const tCenturies = time.tt / 36525.0;
  const meanAyan = MEAN_AYANAMSHA_J2000_DEG[type] + generalPrecessionDeg(tCenturies);
  const tilt = Astronomy.e_tilt(time);
  const nutationInLonDeg = tilt.dpsi * DEG_PER_ARCSEC;
  return meanAyan + nutationInLonDeg;
}

/**
 * Computes the mean (without nutation) ayanamsha in degrees — useful for reference/comparison.
 */
export function computeMeanAyanamsha(time: Astronomy.AstroTime, type: AyanamshaType): number {
  const tCenturies = time.tt / 36525.0;
  return MEAN_AYANAMSHA_J2000_DEG[type] + generalPrecessionDeg(tCenturies);
}
