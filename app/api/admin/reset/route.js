import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { seedDatabase } from "@/lib/seed.mjs";
import { ensureDemoData } from "@/lib/demo";

export const dynamic = "force-dynamic";

export async function POST() {
  await seedDatabase(prisma, { reset: true });
  await ensureDemoData();
  return NextResponse.json({ ok: true });
}
