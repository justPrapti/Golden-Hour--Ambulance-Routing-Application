import { NextResponse } from "next/server";
import { prisma, serializeCase } from "@/lib/db";
import { completeCase, dispatchCase, rerunMatching } from "@/lib/cases";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(_req, { params }) {
  const { id } = await params;
  const c = await prisma.emergencyCase.findUnique({ where: { id: Number(id) }, include: { preAlerts: { orderBy: { createdAt: "asc" }, include: { hospital: { select: { name: true } } } } } });
  if (!c) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const amb = c.ambulanceId ? await prisma.ambulance.findUnique({ where: { id: c.ambulanceId } }) : null;
  const { preAlerts, ...rest } = c;
  return NextResponse.json({ ...serializeCase(rest), ambulance: amb, preAlerts: preAlerts.map((p) => ({ ...p, hospitalName: p.hospital.name, hospital: undefined, payload: JSON.parse(p.payload) })) });
}

/** body: { action: "recommend" | "dispatch" | "complete" | "cancel", hospitalId? } */
export async function PATCH(req, { params }) {
  const { id } = await params;
  const b = await req.json();
  const caseId = Number(id);
  if (b.action === "recommend") await rerunMatching(caseId);
  else if (b.action === "dispatch") await dispatchCase(caseId, Number(b.hospitalId));
  else if (b.action === "complete") await completeCase(caseId, "COMPLETED");
  else if (b.action === "cancel") await completeCase(caseId, "CANCELLED");
  else return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  return NextResponse.json({ ok: true });
}
