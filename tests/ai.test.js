import test from "node:test";
import assert from "node:assert/strict";
import { triage } from "../lib/ai/triage.js";
import { availabilityModel, predictBedAtArrival } from "../lib/ai/availability.js";

// Hand-written phrases that are NOT in the training list.
export const HOLDOUT = [
  ["old man clutching chest and sweating heavily", "CARDIAC_ARREST"], ["no pulse found, starting cpr", "CARDIAC_ARREST"], ["heart racing with chest pressure", "CARDIAC_ARREST"],
  ["her speech is slurred and face looks droopy", "STROKE"], ["cannot move right arm, sudden confusion", "STROKE"], ["sudden numbness one side", "STROKE"],
  ["motorbike crash bleeding from head", "TRAUMA"], ["fell off ladder, leg looks broken", "TRAUMA"], ["collision between two cars, chest injury", "TRAUMA"],
  ["gasping for breath, oxygen low", "RESPIRATORY"], ["bad asthma, wheezing a lot", "RESPIRATORY"], ["child choking, cannot breathe", "RESPIRATORY"],
  ["lady is 36 weeks pregnant and water broke", "OBSTETRIC"], ["pregnant and bleeding", "OBSTETRIC"], ["contractions every two minutes, baby coming", "OBSTETRIC"],
  ["high fever with vomiting", "OTHER"], ["bitten by a snake", "OTHER"], ["kitchen fire burns", "OTHER"],
];

test("triage generalises to unseen phrases", () => {
  const hits = HOLDOUT.filter(([t, label]) => triage(t).type === label).length;
  console.log(`triage holdout: ${hits}/${HOLDOUT.length}`);
  assert.ok(hits / HOLDOUT.length >= 0.8);
});
test("red flags force CRITICAL and gibberish is refused", () => {
  assert.equal(triage("mild cough but now unresponsive").severity, "CRITICAL");
  assert.equal(triage("zzz qqq").ok, false);
});
test("availability model beats the baseline and behaves sensibly", () => {
  const { metrics } = availabilityModel();
  console.log("availability metrics", metrics);
  assert.ok(metrics.accuracy > metrics.baseline);
  const base = { beds: 2, edLoad: 5, edCapacity: 10, etaMin: 15, ageMin: 5, peak: 0.5 };
  const p = predictBedAtArrival(base);
  assert.ok(predictBedAtArrival({ ...base, beds: 6 }) > p);
  assert.ok(predictBedAtArrival({ ...base, ageMin: 200 }) < p);
  assert.ok(predictBedAtArrival({ ...base, etaMin: 55 }) < p);
  assert.equal(predictBedAtArrival({ ...base, beds: null }), null);
  assert.equal(predictBedAtArrival({ ...base, ageMin: 5000 }), null);
});
