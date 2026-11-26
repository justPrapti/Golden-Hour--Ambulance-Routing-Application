import { prisma, j } from "./db.js";
import { runMatching } from "./matching.js";
import { haversineKm, sampleLine } from "./geo.js";
import { evaluatePath, peakFactor } from "./traffic.js";
import { TRAFFIC_ZONES } from "./seed.mjs";
import { getSettings } from "./db.js";
import { EMERGENCY_TYPES } from "./engine/requirements.js";

export function ageBand(age) {
  if (age < 1) return "Infant (<1)";
  if (age < 13) return "Child (1–12)";
  if (age < 18) return "Adolescent (13–17)";
  if (age < 40) return "Adult (18–39)";
  if (age < 60) return "Adult (40–59)";
  return "Older adult (60+)";
}

async function nextPatientCode() {
  const d = new Date();
  const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  const count = await prisma.emergencyCase.count();
  return `PT-${stamp}-${String(count + 1).padStart(4, "0")}`;
}

/** Nearest AVAILABLE ambulance by straight-line distance; response ETA is a SIMULATED estimate. */
async function assignAmbulance(c) {
  const free = await prisma.ambulance.findMany({ where: { status: "AVAILABLE" } });
  if (!free.length) return null;
  const settings = await getSettings();
  const best = free.map((a) => ({ a, d: haversineKm(a, c) })).sort((x, y) => x.d - y.d)[0];
  const ev = evaluatePath(sampleLine(best.a, c, 20), { zones: TRAFFIC_ZONES, hazards: [], peak: peakFactor(settings.trafficProfile) });
  const eta = ((best.d * 1.35) / 30) * 60 * ev.multiplier;
  await prisma.ambulance.update({ where: { id: best.a.id }, data: { status: "DISPATCHED", caseId: c.id, updated: new Date() } });
  return { ambulance: best.a, eta };
}

export async function createCase(input) {
  const extra = Array.isArray(input.extraRequirements) ? input.extraRequirements : [];
  const patientCode = await nextPatientCode();
  let c = await prisma.emergencyCase.create({
    data: {
      patientCode, patientName: input.patientName?.trim() || null, age: Number(input.age), gender: input.gender || null,
      locationText: input.locationText?.trim() || "Pinned location", lat: Number(input.lat), lng: Number(input.lng),
      type: input.type, severity: input.severity, description: (input.description || "").slice(0, 500),
      requiredSpecialist: input.requiredSpecialist && input.requiredSpecialist !== "AUTO" ? input.requiredSpecialist : null,
      extraRequirements: JSON.stringify(extra),
    },
  });
  const assigned = await assignAmbulance(c);
  const rec = await runMatching({ ...c, extraRequirements: extra });
  c = await prisma.emergencyCase.update({
    where: { id: c.id },
    data: { recommendation: JSON.stringify(rec), ambulanceId: assigned?.ambulance.id ?? null, responseEtaMin: assigned?.eta ?? null },
  });
  return c;
}

export async function rerunMatching(caseId) {
  const c = await prisma.emergencyCase.findUnique({ where: { id: caseId } });
  const rec = await runMatching(c, { excluded: j(c.excludedHospitals, []) });
  return prisma.emergencyCase.update({ where: { id: caseId }, data: { recommendation: JSON.stringify(rec) } });
}

/** Select a destination and send a privacy-minimised pre-alert to that hospital. */
export async function dispatchCase(caseId, hospitalId, { auto = false } = {}) {
  const c = await prisma.emergencyCase.findUnique({ where: { id: caseId }, include: { } });
  const rec = j(c.recommendation, null);
  const entry = rec && [...rec.ranked, ...rec.rejected].find((r) => r.hospitalId === hospitalId);
  const amb = c.ambulanceId ? await prisma.ambulance.findUnique({ where: { id: c.ambulanceId } }) : null;
  const profile = EMERGENCY_TYPES[c.type]?.label ?? c.type;

  // DPDP-style data minimisation: NO name, NO exact address/coordinates, only what the receiving team needs.
  const payload = {
    patientCode: c.patientCode,
    ageBand: ageBand(c.age),
    sex: c.gender || "Not recorded",
    emergencyType: profile,
    severity: c.severity,
    condition: c.description || "—",
    requiredSpecialist: rec?.requirements?.specialist ?? null,
    equipmentNeeded: rec?.requirements?.equipment ?? [],
    ambulance: amb ? `${amb.callSign} (${amb.operator})` : "Unassigned",
    withheld: ["Patient name", "Exact address", "Contact details"],
  };

  // Supersede any still-open alert for this case.
  await prisma.preAlert.updateMany({ where: { caseId, status: "SENT" }, data: { status: "DECLINED", declineReason: "Superseded by dispatcher", respondedAt: new Date() } });
  const alert = await prisma.preAlert.create({
    data: { caseId, hospitalId, payload: JSON.stringify(payload), etaMin: entry?.etaMin ?? 15 },
  });
  await prisma.emergencyCase.update({ where: { id: caseId }, data: { selectedHospitalId: hospitalId, status: "DISPATCHED" } });
  if (amb) await prisma.ambulance.update({ where: { id: amb.id }, data: { status: "TRANSPORTING" } });
  return { alert, auto };
}

/** Hospital answers a pre-alert. DECLINE triggers immediate re-matching and an automatic redirect. */
export async function respondPreAlert(alertId, action, reason) {
  const alert = await prisma.preAlert.findUnique({ where: { id: alertId } });
  if (!alert) throw new Error("Pre-alert not found");
  // Only live alerts can be answered; a declined/superseded or completed alert is final.
  const allowed = { ACCEPT: ["SENT"], DECLINE: ["SENT", "ACCEPTED"], ARRIVED: ["SENT", "ACCEPTED"] }[action] || [];
  if (!allowed.includes(alert.status)) { const e = new Error(`Pre-alert is already ${alert.status}`); e.status = 409; throw e; }
  if (action === "ACCEPT" || action === "ARRIVED") {
    await prisma.preAlert.update({ where: { id: alertId }, data: { status: action === "ACCEPT" ? "ACCEPTED" : "ARRIVED", respondedAt: new Date() } });
    if (action === "ARRIVED") await completeCase(alert.caseId);
    return { redirected: null };
  }
  // DECLINE
  await prisma.preAlert.update({ where: { id: alertId }, data: { status: "DECLINED", declineReason: reason || "No capacity on arrival", respondedAt: new Date() } });
  const c = await prisma.emergencyCase.findUnique({ where: { id: alert.caseId } });
  const excluded = [...new Set([...j(c.excludedHospitals, []), alert.hospitalId])];
  await prisma.emergencyCase.update({ where: { id: c.id }, data: { excludedHospitals: JSON.stringify(excluded) } });
  const updated = await rerunMatching(c.id);
  const rec = j(updated.recommendation);
  const next = rec.top[0];
  if (!next) return { redirected: null, noneAvailable: true };
  const { alert: newAlert } = await dispatchCase(c.id, next.hospitalId, { auto: true });
  return { redirected: { hospitalId: next.hospitalId, name: next.name, alertId: newAlert.id, etaMin: next.etaMin } };
}

export async function completeCase(caseId, status = "COMPLETED") {
  const c = await prisma.emergencyCase.update({ where: { id: caseId }, data: { status } });
  if (c.ambulanceId) await prisma.ambulance.update({ where: { id: c.ambulanceId }, data: { status: "AVAILABLE", caseId: null } });
  return c;
}
