import { getCurrentUser } from "@/lib/auth/session";
import { getSql, toNumber } from "@/lib/db";
import { getPublicSiteContent } from "@/lib/db/public";
import { PublicShell } from "@/components/public/PublicShell";
import { PublicFeesView, type PublicFeeRow } from "@/components/public/PublicFeesView";

export const dynamic = "force-dynamic";

export default async function PublicFeesPage() {
  const [user, siteContent] = await Promise.all([
    getCurrentUser(),
    getPublicSiteContent(),
  ]);

  const sql = getSql();
  const courses = await sql<
    {
      id: string;
      name_en: string;
      name_gu: string;
      name_hi: string;
      cat_en: string;
      cat_gu: string;
      cat_hi: string;
    }[]
  >`
    SELECT c.id, c.name_en, c.name_gu, c.name_hi,
           ec.name_en AS cat_en, ec.name_gu AS cat_gu, ec.name_hi AS cat_hi
    FROM courses c
    JOIN education_categories ec ON ec.id = c.category_id
    WHERE c.is_active = TRUE AND ec.is_active = TRUE
    ORDER BY ec.sort_order ASC, c.sort_order ASC, c.name_en ASC
  `;

  // Gracefully handle pre-migration 0008 state without crashing public /fees
  let structures: { course_id: string; duration_months: number; amount: string }[] = [];
  try {
    structures = await sql<{ course_id: string; duration_months: number; amount: string }[]>`
      SELECT course_id, duration_months, amount::text
      FROM fee_structures
      WHERE is_active = TRUE AND is_published = TRUE
    `;
  } catch {
    structures = [];
  }

  const priceMap = new Map<string, { m3: number | null; m6: number | null; m12: number | null }>();
  for (const s of structures) {
    if (!priceMap.has(s.course_id)) priceMap.set(s.course_id, { m3: null, m6: null, m12: null });
    const entry = priceMap.get(s.course_id)!;
    if (s.duration_months === 3) entry.m3 = toNumber(s.amount);
    if (s.duration_months === 6) entry.m6 = toNumber(s.amount);
    if (s.duration_months === 12) entry.m12 = toNumber(s.amount);
  }

  const rows: PublicFeeRow[] = courses.map((c) => {
    const p = priceMap.get(c.id);
    return {
      courseId: c.id,
      courseNameEn: c.name_en,
      courseNameGu: c.name_gu,
      courseNameHi: c.name_hi,
      categoryNameEn: c.cat_en,
      categoryNameGu: c.cat_gu,
      categoryNameHi: c.cat_hi,
      m3: p?.m3 ?? null,
      m6: p?.m6 ?? null,
      m12: p?.m12 ?? null,
    };
  });

  return (
    <PublicShell sessionRole={user?.role ?? null} siteContent={siteContent}>
      <PublicFeesView rows={rows} />
    </PublicShell>
  );
}
