import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/guards";
import { getPerformanceAnalytics } from "@/lib/db/phase5b";

export async function GET() {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;
  const analytics = await getPerformanceAnalytics(auth.user);
  return NextResponse.json(analytics);
}
