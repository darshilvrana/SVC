import { getCurrentUser } from "@/lib/auth/session";
import { getSql, toNumber } from "@/lib/db";
import { listBranchFeeStructures } from "@/lib/db/installment-fees";
import { getCachedPublicSiteContent } from "@/lib/db/public";
import {
  DEFAULT_BRANCH,
  DEFAULT_FEE_ACADEMIC_YEAR,
  type BranchFeeStructureItem,
} from "@/lib/fees/installment-fees";
import { PublicShell } from "@/components/public/PublicShell";
import { PublicFeesView, type PublicFeeRow } from "@/components/public/PublicFeesView";

export const dynamic = "force-dynamic";

export default async function PublicFeesPage() {
  const [user, siteContent] = await Promise.all([
    getCurrentUser(),
    getCachedPublicSiteContent(),
  ]);

  const sql = getSql();

  // Primary source: official GOPIPURA active academic year installment fee catalog
  let branchFees: BranchFeeStructureItem[] = [];
  try {
    branchFees = await listBranchFeeStructures(sql, {
      branch: DEFAULT_BRANCH,
      academicYear: DEFAULT_FEE_ACADEMIC_YEAR,
      activeOnly: true,
    });
  } catch {
    branchFees = [];
  }

  // Secondary legacy duration-based catalog (only shown when explicitly configured)
  let rows: PublicFeeRow[] = [];
  if (branchFees.length === 0) {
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

    rows = courses.map((c) => {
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
  }

  return (
    <PublicShell sessionRole={user?.role ?? null} siteContent={siteContent}>
      <PublicFeesView rows={rows} branchFees={branchFees} />
    </PublicShell>
  );
}
