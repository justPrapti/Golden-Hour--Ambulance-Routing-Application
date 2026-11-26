// SIMULATED traffic + hazard model. This is NOT live traffic. It exists so the matching logic can be
// demonstrated end-to-end; a real deployment would swap `peakFactor` / zones for a traffic provider feed
// (e.g. Mumbai Traffic Police / commercial API) behind the same `evaluatePath` interface.
import { haversineM } from "./geo.js";

/** Congestion intensity 0..1 for an IST hour (0-24). Pure; also used by the what-if ETA charts. */
export function peakAtHour(h, sunday = false) {
  let f;
  if ((h >= 8 && h < 11) || (h >= 17 && h < 21)) f = 1;
  else if ((h >= 7 && h < 8) || (h >= 11 && h < 12) || (h >= 16 && h < 17) || (h >= 21 && h < 22)) f = 0.6;
  else if (h >= 12 && h < 16) f = 0.4;
  else f = 0.15;
  return sunday ? f * 0.6 : f;
}

/** Time-of-day congestion intensity 0..1 in IST. profile: AUTO | PEAK | OFFPEAK */
export function peakFactor(profile = "AUTO", now = new Date()) {
  if (profile === "PEAK") return 1;
  if (profile === "OFFPEAK") return 0.15;
  const ist = new Date(now.toLocaleString("en-US", { timeZone: "Asia/Kolkata" }));
  return peakAtHour(ist.getHours() + ist.getMinutes() / 60, ist.getDay() === 0);
}

export function peakLabel(f) {
  return f >= 0.9 ? "Peak hour" : f >= 0.5 ? "Shoulder hours" : f >= 0.3 ? "Midday" : "Off-peak";
}

/**
 * Evaluate a path (array of {lat,lng}) against congestion zones and road hazards.
 * @returns {{multiplier:number, zonesHit:string[], hazardsHit:{name:string,kind:string,severity:number,impassable:boolean}[], blocked:boolean}}
 */
export function evaluatePath(points, { zones, hazards, peak, origin = null, originToleranceM = 400 }) {
  let congSum = 0;
  const zoneNames = new Map();
  const hazHit = new Map();
  for (const p of points) {
    // The ambulance is already at the origin, so a hazard right under it cannot be "routed around".
    const nearOrigin = origin && haversineM(p, origin) <= originToleranceM;
    let best = 0;
    for (const z of zones) {
      if (haversineM(p, z) <= z.radiusM) {
        best = Math.max(best, z.severity);
        zoneNames.set(z.name, (zoneNames.get(z.name) || 0) + 1);
      }
    }
    congSum += best;
    for (const hz of nearOrigin ? [] : hazards) {
      if (haversineM(p, hz) <= hz.radiusM) {
        hazHit.set(hz.id ?? hz.name, { name: hz.name, kind: hz.kind, severity: hz.severity, impassable: hz.severity >= 0.8 });
      }
    }
  }
  const avg = points.length ? congSum / points.length : 0;
  const multiplier = 1 + avg * 2.2 * peak;
  const hazardsHit = [...hazHit.values()];
  return {
    multiplier,
    zonesHit: [...zoneNames.entries()].sort((a, b) => b[1] - a[1]).map(([n]) => n),
    hazardsHit,
    blocked: hazardsHit.some((h) => h.impassable),
  };
}
