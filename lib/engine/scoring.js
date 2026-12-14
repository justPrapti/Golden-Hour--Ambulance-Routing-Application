// Hospital suitability engine. PURE: no DB, no network. Same inputs -> same output.
//
// Pipeline:  eligibility filter  ->  weighted component scores  ->  rank  ->  explain
// Design rules:
//   * UNKNOWN is never AVAILABLE. A null/missing value scores 0 for that component and is flagged.
//   * Known-zero on something essential (ICU bed for a severe case, on-duty specialist, essential
//     equipment, department, safe route) ELIMINATES the hospital, with a human-readable reason.
//   * Stale data is discounted (not trusted at face value) and lowers the confidence label.
//   * Weights are inputs. An ML predictor (lib/ai/availability.js) plugs in through `predictBed`.
import { resolveRequirements, SPECIALISTS, EQUIPMENT, DEPARTMENTS } from "./requirements.js";

export const DEFAULT_WEIGHTS = {
  medicalCapability: 25,
  bedAvailability: 20,
  specialistAvailability: 15,
  equipmentAvailability: 10,
  readiness: 10,
  travelTime: 15,
  trafficRoad: 5,
};

export const WEIGHT_LABELS = {
  medicalCapability: "Medical capability",
  bedAvailability: "Bed availability",
  specialistAvailability: "Specialist availability",
  equipmentAvailability: "Equipment availability",
  readiness: "Hospital readiness",
  travelTime: "Estimated travel time",
  trafficRoad: "Traffic & road conditions",
};

const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
const round1 = (x) => Math.round(x * 10) / 10;

export function normaliseWeights(w = {}) {
  const merged = { ...DEFAULT_WEIGHTS, ...w };
  const sum = Object.values(merged).reduce((a, b) => a + (Number(b) || 0), 0) || 1;
  return Object.fromEntries(Object.entries(merged).map(([k, v]) => [k, ((Number(v) || 0) / sum) * 100]));
}

/** 1 when fresh (<=20 min), decaying linearly to 0.4 at >=180 min. */
export function freshnessFactor(ageMin) {
  if (ageMin == null || Number.isNaN(ageMin)) return 0.4;
  if (ageMin <= 20) return 1;
  if (ageMin >= 180) return 0.4;
  return 1 - ((ageMin - 20) / 160) * 0.6;
}

const unit = (e) => (e == null || e.available == null ? null : e.available);
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;

function scoreComponents(h, req, t, ageMin, predictBed) {
  let bedAtArrival = null;
  const fresh = freshnessFactor(ageMin);
  const stale = ageMin > 60;
  const reject = [];
  const flags = [];
  const comp = {};

  // 1. Medical capability (static capability, treated as known)
  if (!h.departments.includes(req.department)) {
    reject.push(`No ${DEPARTMENTS[req.department] || req.department} department`);
    comp.medicalCapability = { value: 0, status: "bad", detail: `No ${DEPARTMENTS[req.department]} department` };
  } else {
    const v = 0.6 + (0.4 * (h.level - 1)) / 2;
    comp.medicalCapability = {
      value: v, status: "ok",
      detail: `${DEPARTMENTS[req.department]} department present (${["", "basic", "secondary", "tertiary"][h.level]} care)`,
    };
  }

  // 2. Bed availability
  const wantIcu = req.bed === "ICU";
  const beds = wantIcu ? h.icuAvailable : h.genAvailable;
  const bedName = wantIcu ? "ICU bed" : "general bed";
  if (beds == null) {
    comp.bedAvailability = { value: 0, status: "unknown", detail: `${bedName} availability unknown (no feed)` };
    flags.push(`${bedName} availability unknown`);
  } else if (beds <= 0) {
    comp.bedAvailability = { value: 0, status: "bad", detail: `0 ${bedName}s available` };
    if (req.severe) reject.push(`No ${bedName} available`);
  } else {
    const raw = clamp(0.55 + 0.15 * (beds - 1));
    // Optional ML hook: chance the bed is still free when the ambulance gets there.
    bedAtArrival = predictBed ? predictBed({ beds, edLoad: h.edLoad, edCapacity: h.edCapacity, etaMin: t.adjustedMin, ageMin }) : null;
    const survive = bedAtArrival == null ? 1 : 0.5 + 0.5 * bedAtArrival;
    const ai = bedAtArrival == null ? "" : ` · AI: ${Math.round(bedAtArrival * 100)}% chance still free on arrival`;
    if (bedAtArrival != null && bedAtArrival < 0.5) flags.push(`AI: ${bedName} may be taken before arrival`);
    comp.bedAvailability = {
      value: raw * fresh * survive, status: stale || (bedAtArrival != null && bedAtArrival < 0.5) ? "warn" : "ok",
      detail: `${plural(beds, bedName)} available${stale ? ` (data ${Math.round(ageMin)} min old, discounted)` : ""}${ai}`,
    };
  }

  // 3. Specialist availability
  if (!req.specialist) {
    comp.specialistAvailability = { value: 1, status: "ok", detail: "No specific specialist required" };
  } else {
    const name = SPECIALISTS[req.specialist] || req.specialist;
    const rows = h.specialists.filter((s) => s.specialty === req.specialist);
    const ready = rows.filter((s) => s.onDuty === true && s.available === true).length;
    const busy = rows.filter((s) => s.onDuty === true && s.available === false).length;
    const off = rows.filter((s) => s.onDuty === false).length;
    const unk = rows.filter((s) => s.onDuty == null || (s.onDuty === true && s.available == null)).length;
    if (ready > 0) {
      comp.specialistAvailability = {
        value: clamp(0.75 + 0.125 * (ready - 1)) * fresh, status: stale ? "warn" : "ok",
        detail: `${name} on duty and available (${ready})`,
      };
    } else if (busy > 0) {
      comp.specialistAvailability = { value: 0.3 * fresh, status: "warn", detail: `${name} on duty but currently busy` };
      flags.push(`${name} busy – may be delayed`);
    } else if (unk > 0 || rows.length === 0) {
      comp.specialistAvailability = { value: 0, status: "unknown", detail: `${name} availability unknown` };
      flags.push(`${name} availability unknown`);
    } else {
      comp.specialistAvailability = { value: 0, status: "bad", detail: `${name} off duty (${off} rostered)` };
      if (req.specialistEssential) reject.push(`${name} not on duty`);
    }
  }

  // 4. Equipment availability (required items; preferred items are informational)
  if (req.equipment.length === 0) {
    comp.equipmentAvailability = { value: 1, status: "ok", detail: "No special equipment required" };
  } else {
    let sum = 0;
    const parts = [];
    let status = "ok";
    for (const key of req.equipment) {
      const n = unit(h.equipment[key]);
      const nm = EQUIPMENT[key];
      if (n == null) {
        parts.push(`${nm}: unknown`);
        status = status === "bad" ? "bad" : "unknown";
        flags.push(`${nm} availability unknown`);
      } else if (n <= 0) {
        parts.push(`${nm}: none`);
        status = "bad";
        if (req.essentialEquipment.includes(key)) reject.push(`Essential resource unavailable: ${nm}`);
      } else {
        sum += 1;
        parts.push(`${nm}: ${n}`);
      }
    }
    comp.equipmentAvailability = { value: (sum / req.equipment.length) * fresh, status: status === "ok" && stale ? "warn" : status, detail: parts.join(" · ") };
  }

  // 5. Readiness
  const rmap = { READY: 1, LIMITED: 0.6, FULL: 0.1 };
  if (h.readiness === "UNAVAILABLE") {
    reject.push("Hospital temporarily unavailable");
    comp.readiness = { value: 0, status: "bad", detail: "Temporarily unavailable" };
  } else if (h.readiness == null) {
    comp.readiness = { value: 0, status: "unknown", detail: "Readiness status unknown" };
    flags.push("Readiness status unknown");
  } else {
    let v = rmap[h.readiness] ?? 0;
    let detail = { READY: "Ready", LIMITED: "Limited capacity", FULL: "At full capacity" }[h.readiness];
    if (h.edCapacity > 0 && h.edLoad != null) {
      const load = h.edLoad / h.edCapacity;
      v *= 1 - 0.3 * clamp((load - 0.6) / 0.4);
      detail += ` · ED ${Math.round(load * 100)}% loaded`;
    }
    if (h.readiness === "FULL") flags.push("ED at full capacity – call ahead before diverting");
    comp.readiness = { value: v * fresh, status: h.readiness === "READY" && !stale ? "ok" : "warn", detail };
  }

  // 6. Travel time (already traffic/hazard adjusted upstream)
  if (t.blocked) {
    reject.push(`No safe route: ${t.hazardsHit.filter((x) => x.impassable).map((x) => x.name).join(", ") || "road blocked"}`);
    comp.travelTime = { value: 0, status: "bad", detail: "No passable route found" };
  } else {
    comp.travelTime = {
      value: clamp(1 - (t.adjustedMin - 6) / 44), status: t.source === "ESTIMATE" ? "warn" : "ok",
      detail: `${round1(t.adjustedMin)} min (${round1(t.distanceKm)} km)${t.source === "ESTIMATE" ? " · straight-line estimate, routing API unavailable" : ""}`,
    };
  }

  // 7. Traffic & road conditions
  {
    const ratio = t.adjustedMin > 0 ? clamp(t.baseMin / t.adjustedMin) : 1;
    const nHaz = t.hazardsHit.filter((x) => !x.impassable).length;
    const v = clamp(ratio - 0.2 * nHaz);
    const bits = [];
    if (t.adjustedMin - t.baseMin >= 1) bits.push(`+${round1(t.adjustedMin - t.baseMin)} min from simulated congestion`);
    t.zonesHit.slice(0, 2).forEach((z) => bits.push(z));
    t.hazardsHit.forEach((x) => bits.push(`${x.name}${x.impassable ? " (impassable)" : ""}`));
    comp.trafficRoad = { value: v, status: v > 0.85 ? "ok" : v > 0.5 ? "warn" : "bad", detail: bits.length ? bits.join(" · ") : "Clear (simulated traffic)" };
  }

  return { comp, reject, flags, bedAtArrival };
}

function confidenceOf(comp, ageMin) {
  const unknowns = ["bedAvailability", "specialistAvailability", "equipmentAvailability", "readiness"].filter(
    (k) => comp[k].status === "unknown",
  ).length;
  if (unknowns >= 2 || ageMin > 180) return "LOW";
  if (unknowns === 1 || ageMin > 60) return "MEDIUM";
  return "HIGH";
}

/**
 * @param {object} input
 * @param {object} input.case      { type, severity, requiredSpecialist, extraRequirements[] }
 * @param {Array}  input.hospitals hydrated hospitals (see lib/matching.js)
 * @param {object} input.travel    { [hospitalId]: {distanceKm, baseMin, adjustedMin, zonesHit[], hazardsHit[], blocked, source} }
 * @param {object} input.weights   raw weights (any scale; normalised to 100)
 * @param {number[]} input.excluded hospital ids excluded (e.g. already declined)
 * @param {Date}   input.now
 */
export function recommend({ case: c, hospitals, travel, weights, excluded = [], now = new Date(), predictBed = null }) {
  const req = resolveRequirements(c);
  const w = normaliseWeights(weights);
  const results = [];

  for (const h of hospitals) {
    const t = travel[h.id];
    const ageMin = (now.getTime() - new Date(h.lastUpdated).getTime()) / 60000;
    const { comp, reject, flags, bedAtArrival } = scoreComponents(h, req, t, ageMin, predictBed);
    if (excluded.includes(h.id)) reject.unshift("Declined / excluded for this case");

    const components = Object.keys(DEFAULT_WEIGHTS).map((key) => ({
      key, label: WEIGHT_LABELS[key], weight: round1(w[key]), value: round1(comp[key].value * 100) / 100,
      points: round1(comp[key].value * w[key]), status: comp[key].status, detail: comp[key].detail,
    }));
    const score = round1(components.reduce((a, x) => a + x.points, 0));
    const reasons = components.filter((x) => x.status === "ok" || x.status === "warn").filter((x) => x.value >= 0.5).map((x) => x.detail);

    results.push({
      hospitalId: h.id, name: h.name, area: h.area, ownership: h.ownership, lat: h.lat, lng: h.lng,
      eligible: reject.length === 0, rejectedReasons: reject, score, components, reasons, flags: [...new Set(flags)],
      distanceKm: round1(t.distanceKm), etaMin: round1(t.adjustedMin), baseEtaMin: round1(t.baseMin),
      routeSource: t.source, confidence: confidenceOf(comp, ageMin), dataAgeMin: Math.round(ageMin),
      bedAtArrival, dataSource: h.dataSource, verifyByPhone: confidenceOf(comp, ageMin) !== "HIGH",
    });
  }

  const eligible = results.filter((r) => r.eligible).sort((a, b) => b.score - a.score || a.etaMin - b.etaMin);
  eligible.forEach((r, i) => (r.rank = i + 1));
  const best = eligible[0];
  for (const r of eligible.slice(1)) {
    // Why it ranks below #1: the biggest point deficits vs the leader.
    const deficits = r.components
      .map((x, i) => ({ x, d: best.components[i].points - x.points, lead: best.components[i] }))
      .filter((o) => o.d > 1.5)
      .sort((a, b) => b.d - a.d)
      .slice(0, 3)
      .map((o) => `${o.x.label}: ${o.x.detail} (−${round1(o.d)} pts vs #1)`);
    r.deprioritizedBecause = deficits;
  }
  const rejected = results.filter((r) => !r.eligible).sort((a, b) => a.etaMin - b.etaMin);

  // "Nearest is not best" explanation.
  const nearest = [...results].sort((a, b) => a.distanceKm - b.distanceKm)[0];
  const nearestInfo = nearest && {
    hospitalId: nearest.hospitalId, name: nearest.name, distanceKm: nearest.distanceKm, etaMin: nearest.etaMin,
    outcome: nearest.eligible ? `Ranked #${nearest.rank}` : "Rejected",
    why: nearest.eligible ? nearest.deprioritizedBecause || [] : nearest.rejectedReasons,
    isTopChoice: !!best && best.hospitalId === nearest.hospitalId,
    extraMinutesToTop: best ? round1(best.etaMin - nearest.etaMin) : null,
  };

  return {
    generatedAt: now.toISOString(),
    requirements: req,
    weights: Object.fromEntries(Object.entries(w).map(([k, v]) => [k, round1(v)])),
    top: eligible.slice(0, 3),
    ranked: eligible,
    rejected,
    nearest: nearestInfo,
    noEligible: eligible.length === 0,
  };
}
