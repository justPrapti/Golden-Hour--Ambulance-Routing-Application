import { NextResponse } from "next/server";
import { prisma, j } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req) {
  const hid = new URL(req.url).searchParams.get("hospitalId");
  const rows = await prisma.preAlert.findMany({
    where: hid ? { hospitalId: Number(hid) } : {},
    orderBy: { createdAt: "desc" }, take: 50, include: { hospital: { select: { name: true } } },
  });
  const now = Date.now();
  return NextResponse.json(
    rows.map((p) => ({
      id: p.id, caseId: p.caseId, hospitalId: p.hospitalId, hospitalName: p.hospital.name, status: p.status,
      payload: j(p.payload), etaMin: p.etaMin, declineReason: p.declineReason, createdAt: p.createdAt,
      // ETA counts down from dispatch time (simulated live ETA refresh; production target: push every 30–60 s)
      remainingMin: Math.max(0, p.etaMin - (now - new Date(p.createdAt).getTime()) / 60000),
    })),
  );
}
