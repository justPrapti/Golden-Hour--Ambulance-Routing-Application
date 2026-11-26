import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

const step = (v, lo, hi, d) => (v == null ? v : Math.min(hi, Math.max(lo, v + d)));
const rnd = () => Math.floor(Math.random() * 3) - 1; // -1, 0, +1

/** Simulated "live feed" tick: random-walks availability for hospitals that have a feed. Hospitals with no feed stay stale. */
export async function POST() {
  const hospitals = await prisma.hospital.findMany({ where: { feedType: { not: "NONE" } }, include: { specialists: true } });
  for (const h of hospitals) {
    const data = { lastUpdated: new Date() };
    if (h.icuTotal != null) data.icuAvailable = step(h.icuAvailable, 0, h.icuTotal, rnd());
    if (h.genTotal != null) data.genAvailable = step(h.genAvailable, 0, h.genTotal, rnd() * 3);
    if (h.edCapacity != null) data.edLoad = step(h.edLoad, 0, h.edCapacity, rnd());
    if (h.readiness) {
      const load = (data.edLoad ?? h.edLoad ?? 0) / (h.edCapacity || 1);
      const noIcu = (data.icuAvailable ?? h.icuAvailable) === 0;
      data.readiness = noIcu && load > 0.9 ? "FULL" : load > 0.7 || noIcu ? "LIMITED" : "READY";
    }
    await prisma.hospital.update({ where: { id: h.id }, data });
    if (Math.random() < 0.25 && h.specialists.length) {
      const s = h.specialists[Math.floor(Math.random() * h.specialists.length)];
      if (s.onDuty) await prisma.specialist.update({ where: { id: s.id }, data: { available: !s.available } });
    }
  }
  return NextResponse.json({ ok: true, updated: hospitals.length });
}
