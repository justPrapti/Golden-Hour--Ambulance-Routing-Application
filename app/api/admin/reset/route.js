import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { seedDatabase } from "@/lib/seed.mjs";
import { ensureDemoData } from "@/lib/demo";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST() {
  // Public deployments must not let visitors wipe data. Opt in with ALLOW_RESET=true.
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_RESET !== "true") return NextResponse.json({ error: "Reset is disabled on this deployment" }, { status: 403 });
  await seedDatabase(prisma, { reset: true });
  await ensureDemoData();
  return NextResponse.json({ ok: true });
}
