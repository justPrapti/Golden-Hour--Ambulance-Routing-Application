// The hospital feed is SIMULATED. Without this it would look days old whenever the app is opened later.
// Shifts simulated timestamps forward together, so their relative ages (fresh vs stale) are preserved.
// Records a person edited (dataSource other than SIMULATED) are never touched.
import { prisma } from "./db.js";

const IDLE_LIMIT_MS = 2 * 3600_000;

export async function keepSimulatedFeedCurrent() {
  const rows = await prisma.hospital.findMany({ where: { dataSource: "SIMULATED" }, select: { id: true, lastUpdated: true } });
  if (!rows.length) return;
  const gap = Date.now() - Math.max(...rows.map((r) => r.lastUpdated.getTime()));
  if (gap < IDLE_LIMIT_MS) return;
  await prisma.$transaction(rows.map((r) => prisma.hospital.update({ where: { id: r.id }, data: { lastUpdated: new Date(r.lastUpdated.getTime() + gap - 3 * 60_000) } })));
}
