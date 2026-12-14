// Orchestrates: load data -> OSRM table -> traffic/hazard adjust -> prelim score -> real routes for top
// candidates (hazard check on actual geometry) -> final score. Pure scoring lives in engine/scoring.js.
import { prisma, hydrateHospital, getSettings, activeHazards, j } from "./db.js";
import { recommend } from "./engine/scoring.js";
import { estimateLeg, osrmTable, osrmRoutes } from "./routing.js";
import { evaluatePath, peakFactor, peakLabel } from "./traffic.js";
import { sampleLine, thin } from "./geo.js";
import { TRAFFIC_ZONES } from "./seed.mjs";
import { predictBedAtArrival } from "./ai/availability.js";
import { keepSimulatedFeedCurrent } from "./feed.js";

const CANDIDATES = 5;

export async function runMatching(c, { excluded = [] } = {}) {
  await keepSimulatedFeedCurrent();
  const [rows, settings] = await Promise.all([
    prisma.hospital.findMany({ include: { specialists: true } }),
    getSettings(),
  ]);
  const hospitals = rows.map(hydrateHospital);
  const hazards = await activeHazards(settings);
  const peak = peakFactor(settings.trafficProfile);
  const origin = { lat: c.lat, lng: c.lng };
  const ctx = { zones: TRAFFIC_ZONES, hazards, peak, origin };
  const caseInput = {
    type: c.type, severity: c.severity, requiredSpecialist: c.requiredSpecialist,
    extraRequirements: Array.isArray(c.extraRequirements) ? c.extraRequirements : j(c.extraRequirements, []),
  };

  // 1. Base (free-flow) legs: OSRM table, else straight-line estimate.
  const table = await osrmTable(origin, hospitals);
  const travel = {};
  hospitals.forEach((h, i) => {
    const leg = table?.[i] ?? estimateLeg(origin, h);
    const ev = evaluatePath(sampleLine(origin, h), ctx);
    travel[h.id] = {
      distanceKm: leg.distanceKm, baseMin: leg.baseMin, adjustedMin: leg.baseMin * ev.multiplier,
      trafficMultiplier: ev.multiplier, zonesHit: ev.zonesHit, hazardsHit: ev.hazardsHit.map((x) => ({ ...x, impassable: false })),
      blocked: false, source: leg.source, routes: null,
    };
  });

  const predictBed = (x) => predictBedAtArrival({ ...x, peak });
  const args = { case: caseInput, hospitals, weights: settings.weights, excluded, predictBed };
  let result = recommend({ ...args, travel });

  // 2. Real route geometry for the best candidates + nearest hospital -> accurate hazard/traffic check.
  const nearestId = result.nearest?.hospitalId;
  const ids = new Set([...result.ranked.slice(0, CANDIDATES).map((r) => r.hospitalId), nearestId].filter(Boolean));
  await Promise.all(
    [...ids].map(async (id) => {
      const h = hospitals.find((x) => x.id === id);
      const routes = await osrmRoutes(origin, h);
      if (!routes) return; // keep estimate; flagged via source
      const evaluated = routes.map((r) => {
        const ev = evaluatePath(thin(r.coords, 140), ctx);
        return { coords: r.coords, distanceKm: r.distanceKm, baseMin: r.baseMin, adjustedMin: r.baseMin * ev.multiplier,
          zonesHit: ev.zonesHit, hazardsHit: ev.hazardsHit, blocked: ev.blocked, trafficMultiplier: ev.multiplier };
      });
      // Prefer a passable route; among those, the fastest after congestion.
      const ranked = [...evaluated].sort((a, b) => Number(a.blocked) - Number(b.blocked) || a.adjustedMin - b.adjustedMin);
      const chosen = ranked[0];
      evaluated.forEach((r) => (r.selected = r === chosen));
      travel[id] = {
        distanceKm: chosen.distanceKm, baseMin: chosen.baseMin, adjustedMin: chosen.adjustedMin,
        trafficMultiplier: chosen.trafficMultiplier, zonesHit: chosen.zonesHit, hazardsHit: chosen.hazardsHit,
        blocked: chosen.blocked, source: "OSRM", routes: evaluated,
      };
    }),
  );
  result = recommend({ ...args, travel });

  // Attach route geometry only for what the UI draws (top 3 + nearest) to keep the stored snapshot small.
  const keep = new Set([...result.top.map((r) => r.hospitalId), nearestId]);
  const attach = (r) => {
    const t = travel[r.hospitalId];
    if (t.routes && keep.has(r.hospitalId)) r.routes = t.routes.map((x) => ({ ...x, coords: thin(x.coords, 220).map((p) => [p.lat, p.lng]) }));
    return r;
  };
  [...result.ranked, ...result.rejected].forEach(attach);

  return {
    ...result,
    context: {
      trafficProfile: settings.trafficProfile, peakFactor: peak, peakLabel: peakLabel(peak),
      monsoonMode: settings.monsoonMode, closureMode: settings.closureMode,
      routingSource: table ? "OSRM" : "ESTIMATE",
      trafficIsSimulated: true,
    },
  };
}
