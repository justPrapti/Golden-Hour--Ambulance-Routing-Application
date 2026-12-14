import { NextResponse } from "next/server";
import { triage } from "@/lib/ai/triage";

export async function POST(req) {
  const b = await req.json().catch(() => ({}));
  const text = String(b.text || "").slice(0, 500);
  if (text.trim().length < 4) return NextResponse.json({ ok: false, reason: "Describe the condition first." });
  return NextResponse.json(triage(text));
}
