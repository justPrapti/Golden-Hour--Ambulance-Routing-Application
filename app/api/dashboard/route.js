import { keepSimulatedFeedCurrent } from "@/lib/feed";
import { NextResponse } from "next/server";
import { prisma, hydrateHospital, getSettings, activeHazards, j } from "@/lib/db";
import { TRAFFIC_ZONES } from "@/lib/seed.mjs";
import { peakFactor, peakLabel } from "@/lib/traffic";
import { EMERGENCY_TYPES, SPECIALISTS, EQUIPMENT } from "@/lib/engine/requirements";
import { recordSnapshot } from "@/lib/history";
import { ensureDemoData } from "@/lib/demo";

export const dynamic = "force-dynamic";
export const maxDuration = 60; // first load seeds demo cases (several OSRM calls)

const regionOf = (h) => {
  if (h.lat > 19.17 && h.lng > 72.93) return "Thane belt";
  if (h.lng > 72.99 && h.lat < 19.1) return "Navi Mumbai";
  if (h.lat < 19.0) return "South Mumbai";
  return h.lng < 72.86 ? "Western suburbs" : "Eastern suburbs";
};
const isFull = (h) => h.readiness === "FULL" || h.readiness === "UNAVAILABLE" || (h.icuAvailable === 0 && h.genAvailable === 0);

export async function GET() {
  await keepSimulatedFeedCurrent();
  await ensureDemoData(); // synthetic demo cases on first load only
  const [hRows, ambulances, cases, alerts, settings] = await Promise.all([
    prisma.hospital.findMany({ include: { specialists: true } }),
    prisma.ambulance.findMany(),
    prisma.emergencyCase.findMany({ where: { status: { in: ["AWAITING_DISPATCH", "DISPATCHED"] } }, orderBy: { createdAt: "desc" } }),
    prisma.preAlert.findMany({ where: { status: "DECLINED" }, orderBy: { createdAt: "desc" }, take: 5, include: { hospital: { select: { name: true } }, case: { select: { patientCode: true, status: true } } } }),
    getSettings(),
  ]);
  const hospitals = hRows.map(hydrateHospital);
  const hazards = await activeHazards(settings);
  const peak = peakFactor(settings.trafficProfile);
  const byId = Object.fromEntries(hospitals.map((h) => [h.id, h]));

  const activeCases = cases.map((c) => {
    const rec = j(c.recommendation, null);
    const top = rec?.top?.[0];
    const sel = c.selectedHospitalId ? byId[c.selectedHospitalId] : null;
    const selEntry = rec && sel ? [...rec.ranked, ...rec.rejected].find((r) => r.hospitalId === sel.id) : null;
    return {
      id: c.id, patientCode: c.patientCode, type: c.type, severity: c.severity, status: c.status, lat: c.lat, lng: c.lng,
      locationText: c.locationText, ambulanceId: c.ambulanceId, responseEtaMin: c.responseEtaMin, createdAt: c.createdAt,
      recommended: top ? { id: top.hospitalId, name: top.name, etaMin: top.etaMin } : null,
      destination: sel ? { id: sel.id, name: sel.name, lat: sel.lat, lng: sel.lng, etaMin: selEntry?.etaMin ?? null } : null,
      route: selEntry?.routes?.find((r) => r.selected)?.coords ?? null,
    };
  });

  const alertList = [];
  for (const c of activeCases) {
    if (c.severity === "CRITICAL" && c.status === "AWAITING_DISPATCH") alertList.push({ level: "critical", text: `CRITICAL ${c.patientCode} awaiting hospital selection`, caseId: c.id });
    if (c.destination) {
      const h = byId[c.destination.id];
      if (h && (isFull(h) || h.readiness === "UNAVAILABLE")) alertList.push({ level: "critical", text: `${c.patientCode}: destination ${h.name} now reports FULL – review transfer`, caseId: c.id });
    }
  }
  for (const a of alerts) if (a.case.status !== "COMPLETED") alertList.push({ level: "warning", text: `${a.hospital.name} declined ${a.case.patientCode}: ${a.declineReason || "no reason"}`, caseId: a.caseId });
  if (settings.monsoonMode) alertList.push({ level: "info", text: "Monsoon scenario ON: simulated waterlogging active on several corridors" });

  const resp = activeCases.map((c) => c.responseEtaMin).filter((x) => x != null);
  const stats = {
    totalAmbulances: ambulances.length,
    activeAmbulances: ambulances.filter((a) => a.status !== "AVAILABLE").length,
    availableAmbulances: ambulances.filter((a) => a.status === "AVAILABLE").length,
    activeCases: activeCases.length,
    criticalCases: activeCases.filter((c) => c.severity === "CRITICAL").length,
    availableHospitals: hospitals.filter((h) => !isFull(h)).length,
    fullHospitals: hospitals.filter(isFull).length,
    avgResponseMin: resp.length ? resp.reduce((a, b) => a + b, 0) / resp.length : null,
  };

  // ---- analytics for the insight panels
  const allCases = await prisma.emergencyCase.findMany({ select: { type: true, severity: true, status: true, createdAt: true } });
  const recentAlerts = await prisma.preAlert.findMany({ orderBy: { createdAt: "desc" }, take: 10, include: { hospital: { select: { name: true } }, case: { select: { patientCode: true, severity: true } } } });
  const recentCases = await prisma.emergencyCase.findMany({ orderBy: { createdAt: "desc" }, take: 8 });
  const regionMap = {};
  for (const h of hospitals) {
    const r = (regionMap[regionOf(h)] ||= { name: regionOf(h), hospitals: 0, icuFree: 0, icuTotal: 0, full: 0, noFeed: 0 });
    r.hospitals++; r.icuFree += h.icuAvailable ?? 0; r.icuTotal += h.icuTotal ?? 0; if (isFull(h)) r.full++; if (h.icuTotal == null) r.noFeed++;
  }
  const specMap = {};
  for (const h of hospitals) for (const s of h.specialists) {
    const m = (specMap[s.specialty] ||= { name: SPECIALISTS[s.specialty] || s.specialty, available: 0, busy: 0, off: 0, unknown: 0 });
    if (s.onDuty == null) m.unknown++; else if (!s.onDuty) m.off++; else if (s.available) m.available++; else m.busy++;
  }
  const sumEq = (key) => hospitals.reduce((a, h) => ({ avail: a.avail + (h.equipment[key]?.available ?? 0), total: a.total + (h.equipment[key]?.total ?? 0), unknown: a.unknown + (h.equipment[key]?.available == null ? 1 : 0) }), { avail: 0, total: 0, unknown: 0 });
  const equipment = Object.entries(EQUIPMENT).map(([k, label]) => ({ key: k, label, ...sumEq(k) }));
  const fleet = {};
  for (const a of ambulances) { const f = (fleet[a.operator] ||= { operator: a.operator, available: 0, busy: 0 }); a.status === "AVAILABLE" ? f.available++ : f.busy++; }
  const mixType = {}, mixSev = { CRITICAL: 0, HIGH: 0, MODERATE: 0 };
  for (const c of allCases) { mixType[c.type] = (mixType[c.type] || 0) + 1; mixSev[c.severity]++; }
  const icuTot = hospitals.reduce((a, h) => a + (h.icuTotal ?? 0), 0), icuFree = hospitals.reduce((a, h) => a + (h.icuAvailable ?? 0), 0);
  const ageMin = (h) => (Date.now() - new Date(h.lastUpdated).getTime()) / 60000;
  const activity = [
    ...recentCases.map((c) => ({ t: c.createdAt, kind: "case", severity: c.severity, text: `${c.patientCode} registered · ${EMERGENCY_TYPES[c.type]?.label} · ${c.locationText}` })),
    ...recentAlerts.map((p) => ({ t: p.createdAt, kind: "alert", severity: p.case.severity, text: `Pre-alert ${p.status.toLowerCase()} · ${p.case.patientCode} → ${p.hospital.name}${p.declineReason ? " (" + p.declineReason + ")" : ""}` })),
  ].sort((a, b) => new Date(b.t) - new Date(a.t)).slice(0, 10);
  const analytics = {
    regions: Object.values(regionMap), specialists: Object.values(specMap), equipment, fleet: Object.values(fleet),
    caseMix: { type: Object.entries(mixType).map(([k, v]) => ({ name: EMERGENCY_TYPES[k]?.label ?? k, value: v })), severity: mixSev, total: allCases.length, completed: allCases.filter((c) => c.status === "COMPLETED").length },
    icuOccupancy: icuTot ? Math.round(((icuTot - icuFree) / icuTot) * 100) : null, icuFree, icuTot,
    staleFeeds: hospitals.filter((h) => h.icuTotal != null && ageMin(h) > 60).length, noFeed: hospitals.filter((h) => h.icuTotal == null).length,
    manualUpdates: hospitals.filter((h) => h.dataSource === "MANUAL_UPDATE").length,
    specialistsOnDuty: hospitals.reduce((a, h) => a + h.specialists.filter((s) => s.onDuty === true).length, 0),
    hotspots: TRAFFIC_ZONES.map((z) => ({ name: z.name, pct: Math.round(z.severity * peak * 100) })).sort((a, b) => b.pct - a.pct),
    activity,
    readiness: hospitals.reduce((m, h) => { const k = h.readiness ?? "UNKNOWN"; m[k] = (m[k] || 0) + 1; return m; }, {}),
    bedOccupancy: (() => { const gt = hospitals.reduce((a, h) => a + (h.genTotal ?? 0), 0), gf = hospitals.reduce((a, h) => a + (h.genAvailable ?? 0), 0); return gt ? Math.round(((gt - gf) / gt) * 100) : null; })(),
    edLoadPct: (() => { const c = hospitals.reduce((a, h) => a + (h.edCapacity ?? 0), 0), l = hospitals.reduce((a, h) => a + (h.edLoad ?? 0), 0); return c ? Math.round((l / c) * 100) : null; })(),
    freshPct: Math.round((hospitals.filter((h) => h.icuTotal != null && ageMin(h) <= 60).length / hospitals.length) * 100),
  };
  const history = await recordSnapshot({ icuOcc: icuTot ? Math.round(((icuTot - icuFree) / icuTot) * 100) : 0, activeCases: stats.activeCases, busyAmb: stats.activeAmbulances, avgResp: stats.avgResponseMin == null ? 0 : +stats.avgResponseMin.toFixed(1), availHosp: stats.availableHospitals });

  return NextResponse.json({
    stats, alerts: alertList, analytics, history,
    hospitals: hospitals.map((h) => ({ ...h, full: isFull(h), ageMin: Math.round((Date.now() - new Date(h.lastUpdated).getTime()) / 60000) })),
    ambulances, cases: activeCases, hazards, trafficZones: TRAFFIC_ZONES,
    context: { ...settings, peakFactor: peak, peakLabel: peakLabel(peak) },
  });
}
