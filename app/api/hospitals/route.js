import { NextResponse } from "next/server";
import { prisma, hydrateHospital } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const rows = await prisma.hospital.findMany({ include: { specialists: true }, orderBy: { name: "asc" } });
  return NextResponse.json(rows.map(hydrateHospital));
}
