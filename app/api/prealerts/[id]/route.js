import { NextResponse } from "next/server";
import { respondPreAlert } from "@/lib/cases";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** body: { action: "ACCEPT" | "DECLINE" | "ARRIVED", reason? } */
export async function PATCH(req, { params }) {
  const { id } = await params;
  const b = await req.json();
  if (!["ACCEPT", "DECLINE", "ARRIVED"].includes(b.action)) return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  try {
    const out = await respondPreAlert(Number(id), b.action, b.reason);
    return NextResponse.json(out);
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: e.status || 500 });
  }
}
