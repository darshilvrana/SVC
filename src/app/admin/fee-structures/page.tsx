import { requireRole } from "@/lib/auth/session";
import { getSql } from "@/lib/db";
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

  let branchFees: BranchFeeStructureItem[] = [];
  try {
    branchFees = await listBranchFeeStructures(sql, {
      branch: DEFAULT_BRANCH,
      academicYear: DEFAULT_FEE_ACADEMIC_YEAR,
      activeOnly: false,
    });
  } catch {
    branchFees = [];
  }

  return <AdminFeeStructuresView branchFees={branchFees} />;
}
