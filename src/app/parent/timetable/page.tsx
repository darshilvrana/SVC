import { requireRole } from "@/lib/auth/session";
import { getParentChildTimetables } from "@/lib/db/timetable";
import { ParentTimetableView } from "@/components/parent/ParentTimetableView";

export default async function ParentTimetablePage() {
  const user = await requireRole("PARENT");
  const { children } = await getParentChildTimetables(user.id);
  return <ParentTimetableView childrenList={children} />;
}
