import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireApiAdmin, generateStudentCode, generateTempPassword } from "@/lib/auth/guards";
import { hashPassword } from "@/lib/auth/password";
import { getSql, runInTransaction, toNumber } from "@/lib/db";
import { writeAuditLog } from "@/lib/db/audit";
import { computeFeeSummary } from "@/lib/db/queries";
import { createStudentSchema } from "@/lib/validation";

export async function GET(request: Request) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim().toLowerCase();
  const categoryId = (searchParams.get("categoryId") ?? "").trim();
  const courseId = (searchParams.get("courseId") ?? "").trim();
  const batchId = (searchParams.get("batchId") ?? "").trim();
  const status = (searchParams.get("status") ?? "").trim();
  const feeStatus = (searchParams.get("feeStatus") ?? "").trim();
  const page = Math.max(1, Number.parseInt(searchParams.get("page") ?? "1", 10) || 1);
  const pageSize = Math.min(100, Math.max(5, Number.parseInt(searchParams.get("pageSize") ?? "20", 10) || 20));
  const sort = searchParams.get("sort") ?? "newest";

  const sql = getSql();
  const allRows = await sql<
    {
      id: string;
      username: string;
      full_name: string;
      status: "ACTIVE" | "INACTIVE" | "ARCHIVED";
      phone: string | null;
      email: string | null;
      last_login_at: Date | string | null;
      created_at: Date | string;
      student_code: string;
      category_id: string | null;
      course_id: string | null;
      batch_id: string | null;
      academic_year: string;
      joined_at: Date | string;
      category_name: string | null;
      course_name: string | null;
      batch_name: string | null;
      total_fees: string;
      paid_fees: string;
    }[]
  >`
    SELECT
      u.id, u.username, u.full_name, u.status, u.phone, u.email, u.last_login_at, u.created_at,
      sp.student_code, sp.category_id, sp.course_id, sp.batch_id, sp.academic_year, sp.joined_at,
      ec.name_en AS category_name, c.name_en AS course_name, b.name AS batch_name,
      COALESCE(fa.total_fees, 0)::text AS total_fees,
      COALESCE((
        SELECT SUM(fp.amount) FROM fee_payments fp
        WHERE fp.fee_account_id = fa.id AND fp.status = 'CONFIRMED'
      ), 0)::text AS paid_fees
    FROM users u
    JOIN student_profiles sp ON sp.user_id = u.id
    LEFT JOIN education_categories ec ON ec.id = sp.category_id
    LEFT JOIN courses c ON c.id = sp.course_id
    LEFT JOIN batches b ON b.id = sp.batch_id
    LEFT JOIN fee_accounts fa ON fa.student_user_id = u.id AND fa.academic_year = sp.academic_year
    WHERE u.role = 'STUDENT'
      AND (${q} = '' OR LOWER(u.full_name) LIKE ${`%${q}%`} OR LOWER(sp.student_code) LIKE ${`%${q}%`} OR LOWER(u.username) LIKE ${`%${q}%`})
      AND (${categoryId} = '' OR sp.category_id = ${categoryId})
      AND (${courseId} = '' OR sp.course_id = ${courseId})
      AND (${batchId} = '' OR sp.batch_id = ${batchId})
      AND (${status} = '' OR u.status = ${status})
    ORDER BY
      CASE WHEN ${sort} = 'name' THEN u.full_name END ASC,
      CASE WHEN ${sort} = 'code' THEN sp.student_code END ASC,
      u.created_at DESC
  `;

  const enriched = allRows
    .map((r) => ({
      id: r.id,
      username: r.username,
      fullName: r.full_name,
      status: r.status,
      phone: r.phone,
      email: r.email,
      lastLoginAt: r.last_login_at ? new Date(r.last_login_at).toISOString() : null,
      createdAt: new Date(r.created_at).toISOString(),
      studentCode: r.student_code,
      categoryId: r.category_id,
      courseId: r.course_id,
      batchId: r.batch_id,
      academicYear: r.academic_year,
      joinedAt: new Date(r.joined_at).toISOString(),
      categoryName: r.category_name,
      courseName: r.course_name,
      batchName: r.batch_name,
      feeSummary: computeFeeSummary(toNumber(r.total_fees), toNumber(r.paid_fees)),
    }))
    .filter((item) => (!feeStatus ? true : item.feeSummary.status === feeStatus));

  const total = enriched.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize;

  return NextResponse.json({
    items: enriched.slice(start, start + pageSize),
    total,
    page: safePage,
    pageSize,
    totalPages,
  });
}

export async function POST(request: Request) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalidRequest" }, { status: 400 });
  }

  const parsed = createStudentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "validationError", fieldErrors: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const studentCode = (d.studentCode?.trim() || (await generateStudentCode(d.academicYear))).toUpperCase();
  const username = (d.username?.trim() || studentCode).toLowerCase();
  const tempPassword = d.password?.trim() || generateTempPassword(10);
  const userId = crypto.randomUUID();

  try {
    await runInTransaction(async (tx) => {
      const existingUser = await tx`SELECT id FROM users WHERE LOWER(username) = ${username} LIMIT 1`;
      if (existingUser.length > 0) throw new Error("DUPLICATE_USERNAME");

      const existingCode = await tx`
        SELECT user_id FROM student_profiles WHERE UPPER(student_code) = ${studentCode} LIMIT 1
      `;
      if (existingCode.length > 0) throw new Error("DUPLICATE_CODE");

      const passwordHash = hashPassword(tempPassword);

      await tx`
        INSERT INTO users (id, username, password_hash, full_name, role, status, preferred_locale, phone, email)
        VALUES (${userId}, ${username}, ${passwordHash}, ${d.fullName}, 'STUDENT', 'ACTIVE', 'en', ${d.phone || null}, ${d.email || null})
      `;

      await tx`
        INSERT INTO student_profiles (
          user_id, student_code, category_id, course_id, batch_id, academic_year,
          joined_at, address, guardian_name, guardian_phone, notes
        ) VALUES (
          ${userId}, ${studentCode}, ${d.categoryId || null}, ${d.courseId || null}, ${d.batchId || null},
          ${d.academicYear}, ${d.joinedAt || new Date().toISOString()},
          ${d.address || null}, ${d.guardianName || null}, ${d.guardianPhone || null}, ${d.notes || null}
        )
      `;

      if (d.totalFees !== undefined && d.totalFees >= 0) {
        await tx`
          INSERT INTO fee_accounts (id, student_user_id, academic_year, total_fees)
          VALUES (${crypto.randomUUID()}, ${userId}, ${d.academicYear}, ${d.totalFees})
        `;
      }

      await writeAuditLog(tx, {
        actorUserId: auth.user.id,
        action: "STUDENT_CREATED",
        entityType: "USER",
        entityId: userId,
        newValue: { studentCode, username, fullName: d.fullName, academicYear: d.academicYear },
      });
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "DUPLICATE_USERNAME") {
      return NextResponse.json({ error: "usernameAlreadyExists" }, { status: 409 });
    }
    if (msg === "DUPLICATE_CODE") {
      return NextResponse.json({ error: "studentCodeAlreadyExists" }, { status: 409 });
    }
    return NextResponse.json({ error: "createFailed" }, { status: 500 });
  }

  return NextResponse.json(
    {
      ok: true,
      student: { id: userId, studentCode, username, fullName: d.fullName },
      credentials: { studentCode, username, temporaryPassword: tempPassword },
    },
    { status: 201 }
  );
}
