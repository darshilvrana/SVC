import { requireRole } from "@/lib/auth/session";
import { getSql, toNumber } from "@/lib/db";
import { listBranchFeeStructures } from "@/lib/db/installment-fees";
import {
  DEFAULT_BRANCH,
  DEFAULT_FEE_ACADEMIC_YEAR,
  type BranchFeeStructureItem,
} from "@/lib/fees/installment-fees";
import { AdminFeeStructuresView } from "@/components/admin/AdminFeeStructuresView";

export default async function AdminFeeStructuresPage() {
  await requireRole("ADMIN");
  const sql = getSql();
  const courses = await sql<{ id: string; name_en: string }[]>`
    SELECT id, name_en FROM courses WHERE is_active = TRUE ORDER BY sort_order ASC, name_en ASC
  `;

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

  let items: {
    id: string;
    course_id: string;
    course_name: string;
    duration_months: number;
    amount: number;
    academic_year: string;
    is_active: boolean;
    is_published: boolean;
  }[] = [];

  try {
    const rows = await sql<
      {
        id: string;
        course_id: string;
        course_name: string;
        duration_months: number;
        amount: string;
        academic_year: string;
        is_active: boolean;
        is_published: boolean;
      }[]
    >`
      SELECT fs.id, fs.course_id, c.name_en AS course_name, fs.duration_months,
             fs.amount::text, fs.academic_year, fs.is_active, fs.is_published
      FROM fee_structures fs
      JOIN courses c ON c.id = fs.course_id
      ORDER BY c.sort_order ASC, fs.duration_months ASC
    `;
    items = rows.map((r) => ({ ...r, amount: toNumber(r.amount) }));
  } catch {
    items = [];
  }

  return (
    <AdminFeeStructuresView
      initialItems={items}
      courses={courses.map((c) => ({ ...c }))}
      branchFees={branchFees}
    />
  );
}
