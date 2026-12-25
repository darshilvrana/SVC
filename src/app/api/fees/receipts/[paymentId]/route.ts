import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth/guards";
import { getSql, toIsoStringSafe, toNumber } from "@/lib/db";
import { isParentLinkedToStudent } from "@/lib/db/stage3";

export async function GET(
  _request: Request,
  context: { params: Promise<{ paymentId: string }> }
) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  const { paymentId } = await context.params;
  const sql = getSql();
  const rows = await sql<
    {
      id: string;
      amount: string;
      payment_method: string;
      reference_no: string | null;
      description: string;
      paid_at: Date | string;
      status: string;
      student_user_id: string;
      student_name: string;
      student_code: string;
      course_name: string | null;
      batch_name: string | null;
      academic_year: string;
      receipt_number: string | null;
    }[]
  >`
    SELECT fp.id, fp.amount::text, fp.payment_method, fp.reference_no, fp.description,
           fp.paid_at, fp.status, fa.student_user_id, u.full_name AS student_name,
           sp.student_code, c.name_en AS course_name, b.name AS batch_name,
           fa.academic_year, pr.receipt_number
    FROM fee_payments fp
    JOIN fee_accounts fa ON fa.id = fp.fee_account_id
    JOIN users u ON u.id = fa.student_user_id
    JOIN student_profiles sp ON sp.user_id = u.id
    LEFT JOIN courses c ON c.id = sp.course_id
    LEFT JOIN batches b ON b.id = sp.batch_id
    LEFT JOIN payment_receipts pr ON pr.payment_id = fp.id
    WHERE fp.id = ${paymentId}
    LIMIT 1
  `;
  const row = rows[0];
  if (!row) return NextResponse.json({ error: "notFound" }, { status: 404 });

  const isAdmin = auth.user.role === "OWNER" || auth.user.role === "ADMIN";
  const isOwnerStudent = auth.user.role === "STUDENT" && row.student_user_id === auth.user.id;
  const isLinkedParent =
    auth.user.role === "PARENT" &&
    (await isParentLinkedToStudent(auth.user.id, row.student_user_id, true));

  if (!isAdmin && !isOwnerStudent && !isLinkedParent) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  return NextResponse.json(
    {
      receipt: {
        paymentId: row.id,
        receiptNumber: row.receipt_number || `SVC-PAY-${row.id.slice(0, 8).toUpperCase()}`,
        studentName: row.student_name,
        studentCode: row.student_code,
        courseName: row.course_name,
        batchName: row.batch_name,
        academicYear: row.academic_year,
        amount: toNumber(row.amount),
        paymentMethod: row.payment_method,
        referenceNo: row.reference_no,
        description: row.description,
        status: row.status,
        paidAt: toIsoStringSafe(row.paid_at),
      },
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
