import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/guards";
import { resolveRecipientsForActor } from "@/lib/db/notifications";
import { recipientSelectionSchema } from "@/lib/notifications";

export async function POST(request: Request) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  const isAdmin = auth.user.role === "OWNER" || auth.user.role === "ADMIN";
  const isTeacher = auth.user.role === "TEACHER";
  if (!isAdmin && !isTeacher) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalidRequest" }, { status: 400 });
  }

  const parsed = recipientSelectionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "validationError" }, { status: 400 });
  }

  const resolved = await resolveRecipientsForActor(auth.user, parsed.data);
  if (resolved.error || !resolved.result) {
    return NextResponse.json({ error: resolved.error || "invalidRecipients" }, { status: resolved.status || 400 });
  }

  const r = resolved.result;
  return NextResponse.json({
    studentCount: r.students.length,
    parentCount: r.parents.length,
    roleUserCount: r.roleUsers.length,
    totalUniqueUsers: r.totalUniqueUsers,
    excludedCount: r.excludedCount,
    invalidStudentCount: r.invalidStudentCount,
    targetMode: r.targetMode,
    selectedCourses: r.selectedCourses,
    selectedBatches: r.selectedBatches,
    selectedRoles: r.selectedRoles,
    sampleStudents: r.students.slice(0, 8).map((s) => ({
      id: s.userId,
      fullName: s.fullName,
      studentCode: s.studentCode,
      courseName: s.courseName,
      batchName: s.batchName,
    })),
  });
}
