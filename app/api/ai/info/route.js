import { NextResponse } from "next/server";
import { availabilityModel } from "@/lib/ai/availability";
import { TRIAGE_TRAINING_SIZE } from "@/lib/ai/triage";

export const dynamic = "force-dynamic";

export async function GET() {
  const { metrics, trainSize, testSize } = availabilityModel();
  return NextResponse.json({ availability: { ...metrics, trainSize, testSize }, triage: { trainSize: TRIAGE_TRAINING_SIZE } });
}
