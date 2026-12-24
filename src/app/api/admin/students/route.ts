import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requireApiAdmin, generateStudentCode, generateTempPassword } from "@/lib/auth/guards";
import { hashPassword } from "@/lib/auth/password";
import { getDb, runInTransaction } from "@/lib/db";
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

  const conditions: string[] = ["u.role = 'STUDENT'"];
  const params: (string | number)[] = [];

  if (q) {
    conditions.push("(lower(u.full_name) LIKE ? OR lower(sp.student_code) LIKE ? OR lower(u.username) LIKE ?)");
    const like = `%${q}%`;
    params.push(like, like, like);
  }
  if (categoryId) {
    conditions.push("sp.category_id = ?");
    params.push(categoryId);
  }
  if (courseId) {
    conditions.push("sp.course_id = ?");
    params.push(courseId);
  }
  if (batchId) {
    conditions.push("sp.batch_id = ?");
    params.push(batchId);
  }
  if (status && ["ACTIVE", "INACTIVE", "ARCHIVED"].includes(status)) {
    conditions.push("u.status = ?");
    params.push(status);
  }

  const orderBy =
    sort === "name"
      ? "u.full_name ASC"
      : sort === "code"
      ? "sp.student_code ASC"
      : "u.created_at DESC";

  const db = getDb();
  const whereClause = conditions.join(" AND ");

  const allRows = db
    .prepare(
      `SELECT
        u.id, u.username, u.full_name, u.status, u.phone, u.email, u.last_login_at, u.created_at,
        sp.student_code, sp.category_id, sp.course_id, sp.batch_id, sp.academic_year, sp.joined_at,
        ec.name_en as category_name, c.name_en as course_name, b.name as batch_name,
        COALESCE(fa.total_fees, 0) as total_fees,
        COALESCE((
          SELECT SUM(fp.amount) FROM fee_payments fp
          WHERE fp.fee_account_id = fa.id AND fp.status = 'CONFIRMED'
        ), 0) as paid_fees
       FROM users u
       JOIN student_profiles sp ON sp.user_id = u.id
       LEFT JOIN education_categories ec ON ec.id = sp.category_id
       LEFT JOIN courses c ON c.id = sp.course_id
       LEFT JOIN batches b ON b.id = sp.batch_id
       LEFT JOIN fee_accounts fa ON fa.student_user_id = u.id AND fa.academic_year = sp.academic_year
       WHERE ${whereClause}
       ORDER BY ${orderBy}`
    )
    .all(...params) as {
    id: string;
    username: string;
    full_name: string;
    status: "ACTIVE" | "INACTIVE" | "ARCHIVED";
    phone: string | null;
    email: string | null;
    last_login_at: string | null;
    created_at: string;
    student_code: string;
    category_id: string | null;
    course_id: string | null;
    batch_id: string | null;
    academic_year: string;
    joined_at: string;
    category_name: string | null;
    course_name: string | null;
    batch_name: string | null;
    total_fees: number;
    paid_fees: number;
  }[];

  const enriched = allRows
    .map((r) => ({
      id: r.id,
      username: r.username,
      fullName: r.full_name,
      status: r.status,
      phone: r.phone,
      email: r.email,
      lastLoginAt: r.last_login_at,
      createdAt: r.created_at,
      studentCode: r.student_code,
      categoryId: r.category_id,
      courseId: r.course_id,
      batchId: r.batch_id,
      academicYear: r.academic_year,
      joinedAt: r.joined_at,
      categoryName: r.category_name,
      courseName: r.course_name,
      batchName: r.batch_name,
      feeSummary: computeFeeSummary(r.total_fees, r.paid_fees),
    }))
    .filter((item) => {
      if (!feeStatus) return true;
      return item.feeSummary.status === feeStatus;
    });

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
  const studentCode = (d.studentCode?.trim() || generateStudentCode(d.academicYear)).toUpperCase();
  const username = (d.username?.trim() || studentCode).toLowerCase();
  const tempPassword = d.password?.trim() || generateTempPassword(10);
  const userId = crypto.randomUUID();

  try {
    runInTransaction((db) => {
      const existingUser = db
        .prepare("SELECT id FROM users WHERE lower(username) = ?")
        .get(username);
      if (existingUser) {
        throw new Error("DUPLICATE_USERNAME");
      }

      const existingCode = db
        .prepare("SELECT user_id FROM student_profiles WHERE upper(student_code) = ?")
        .get(studentCode);
      if (existingCode) {
        throw new Error("DUPLICATE_CODE");
      }

      const passwordHash = hashPassword(tempPassword);

      db.prepare(
        `INSERT INTO users (id, username, password_hash, full_name, role, status, preferred_locale, phone, email)
         VALUES (?, ?, ?, ?, 'STUDENT', 'ACTIVE', 'en', ?, ?)`
      ).run(userId, username, passwordHash, d.fullName, d.phone || null, d.email || null);

      db.prepare(
        `INSERT INTO student_profiles (
          user_id, student_code, category_id, course_id, batch_id, academic_year,
          joined_at, address, guardian_name, guardian_phone, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        userId,
        studentCode,
        d.categoryId || null,
        d.courseId || null,
        d.batchId || null,
        d.academicYear,
        d.joinedAt || new Date().toISOString(),
        d.address || null,
        d.guardianName || null,
        d.guardianPhone || null,
        d.notes || null
      );

      if (d.totalFees !== undefined && d.totalFees >= 0) {
        db.prepare(
          `INSERT INTO fee_accounts (id, student_user_id, academic_year, total_fees)
           VALUES (?, ?, ?, ?)`
        ).run(crypto.randomUUID(), userId, d.academicYear, d.totalFees);
      }

      writeAuditLog(db, {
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
