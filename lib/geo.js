const R = 6371000;
const rad = (d) => (d * Math.PI) / 180;

export function haversineM(a, b) {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

export const haversineKm = (a, b) => haversineM(a, b) / 1000;

/** Evenly sample n+1 points along a straight line. */
export function sampleLine(a, b, n = 30) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    pts.push({ lat: a.lat + (b.lat - a.lat) * t, lng: a.lng + (b.lng - a.lng) * t });
  }
  return pts;
}

/** Thin out a polyline ([lat,lng] pairs or {lat,lng}) to at most `max` points for hazard/traffic sampling. */
export function thin(points, max = 120) {
  const pts = points.map((p) => (Array.isArray(p) ? { lat: p[0], lng: p[1] } : p));
  if (pts.length <= max) return pts;
  const step = (pts.length - 1) / (max - 1);
  return Array.from({ length: max }, (_, i) => pts[Math.round(i * step)]);
}
