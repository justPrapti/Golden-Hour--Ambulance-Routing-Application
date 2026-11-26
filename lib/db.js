import { PrismaClient } from "@prisma/client";

const g = globalThis;
export const prisma = g.__prisma || new PrismaClient();
if (process.env.NODE_ENV !== "production") g.__prisma = prisma;

export const j = (s, fallback = null) => {
  try {
    return s == null ? fallback : JSON.parse(s);
  } catch {
    return fallback;
  }
};

export function hydrateHospital(row) {
  return {
    id: row.id, name: row.name, area: row.area, lat: row.lat, lng: row.lng, ownership: row.ownership, level: row.level,
    departments: j(row.departments, []),
    icuTotal: row.icuTotal, icuAvailable: row.icuAvailable, genTotal: row.genTotal, genAvailable: row.genAvailable,
    edCapacity: row.edCapacity, edLoad: row.edLoad, readiness: row.readiness,
    equipment: j(row.equipment, {}), dataSource: row.dataSource, feedType: row.feedType, lastUpdated: row.lastUpdated,
    specialists: (row.specialists || []).map((s) => ({ id: s.id, specialty: s.specialty, label: s.label, onDuty: s.onDuty, available: s.available })),
  };
}

export async function getSettings() {
  const rows = await prisma.setting.findMany();
  const m = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return {
    weights: j(m.weights, {}),
    monsoonMode: m.monsoonMode === "true",
    closureMode: m.closureMode === "true",
    trafficProfile: m.trafficProfile || "AUTO",
  };
}

export async function activeHazards(settings) {
  const all = await prisma.roadHazard.findMany();
  return all.filter((h) => (h.scenario === "MONSOON" ? settings.monsoonMode : settings.closureMode));
}

export function serializeCase(c) {
  return { ...c, extraRequirements: j(c.extraRequirements, []), excludedHospitals: j(c.excludedHospitals, []), recommendation: j(c.recommendation, null) };
}
