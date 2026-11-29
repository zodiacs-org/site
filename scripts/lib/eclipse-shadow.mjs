/**
 * The Moon's shadow axis on the Earth, for scripts/build-eclipse-visibility.mjs
 * and its test: the point where the line from the Sun's centre through the
 * Moon's centre meets the Earth's ellipsoid, built exactly as astronomy-engine
 * builds its greatest-eclipse point (MoonShadow and GeoidIntersect, which it
 * does not export), so it can be asked for at any instant.
 *
 * It also gives the fraction of the Sun's disc the Moon covers for one place
 * at any instant, as astronomy-engine gives it only at the local peak
 * (LocalMoonShadow, Obscuration and SolarEclipseObscuration, not exported),
 * and the most of the Sun the Moon covers there while the Sun is up.
 *
 * It installs the engine's clock (../lib/deltat-install.mjs, the same file) first, as every
 * direct importer of astronomy-engine does.
 */
import '../lib/deltat-install.mjs';
import {
  AngleBetween, Body, Equator, GeoMoon, GeoVector, Horizon, KM_PER_AU, ObserverVector, RotateVector, Rotation_EQJ_EQD,
  SiderealTime,
} from 'astronomy-engine';

export const EARTH_FLATTENING = 0.996647180302104; // astronomy-engine's b/a
export const EARTH_EQUATORIAL_RADIUS_KM = 6378.1366;
const DEG = Math.PI / 180;

/** Where the shadow axis meets the Earth at `time` (an AstroTime), or null when it misses. */
export function shadowAxisPoint(time) {
  const s = GeoVector(Body.Sun, time, true);
  const m = GeoMoon(time);
  const rot = Rotation_EQJ_EQD(time);
  // The axis runs from the Sun through the Moon; e is the lunacentric Earth.
  const v = RotateVector(rot, { x: m.x - s.x, y: m.y - s.y, z: m.z - s.z, t: time });
  const e = RotateVector(rot, { x: -m.x, y: -m.y, z: -m.z, t: time });
  // Kilometres, with z dilated so that the Earth becomes a sphere.
  const vx = v.x * KM_PER_AU, vy = v.y * KM_PER_AU, vz = (v.z * KM_PER_AU) / EARTH_FLATTENING;
  const ex = e.x * KM_PER_AU, ey = e.y * KM_PER_AU, ez = (e.z * KM_PER_AU) / EARTH_FLATTENING;
  const A = vx * vx + vy * vy + vz * vz;
  const B = -2 * (vx * ex + vy * ey + vz * ez);
  const C = ex * ex + ey * ey + ez * ez - EARTH_EQUATORIAL_RADIUS_KM ** 2;
  const radic = B * B - 4 * A * C;
  if (!(radic > 0)) return null;
  // The nearer intersection, on the day side.
  const u = (-B - Math.sqrt(radic)) / (2 * A);
  const px = u * vx - ex, py = u * vy - ey, pz = (u * vz - ez) * EARTH_FLATTENING;
  const proj = Math.hypot(px, py) * EARTH_FLATTENING * EARTH_FLATTENING;
  const lat = proj === 0 ? (pz > 0 ? 90 : -90) : Math.atan(pz / proj) / DEG;
  let lon = (Math.atan2(py, px) / DEG - 15 * SiderealTime(time)) % 360;
  if (lon <= -180) lon += 360;
  else if (lon > 180) lon -= 360;
  return { lat, lon };
}

/** Earth-fixed geocentric position of a place at sea level, in km. */
export function earthFixed(lat, lon) {
  const phi = lat * DEG;
  const e2 = 1 - EARTH_FLATTENING * EARTH_FLATTENING;
  const n = EARTH_EQUATORIAL_RADIUS_KM / Math.sqrt(1 - e2 * Math.sin(phi) ** 2);
  return [n * Math.cos(phi) * Math.cos(lon * DEG), n * Math.cos(phi) * Math.sin(lon * DEG), n * (1 - e2) * Math.sin(phi)];
}

const SUN_RADIUS_KM = 695700; // astronomy-engine's SUN_RADIUS_KM
const MOON_POLAR_RADIUS_KM = 1736; // astronomy-engine's MOON_POLAR_RADIUS_KM

/** The overlapping share of disc a (radius a) under disc b (radius b), centres c apart; astronomy-engine's Obscuration. */
function overlap(a, b, c) {
  if (c >= a + b) return 0;
  if (c === 0) return a <= b ? 1 : (b * b) / (a * a);
  const x = (a * a - b * b + c * c) / (2 * c);
  const radicand = a * a - x * x;
  if (radicand <= 0) return a <= b ? 1 : (b * b) / (a * a);
  const y = Math.sqrt(radicand);
  const lens1 = a * a * Math.acos(x / a) - x * y;
  const lens2 = b * b * Math.acos((c - x) / b) - (c - x) * y;
  return (lens1 + lens2) / (Math.PI * a * a);
}

/** The fraction of the Sun's disc the Moon covers, seen from `observer` at `time` (an AstroTime). */
export function obscurationAt(time, observer) {
  const pos = ObserverVector(time, observer, false);
  const s = GeoVector(Body.Sun, time, true);
  const m = GeoMoon(time);
  // Lunacentric observer and heliocentric Moon, then the heliocentric observer.
  const lo = { x: pos.x - m.x, y: pos.y - m.y, z: pos.z - m.z, t: time };
  const ho = { x: m.x - s.x + lo.x, y: m.y - s.y + lo.y, z: m.z - s.z + lo.z, t: time };
  const length = (v) => Math.hypot(v.x, v.y, v.z);
  const sunRadius = Math.asin(SUN_RADIUS_KM / KM_PER_AU / length(ho));
  const moonRadius = Math.asin(MOON_POLAR_RADIUS_KM / KM_PER_AU / length(lo));
  return Math.min(1, overlap(sunRadius, moonRadius, AngleBetween(lo, ho) * DEG));
}

/** The Sun's altitude with refraction, as astronomy-engine's local eclipse search reports it. */
export function sunAltitude(time, observer) {
  const eq = Equator(Body.Sun, time, observer, true, true);
  return Horizon(time, observer, eq.ra, eq.dec, 'normal').altitude;
}

/**
 * The most of the Sun the Moon covers at a place while the Sun is up, from a
 * LocalSolarEclipseInfo: the peak's own figure when the Sun is up at the
 * peak, otherwise the figure at sunrise or sunset inside the partial phase
 * (found to a second), since coverage grows towards the peak and shrinks
 * after it. 0 when the Sun is down for the whole eclipse.
 */
export function visibleObscuration(local, observer) {
  if (local.peak.altitude > 0) return local.obscuration;
  const crossing = (up, down) => {
    let a = up, b = down;
    for (let i = 0; i < 40 && Math.abs(b.ut - a.ut) > 1 / 86400; i += 1) {
      const mid = a.AddDays((b.ut - a.ut) / 2);
      if (sunAltitude(mid, observer) > 0) a = mid; else b = mid;
    }
    return obscurationAt(a, observer);
  };
  let best = 0;
  if (local.partial_begin.altitude > 0) best = Math.max(best, crossing(local.partial_begin.time, local.peak.time));
  if (local.partial_end.altitude > 0) best = Math.max(best, crossing(local.partial_end.time, local.peak.time));
  return best;
}
