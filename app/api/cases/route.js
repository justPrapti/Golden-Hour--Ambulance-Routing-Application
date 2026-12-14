import { NextResponse } from "next/server";
import { prisma, serializeCase } from "@/lib/db";
import { createCase } from "@/lib/cases";
import { EMERGENCY_TYPES, SEVERITIES } from "@/lib/engine/requirements";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET() {
  const rows = await prisma.emergencyCase.findMany({ orderBy: { createdAt: "desc" }, take: 100 });
  // list view omits heavy recommendation snapshot except summary
  return NextResponse.json(
    rows.map((c) => {
      const s = serializeCase(c);
      const top = s.recommendation?.top?.[0];
      return { ...s, recommendation: undefined, topHospital: top ? { id: top.hospitalId, name: top.name, etaMin: top.etaMin, score: top.score } : null };
    }),
  );
}

export async function POST(req) {
  const b = await req.json();
  const errors = [];
  if (!(Number(b.age) >= 0 && Number(b.age) <= 120)) errors.push("Age must be between 0 and 120");
  if (!Number.isFinite(Number(b.lat)) || !Number.isFinite(Number(b.lng))) errors.push("Pick a location on the map");
  if (!EMERGENCY_TYPES[b.type]) errors.push("Invalid emergency type");
  if (!SEVERITIES.includes(b.severity)) errors.push("Invalid severity");
  if (errors.length) return NextResponse.json({ errors }, { status: 400 });
  const c = await createCase(b);
  return NextResponse.json({ id: c.id, patientCode: c.patientCode }, { status: 201 });
}
