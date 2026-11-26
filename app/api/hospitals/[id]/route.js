import { NextResponse } from "next/server";
import { prisma, hydrateHospital } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(_req, { params }) {
  const { id } = await params;
  const h = await prisma.hospital.findUnique({ where: { id: Number(id) }, include: { specialists: { orderBy: { id: "asc" } } } });
  if (!h) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(hydrateHospital(h));
}

const intOrNull = (v) => (v === "" || v == null ? null : Math.max(0, Math.round(Number(v))));

/** Hospital admin update. null = "unknown" and is stored as such (never coerced to available). */
export async function PATCH(req, { params }) {
  const { id } = await params;
  const hid = Number(id);
  const b = await req.json();
  const existing = await prisma.hospital.findUnique({ where: { id: hid } });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const data = { lastUpdated: new Date(), dataSource: "MANUAL_UPDATE", feedType: "MANUAL" };
  for (const k of ["icuTotal", "icuAvailable", "genTotal", "genAvailable", "edCapacity", "edLoad"]) if (k in b) data[k] = intOrNull(b[k]);
  if ("readiness" in b) data.readiness = ["READY", "LIMITED", "FULL", "UNAVAILABLE"].includes(b.readiness) ? b.readiness : null;
  if (b.equipment) {
    const eq = JSON.parse(existing.equipment || "{}");
    for (const [k, v] of Object.entries(b.equipment)) eq[k] = { total: intOrNull(v.total), available: intOrNull(v.available) };
    data.equipment = JSON.stringify(eq);
  }
  // capacity sanity against the EFFECTIVE values (request merged over stored record)
  const eff = (k) => (k in data ? data[k] : existing[k]);
  if (eff("icuTotal") != null && eff("icuAvailable") != null && eff("icuAvailable") > eff("icuTotal")) return NextResponse.json({ error: "Available ICU beds exceed total" }, { status: 400 });
  if (eff("genTotal") != null && eff("genAvailable") != null && eff("genAvailable") > eff("genTotal")) return NextResponse.json({ error: "Available general beds exceed total" }, { status: 400 });
  if (eff("edCapacity") != null && eff("edLoad") != null && eff("edLoad") > eff("edCapacity")) return NextResponse.json({ error: "ED load exceeds ED capacity" }, { status: 400 });
  await prisma.$transaction([
    prisma.hospital.update({ where: { id: hid }, data }),
    ...(b.specialists || []).map((s) =>
      prisma.specialist.update({
        where: { id: s.id },
        data: { onDuty: s.onDuty ?? null, available: s.onDuty === false ? false : s.available ?? null },
      }),
    ),
  ]);
  const h = await prisma.hospital.findUnique({ where: { id: hid }, include: { specialists: { orderBy: { id: "asc" } } } });
  return NextResponse.json(hydrateHospital(h));
}
