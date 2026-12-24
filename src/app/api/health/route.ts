import { NextResponse } from "next/server";
import { hasAnyAdmin } from "@/lib/db";

export async function GET() {
  return NextResponse.json({
    ok: true,
    service: "Shree Vidhya Coaching Classes (SVC)",
    phase: 1,
    adminProvisioned: hasAnyAdmin(),
  });
}
