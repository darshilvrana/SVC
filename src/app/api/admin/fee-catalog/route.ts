import { NextResponse } from "next/server";
import { requireApiAdmin } from "@/lib/auth/guards";
import { getSql } from "@/lib/db";
import { listBranchFeeStructures } from "@/lib/db/installment-fees";
import { DEFAULT_BRANCH, DEFAULT_FEE_ACADEMIC_YEAR } from "@/lib/fees/installment-fees";

export async function GET(request: Request) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const branch = (searchParams.get("branch") ?? DEFAULT_BRANCH).trim().toUpperCase();
  const academicYear = (searchParams.get("academicYear") ?? DEFAULT_FEE_ACADEMIC_YEAR).trim();

  const sql = getSql();
  try {
    const items = await listBranchFeeStructures(sql, {
      branch,
      academicYear,
      activeOnly: true,
    });
    return NextResponse.json({ branch, academicYear, items });
  } catch (err) {
    const pgCode =
      typeof err === "object" && err && "code" in err
        ? String((err as { code?: unknown }).code)
        : "";
    if (pgCode === "42P01") {
      return NextResponse.json(
        { error: "feeCatalogMigrationPending", branch, academicYear, items: [] },
        { status: 503 }
      );
    }
    return NextResponse.json({ error: "loadFailed" }, { status: 500 });
  }
}
