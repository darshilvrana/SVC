import { requireRole } from "@/lib/auth/session";
import { getStudentFeeDetails } from "@/lib/db/queries";
import { StudentFeesView } from "@/components/student/StudentFeesView";

export default async function StudentFeesPage() {
  const user = await requireRole("STUDENT");
  const details = await getStudentFeeDetails(user.id);
  return <StudentFeesView feeSummary={details.summary} payments={details.payments} />;
}
