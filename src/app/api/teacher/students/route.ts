import { NextResponse } from "next/server";
import { requireApiTeacher } from "@/lib/auth/guards";
import { getTeacherAuthorizedStudents } from "@/lib/db/teachers";

export async function GET(request: Request) {
  const auth = await requireApiTeacher();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const { students } = await getTeacherAuthorizedStudents(auth.user.id, {
    q: searchParams.get("q") ?? "",
    courseId: searchParams.get("courseId") ?? "",
    batchId: searchParams.get("batchId") ?? "",
  });

  return NextResponse.json({ items: students });
}
