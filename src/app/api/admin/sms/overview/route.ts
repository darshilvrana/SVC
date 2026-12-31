import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { getSmsOverviewStats } from "@/lib/db/sms";

export async function GET() {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const overview = await getSmsOverviewStats();
  return NextResponse.json(overview, { headers: { "Cache-Control": "no-store" } });
}
