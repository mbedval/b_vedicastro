import * as Astronomy from 'astronomy-engine';
import {
  AYANAMSHA_LABELS,
  computeAyanamsha,
  dateToJulianDayUT,
  formatDms,
  normalizeDeg,
} from './ayanamsha';
import { computeDignity, GRAHA_META, GRAHA_ORDER, NAKSHATRAS, RASHIS } from './constants';
import { localDateTimeToUtc } from './timezone';
import type {
  BirthInput,
  GrahaId,
  GrahaPosition,
  KundaliChart,
  LagnaInfo,
  NodeType,
} from './types';

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;
const NAKSHATRA_SPAN_DEG = 360 / 27; // 13° 20′ = 13.333333...°
const PADA_SPAN_DEG = NAKSHATRA_SPAN_DEG / 4; // 3° 20′ = 3.333333...°

const BODY_MAP: Partial<Record<GrahaId, Astronomy.Body>> = {
  Sun: Astronomy.Body.Sun,
  Moon: Astronomy.Body.Moon,
  Mars: Astronomy.Body.Mars,
  Mercury: Astronomy.Body.Mercury,
  Jupiter: Astronomy.Body.Jupiter,
  Venus: Astronomy.Body.Venus,
  Saturn: Astronomy.Body.Saturn,
};

/**
 * Returns the shortest signed angular difference (a - b) in [-180, +180].
 */
function signedAngleDiff(aDeg: number, bDeg: number): number {
  let d = (aDeg - bDeg) % 360;
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  return d;
}

/**
 * Computes the geocentric apparent ecliptic longitude (true ecliptic of date)
 * for a classical planet, Sun, or Moon using VSOP87/ELP2000 via astronomy-engine.
 */
function geocentricEclipticLongitude(body: Astronomy.Body, time: Astronomy.AstroTime): number {
  const vec = Astronomy.GeoVector(body, time, true);
  const ecl = Astronomy.Ecliptic(vec);
  return normalizeDeg(ecl.elon);
}

/**
 * Mean ascending lunar node (Rahu) tropical longitude in degrees (Meeus Ch. 47).
 */
function meanRahuTropicalLongitude(time: Astronomy.AstroTime): number {
  const t = time.tt / 36525.0;
  const omega =
    125.0445479 -
    1934.1362891 * t +
    0.0020754 * t * t +
    (t * t * t) / 467441.0 -
    (t * t * t * t) / 60616000.0;
  return normalizeDeg(omega);
}

/**
 * Converts a true ecliptic-of-date vector from spherical (elon, elat, dist) to Cartesian.
 */
function eclipticToCartesian(ecl: Astronomy.EclipticCoordinates): [number, number, number] {
  const lon = ecl.elon * DEG_TO_RAD;
  const lat = ecl.elat * DEG_TO_RAD;
  const r = Math.hypot(ecl.vec.x, ecl.vec.y, ecl.vec.z);
  const cosLat = Math.cos(lat);
  return [
    r * cosLat * Math.cos(lon),
    r * cosLat * Math.sin(lon),
    r * Math.sin(lat),
  ];
}

/**
 * True (osculating) ascending lunar node (Rahu) tropical longitude in degrees,
 * derived directly from the Moon's geocentric ecliptic position and velocity vectors:
 *   h = r × v   (specific angular momentum vector)
 *   n = ẑ × h = (-h_y, h_x, 0)   (ascending node line vector)
 */
function trueRahuTropicalLongitude(time: Astronomy.AstroTime): number {
  const dtDays = 60 / 86400; // ±60 seconds central difference
  const tMinus = time.AddDays(-dtDays);
  const tPlus = time.AddDays(dtDays);

  const eclNow = Astronomy.Ecliptic(Astronomy.GeoVector(Astronomy.Body.Moon, time, false));
  const eclMinus = Astronomy.Ecliptic(Astronomy.GeoVector(Astronomy.Body.Moon, tMinus, false));
  const eclPlus = Astronomy.Ecliptic(Astronomy.GeoVector(Astronomy.Body.Moon, tPlus, false));

  const r = eclipticToCartesian(eclNow);
  const rMinus = eclipticToCartesian(eclMinus);
  const rPlus = eclipticToCartesian(eclPlus);

  const v: [number, number, number] = [
    rPlus[0] - rMinus[0],
    rPlus[1] - rMinus[1],
    rPlus[2] - rMinus[2],
  ];

  // Cross product h = r × v
  const hx = r[1] * v[2] - r[2] * v[1];
  const hy = r[2] * v[0] - r[0] * v[2];

  // Ascending node n = (-hy, hx, 0)
  return normalizeDeg(Math.atan2(hx, -hy) * RAD_TO_DEG);
}

function getRahuTropical(time: Astronomy.AstroTime, nodeType: NodeType): number {
  return nodeType === 'true'
    ? trueRahuTropicalLongitude(time)
    : meanRahuTropicalLongitude(time);
}

/**
 * Computes the tropical ecliptic longitude of the Ascendant (Lagna / rising degree)
 * using Local Apparent Sidereal Time and True Obliquity of the Ecliptic.
 */
function computeTropicalAscendant(
  time: Astronomy.AstroTime,
  latitudeDeg: number,
  longitudeDeg: number
): { ascDeg: number; lstDeg: number; obliquityDeg: number } {
  // Clamp extreme polar latitudes to avoid tan(±90°) singularity
  const safeLat = Math.max(-89.5, Math.min(89.5, latitudeDeg));
  const gastHours = Astronomy.SiderealTime(time);
  const lstDeg = normalizeDeg(gastHours * 15.0 + longitudeDeg);
  const tilt = Astronomy.e_tilt(time);
  const obliquityDeg = tilt.tobl;

  const theta = lstDeg * DEG_TO_RAD;
  const eps = obliquityDeg * DEG_TO_RAD;
  const phi = safeLat * DEG_TO_RAD;

  const y = Math.cos(theta);
  const x = -(Math.sin(theta) * Math.cos(eps) + Math.tan(phi) * Math.sin(eps));
  const ascDeg = normalizeDeg(Math.atan2(y, x) * RAD_TO_DEG);

  return { ascDeg, lstDeg, obliquityDeg };
}

function getNakshatraInfo(siderealDeg: number): {
  nakshatraIndex: number;
  nakshatraName: string;
  nakshatraLord: GrahaId;
  pada: number;
} {
  const norm = normalizeDeg(siderealDeg);
  const nakshatraIndex = Math.min(26, Math.floor(norm / NAKSHATRA_SPAN_DEG));
  const offsetInNak = norm - nakshatraIndex * NAKSHATRA_SPAN_DEG;
  const pada = Math.min(4, Math.floor(offsetInNak / PADA_SPAN_DEG) + 1);
  const meta = NAKSHATRAS[nakshatraIndex];
  return {
    nakshatraIndex,
    nakshatraName: meta.name,
    nakshatraLord: meta.lord,
    pada,
  };
}

function isPlanetCombust(
  id: GrahaId,
  planetSiderealDeg: number,
  sunSiderealDeg: number,
  isRetrograde: boolean
): boolean {
  const orb = GRAHA_META[id].combustOrb;
  if (!orb) return false;
  const threshold = isRetrograde && orb.retrograde !== undefined ? orb.retrograde : orb.direct;
  const sep = Math.abs(signedAngleDiff(planetSiderealDeg, sunSiderealDeg));
  return sep <= threshold;
}

/**
 * Generates a complete, astronomically accurate Vedic Kundali (D1 Rashi chart)
 * for the given birth inputs.
 */
export function calculateKundali(input: BirthInput): KundaliChart {
  if (!Number.isFinite(input.latitude) || input.latitude < -90 || input.latitude > 90) {
    throw new Error('Latitude must be between -90° and +90°.');
  }
  if (!Number.isFinite(input.longitude) || input.longitude < -180 || input.longitude > 180) {
    throw new Error('Longitude must be between -180° and +180°.');
  }

  const { utcDate, offsetMinutes, offsetLabel } = localDateTimeToUtc(
    input.date,
    input.time,
    input.timezone
  );

  const time = Astronomy.MakeTime(utcDate);
  const julianDayUT = dateToJulianDayUT(utcDate);
  const ayanamshaValue = computeAyanamsha(time, input.ayanamsha);
  const ayanamshaDms = formatDms(ayanamshaValue);

  // Ascendant (Lagna)
  const { ascDeg: lagnaTrop, lstDeg, obliquityDeg } = computeTropicalAscendant(
    time,
    input.latitude,
    input.longitude
  );
  const lagnaSid = normalizeDeg(lagnaTrop - ayanamshaValue);
  const lagnaSignIndex = Math.floor(lagnaSid / 30);
  const lagnaDegreeInSign = lagnaSid - lagnaSignIndex * 30;
  const lagnaRashi = RASHIS[lagnaSignIndex];
  const lagnaNak = getNakshatraInfo(lagnaSid);

  const lagna: LagnaInfo = {
    tropicalLongitude: lagnaTrop,
    siderealLongitude: lagnaSid,
    signIndex: lagnaSignIndex,
    signName: lagnaRashi.name,
    signSanskrit: lagnaRashi.sanskrit,
    signLord: lagnaRashi.lord,
    degreeInSign: lagnaDegreeInSign,
    dmsInSign: formatDms(lagnaDegreeInSign),
    ...lagnaNak,
  };

  // Sample ±6 hours for accurate daily apparent longitude speed & retrograde detection
  const speedDtDays = 0.25;
  const tPrev = time.AddDays(-speedDtDays);
  const tNext = time.AddDays(speedDtDays);
  const sunTropNow = geocentricEclipticLongitude(Astronomy.Body.Sun, time);
  const sunSidNow = normalizeDeg(sunTropNow - ayanamshaValue);

  const rahuTropNow = getRahuTropical(time, input.nodeType);
  const rahuTropPrev = getRahuTropical(tPrev, input.nodeType);
  const rahuTropNext = getRahuTropical(tNext, input.nodeType);
  const rahuSpeed = signedAngleDiff(rahuTropNext, rahuTropPrev) / (2 * speedDtDays);

  const planets: GrahaPosition[] = GRAHA_ORDER.map((id) => {
    const meta = GRAHA_META[id];
    let tropicalLongitude: number;
    let speedDegPerDay: number;

    if (id === 'Rahu') {
      tropicalLongitude = rahuTropNow;
      speedDegPerDay = rahuSpeed;
    } else if (id === 'Ketu') {
      tropicalLongitude = normalizeDeg(rahuTropNow + 180);
      speedDegPerDay = rahuSpeed;
    } else {
      const body = BODY_MAP[id]!;
      tropicalLongitude = geocentricEclipticLongitude(body, time);
      const prevLon = geocentricEclipticLongitude(body, tPrev);
      const nextLon = geocentricEclipticLongitude(body, tNext);
      speedDegPerDay = signedAngleDiff(nextLon, prevLon) / (2 * speedDtDays);
    }

    const siderealLongitude = normalizeDeg(tropicalLongitude - ayanamshaValue);
    const signIndex = Math.floor(siderealLongitude / 30);
    const degreeInSign = siderealLongitude - signIndex * 30;
    const rashi = RASHIS[signIndex];
    const house = ((signIndex - lagnaSignIndex + 12) % 12) + 1;
    const nak = getNakshatraInfo(siderealLongitude);
    const isRetrograde =
      id === 'Sun' || id === 'Moon' ? false : speedDegPerDay < 0;
    const isCombust = isPlanetCombust(id, siderealLongitude, sunSidNow, isRetrograde);
    const dignity = computeDignity(id, signIndex, degreeInSign);

    return {
      id,
      sanskritName: meta.sanskritName,
      abbr: meta.abbr,
      symbol: meta.symbol,
      color: meta.color,
      tropicalLongitude,
      siderealLongitude,
      speedDegPerDay,
      isRetrograde,
      isCombust,
      signIndex,
      signName: rashi.name,
      signSanskrit: rashi.sanskrit,
      signLord: rashi.lord,
      degreeInSign,
      dmsInSign: formatDms(degreeInSign),
      house,
      ...nak,
      dignity,
    };
  });

  // Build Whole-Sign Houses (1..12) for North Indian chart
  const houses = Array.from({ length: 12 }, (_, idx) => {
    const house = idx + 1;
    const signIndex = (lagnaSignIndex + idx) % 12;
    const rashi = RASHIS[signIndex];
    return {
      house,
      signIndex,
      signNumber: rashi.number,
      signName: rashi.name,
      signSanskrit: rashi.sanskrit,
      signLord: rashi.lord,
      planets: planets.filter((p) => p.house === house),
    };
  });

  // Build Rashi buckets (0..11) for South Indian chart
  const rashis = RASHIS.map((rashi) => ({
    signIndex: rashi.index,
    signNumber: rashi.number,
    signName: rashi.name,
    signSanskrit: rashi.sanskrit,
    isLagna: rashi.index === lagnaSignIndex,
    planets: planets.filter((p) => p.signIndex === rashi.index),
  }));

  return {
    input,
    utcDate,
    julianDayUT,
    utcOffsetLabel: offsetLabel,
    utcOffsetMinutes: offsetMinutes,
    localSiderealTimeDeg: lstDeg,
    ayanamshaValue,
    ayanamshaDms,
    ayanamshaLabel: AYANAMSHA_LABELS[input.ayanamsha],
    obliquityDeg,
    lagna,
    planets,
    houses,
    rashis,
  };
}
