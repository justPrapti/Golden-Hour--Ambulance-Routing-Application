// OSRM client with graceful fallback. OSRM returns FREE-FLOW durations; congestion is layered on in traffic.js.
import { haversineKm } from "./geo.js";

const OSRM = process.env.OSRM_URL || "https://router.project-osrm.org";
const TIMEOUT_MS = 6000;

async function getJson(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS), headers: { "User-Agent": "golden-hour-prototype" }, cache: "no-store" });
  if (!res.ok) throw new Error(`OSRM ${res.status}`);
  return res.json();
}

/** Straight-line fallback: 1.35 detour factor at ~28 km/h urban ambulance speed. Clearly labelled ESTIMATE. */
export function estimateLeg(from, to) {
  const crow = haversineKm(from, to);
  const distanceKm = crow * 1.35;
  return { distanceKm, baseMin: (distanceKm / 28) * 60, source: "ESTIMATE" };
}

/** One request -> durations/distances from origin to every hospital. Returns null if OSRM is unreachable. */
export async function osrmTable(origin, targets) {
  try {
    const coords = [origin, ...targets].map((p) => `${p.lng},${p.lat}`).join(";");
    const j = await getJson(`${OSRM}/table/v1/driving/${coords}?sources=0&annotations=duration,distance`);
    if (j.code !== "Ok") return null;
    return targets.map((_, i) => {
      const d = j.durations?.[0]?.[i + 1];
      const m = j.distances?.[0]?.[i + 1];
      return d == null ? null : { baseMin: d / 60, distanceKm: (m ?? 0) / 1000, source: "OSRM" };
    });
  } catch {
    return null;
  }
}

/** Primary + alternative routes with geometry as [lat,lng] pairs. Returns null on failure. */
export async function osrmRoutes(from, to) {
  try {
    const j = await getJson(
      `${OSRM}/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}?alternatives=true&overview=full&geometries=geojson`,
    );
    if (j.code !== "Ok" || !j.routes?.length) return null;
    return j.routes.map((r) => ({
      distanceKm: r.distance / 1000,
      baseMin: r.duration / 60,
      coords: r.geometry.coordinates.map(([lng, lat]) => [lat, lng]),
    }));
  } catch {
    return null;
  }
}
