import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/guards";
import { getDb } from "@/lib/db";
import { getEducationCatalog } from "@/lib/db/queries";

export async function GET() {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  const isAdmin = auth.user.role === "ADMIN";
  const categories = getEducationCatalog(isAdmin);
  const db = getDb();

  const subjects = db
    .prepare(
      `SELECT s.id, s.course_id, s.code, s.name_en, s.name_gu, s.name_hi, s.is_active,
              c.name_en as course_name
       FROM subjects s
       JOIN courses c ON c.id = s.course_id
       ${isAdmin ? "" : "WHERE s.is_active = 1"}
       ORDER BY c.sort_order ASC, s.name_en ASC`
    )
    .all();

  const batches = db
    .prepare(
      `SELECT b.id, b.course_id, b.name, b.academic_year, b.is_active,
              c.name_en as course_name, c.category_id
       FROM batches b
       JOIN courses c ON c.id = b.course_id
       ${isAdmin ? "" : "WHERE b.is_active = 1"}
       ORDER BY b.academic_year DESC, b.name ASC`
    )
    .all();

  return NextResponse.json({ categories, subjects, batches });
}
