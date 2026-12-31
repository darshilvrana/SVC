import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/guards";
import { getSql } from "@/lib/db";
import { getEducationCatalog } from "@/lib/db/queries";

export async function GET() {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  const isAdmin = auth.user.role === "ADMIN" || auth.user.role === "OWNER";
  const sql = getSql();

  const [categories, subjects, batches] = await Promise.all([
    getEducationCatalog(isAdmin),
    isAdmin
      ? sql`
          SELECT s.id, s.course_id, s.code, s.name_en, s.name_gu, s.name_hi, s.is_active,
                 c.name_en AS course_name
          FROM subjects s
          JOIN courses c ON c.id = s.course_id
          JOIN education_categories ec ON ec.id = c.category_id
          WHERE ec.id <> 'cat-diploma' AND LOWER(ec.slug) <> 'diploma'
          ORDER BY c.sort_order ASC, s.name_en ASC
        `
      : sql`
          SELECT s.id, s.course_id, s.code, s.name_en, s.name_gu, s.name_hi, s.is_active,
                 c.name_en AS course_name
          FROM subjects s
          JOIN courses c ON c.id = s.course_id
          JOIN education_categories ec ON ec.id = c.category_id
          WHERE s.is_active = TRUE AND c.is_active = TRUE
            AND ec.id <> 'cat-diploma' AND LOWER(ec.slug) <> 'diploma'
          ORDER BY c.sort_order ASC, s.name_en ASC
        `,
    isAdmin
      ? sql`
          SELECT b.id, b.course_id, b.name, b.academic_year, b.is_active,
                 c.name_en AS course_name, c.category_id
          FROM batches b
          JOIN courses c ON c.id = b.course_id
          JOIN education_categories ec ON ec.id = c.category_id
          WHERE ec.id <> 'cat-diploma' AND LOWER(ec.slug) <> 'diploma'
          ORDER BY b.academic_year DESC, b.name ASC
        `
      : sql`
          SELECT b.id, b.course_id, b.name, b.academic_year, b.is_active,
                 c.name_en AS course_name, c.category_id
          FROM batches b
          JOIN courses c ON c.id = b.course_id
          JOIN education_categories ec ON ec.id = c.category_id
          WHERE b.is_active = TRUE AND c.is_active = TRUE
            AND ec.id <> 'cat-diploma' AND LOWER(ec.slug) <> 'diploma'
          ORDER BY b.academic_year DESC, b.name ASC
        `,
  ]);

  return NextResponse.json({
    categories,
    subjects: subjects.map((s) => ({ ...s })),
    batches: batches.map((b) => ({ ...b })),
  });
}
