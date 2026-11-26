import { NextResponse } from "next/server";
import { prisma, getSettings } from "@/lib/db";
import { DEFAULT_WEIGHTS } from "@/lib/engine/scoring";

export const dynamic = "force-dynamic";

export async function GET() {
  const s = await getSettings();
  return NextResponse.json({ ...s, weights: { ...DEFAULT_WEIGHTS, ...s.weights }, defaults: DEFAULT_WEIGHTS });
}

const put = (key, value) => prisma.setting.upsert({ where: { key }, update: { value: String(value) }, create: { key, value: String(value) } });

export async function PATCH(req) {
  const b = await req.json();
  if (b.weights) {
    const w = Object.fromEntries(Object.keys(DEFAULT_WEIGHTS).map((k) => [k, Math.max(0, Number(b.weights[k]) || 0)]));
    if (Object.values(w).every((v) => v === 0)) return NextResponse.json({ error: "At least one weight must be above zero" }, { status: 400 });
    await put("weights", JSON.stringify(w));
  }
  if ("monsoonMode" in b) await put("monsoonMode", !!b.monsoonMode);
  if ("closureMode" in b) await put("closureMode", !!b.closureMode);
  if (["AUTO", "PEAK", "OFFPEAK"].includes(b.trafficProfile)) await put("trafficProfile", b.trafficProfile);
  return NextResponse.json({ ok: true });
}
