const D2R = Math.PI / 180;

function getDayOfYear(date: Date): number {
  const start = new Date(date.getFullYear(), 0, 0);
  return Math.floor((date.getTime() - start.getTime()) / 86_400_000);
}

/** Solar declination in degrees for the given UTC date. */
export function getSolarDeclination(date: Date): number {
  return 23.45 * Math.sin(((360 / 365) * (getDayOfYear(date) - 81)) * D2R);
}

/** Longitude where the sun is directly overhead right now. */
function getSubsolarLongitude(date: Date): number {
  const utcH =
    date.getUTCHours() +
    date.getUTCMinutes() / 60 +
    date.getUTCSeconds() / 3600;
  return (12 - utcH) * 15;
}

/** True when the sun is below the horizon at (lat, lng). */
export function isNightAt(lat: number, lng: number, date: Date): boolean {
  const decRad = getSolarDeclination(date) * D2R;
  const ha = (lng - getSubsolarLongitude(date)) * D2R;
  const latRad = lat * D2R;
  const altitude = Math.asin(
    Math.sin(latRad) * Math.sin(decRad) +
      Math.cos(latRad) * Math.cos(decRad) * Math.cos(ha)
  );
  return altitude < 0;
}

type GeoPolygonFeature = {
  type: "Feature";
  geometry: { type: "Polygon"; coordinates: [number, number][][] };
  properties: null;
};

/**
 * Returns a GeoJSON polygon covering the night side of Earth at the given time.
 * Coordinates are [longitude, latitude] as required by GeoJSON.
 */
export function getNightPolygon(date: Date): GeoPolygonFeature {
  let dec = getSolarDeclination(date);
  // Avoid tan(dec)→0 near equinox
  if (Math.abs(dec) < 0.1) dec = dec < 0 ? -0.1 : 0.1;
  const decRad = dec * D2R;
  const lonSun = getSubsolarLongitude(date);

  // Terminator: for each longitude, the latitude where altitude = 0
  const terminator: [number, number][] = [];
  for (let lon = -180; lon <= 180; lon += 2) {
    const ha = (lon - lonSun) * D2R;
    const lat =
      Math.atan(-Math.cos(ha) / Math.tan(decRad)) / D2R;
    terminator.push([lon, Math.max(-89.9, Math.min(89.9, lat))]);
  }

  // Close the polygon around the pole that is currently in darkness
  const coords: [number, number][] =
    dec >= 0
      ? [[-180, -90], ...terminator, [180, -90], [-180, -90]]   // south pole in night (northern summer)
      : [[-180, 90], ...terminator, [180, 90], [-180, 90]];     // north pole in night (southern summer)

  return {
    type: "Feature",
    geometry: { type: "Polygon", coordinates: [coords] },
    properties: null,
  };
}
