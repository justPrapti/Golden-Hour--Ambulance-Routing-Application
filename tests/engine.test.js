import test from "node:test";
import assert from "node:assert/strict";
import { recommend } from "../lib/engine/scoring.js";

const now = new Date();
const base = (o) => ({
  id: 1, name: "H", area: "X", lat: 0, lng: 0, ownership: "PRIVATE", level: 3, departments: ["CARDIOLOGY", "EMERGENCY"],
  icuTotal: 10, icuAvailable: 2, genTotal: 50, genAvailable: 10, edCapacity: 10, edLoad: 3, readiness: "READY",
  equipment: { DEFIBRILLATOR: { total: 2, available: 2 }, VENTILATOR: { total: 2, available: 2 } },
  specialists: [{ specialty: "CARDIOLOGIST", onDuty: true, available: true }], dataSource: "SIMULATED", lastUpdated: now, ...o,
});
const trav = (min, km) => ({ distanceKm: km, baseMin: min, adjustedMin: min, zonesHit: [], hazardsHit: [], blocked: false, source: "OSRM" });
const run = (hospitals, travel, c = {}) =>
  recommend({ case: { type: "CARDIAC_ARREST", severity: "CRITICAL", requiredSpecialist: null, extraRequirements: [], ...c }, hospitals, travel, weights: {}, now });

test("farther hospital with ICU + cardiologist beats nearer one without (spec example)", () => {
  const A = base({ id: 1, name: "A", icuAvailable: 0, specialists: [{ specialty: "CARDIOLOGIST", onDuty: true, available: false }] });
  const B = base({ id: 2, name: "B", icuAvailable: 2 });
  const r = run([A, B], { 1: trav(12, 3), 2: trav(18, 7) });
  assert.equal(r.top[0].name, "B");
  assert.equal(r.rejected[0].name, "A");
  assert.match(r.rejected[0].rejectedReasons.join(" "), /ICU/);
  assert.equal(r.nearest.name, "A");
  assert.equal(r.nearest.outcome, "Rejected");
});

test("unknown availability is never treated as available", () => {
  const U = base({ id: 1, icuAvailable: null, specialists: [], equipment: {}, readiness: null });
  const r = run([U], { 1: trav(5, 2) });
  const comp = Object.fromEntries(r.ranked[0].components.map((c) => [c.key, c]));
  assert.equal(comp.bedAvailability.value, 0);
  assert.equal(comp.specialistAvailability.value, 0);
  assert.equal(comp.equipmentAvailability.value, 0);
  assert.equal(comp.bedAvailability.status, "unknown");
  assert.equal(r.ranked[0].confidence, "LOW");
});

test("stale data is discounted", () => {
  const fresh = base({ id: 1 });
  const stale = base({ id: 2, lastUpdated: new Date(now.getTime() - 170 * 60000) });
  const r = run([fresh, stale], { 1: trav(10, 4), 2: trav(10, 4) });
  assert.equal(r.top[0].hospitalId, 1);
  assert.ok(r.top[0].score > r.top[1].score);
});

test("missing department, off-duty specialist, blocked route, unavailable status all eliminate", () => {
  const noDept = base({ id: 1, departments: ["EMERGENCY"] });
  const off = base({ id: 2, specialists: [{ specialty: "CARDIOLOGIST", onDuty: false, available: false }] });
  const blocked = base({ id: 3 });
  const down = base({ id: 4, readiness: "UNAVAILABLE" });
  const ok = base({ id: 5 });
  const t = { ...trav(10, 4) };
  const r = run([noDept, off, blocked, down, ok], { 1: t, 2: t, 3: { ...t, blocked: true, hazardsHit: [{ name: "Hindmata", impassable: true }] }, 4: t, 5: t });
  assert.deepEqual(r.ranked.map((x) => x.hospitalId), [5]);
  assert.equal(r.rejected.length, 4);
});

test("weights are configurable", () => {
  const near = base({ id: 1, icuAvailable: 1 });
  const far = base({ id: 2, icuAvailable: 5, level: 3 });
  const travel = { 1: trav(6, 2), 2: trav(40, 15) };
  const byTravel = recommend({ case: { type: "CARDIAC_ARREST", severity: "CRITICAL", extraRequirements: [] }, hospitals: [near, far], travel, weights: { travelTime: 1000 }, now });
  assert.equal(byTravel.top[0].hospitalId, 1);
});

test("no eligible hospital is reported explicitly", () => {
  const r = run([base({ id: 1, readiness: "UNAVAILABLE" })], { 1: trav(5, 2) });
  assert.equal(r.noEligible, true);
  assert.equal(r.top.length, 0);
});
