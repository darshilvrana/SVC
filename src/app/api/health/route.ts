import { NextResponse } from "next/server";
import { hasAnyAdmin, isDatabaseConfigured } from "@/lib/db";

export async function GET() {
  return NextResponse.json({
    ok: true,
    service: "Shree Vidhya Coaching Classes (SVC)",
    database: "postgresql",
    databaseConfigured: isDatabaseConfigured(),
    adminProvisioned: await hasAnyAdmin(),
  });
}
