import { notFound, redirect } from "next/navigation";
import { getCurrentUser, getRequestLocale } from "@/lib/auth/session";
import { getDictionary } from "@/lib/i18n";
import { getSql, toIsoStringSafe, toNumber } from "@/lib/db";
import { isParentLinkedToStudent } from "@/lib/db/stage3";
import { formatCurrencyINR } from "@/lib/utils";
import { SvcLogo } from "@/components/brand/SvcLogo";
import { Badge, Card } from "@/components/ui/primitives";
import { PrintButton } from "@/components/shared/PrintButton";
import { BackHistoryPill } from "@/components/shared/BackHistoryPill";

export default async function PaymentReceiptPage({
  params,
}: {
  params: Promise<{ paymentId: string }>;
}) {
  const [user, locale] = await Promise.all([getCurrentUser(), getRequestLocale()]);
  if (!user) redirect("/login");
  const t = getDictionary(locale);

  const { paymentId } = await params;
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
      payment_plan_type: "INSTALLMENT" | "FULL_PAYMENT" | null;
      installment_number: number | null;
      receipt_number: string | null;
      student_user_id: string;
      student_name: string;
      student_code: string;
      course_name: string | null;
      batch_name: string | null;
      academic_year: string;
      academic_category: string | null;
      class_label: string | null;
    }[]
  >`
    SELECT fp.id, fp.amount::text, fp.payment_method, fp.reference_no, fp.description,
           fp.paid_at, fp.status, fp.payment_plan_type, fp.installment_number,
           pr.receipt_number,
           fa.student_user_id, u.full_name AS student_name,
           sp.student_code, c.name_en AS course_name, b.name AS batch_name,
           fa.academic_year,
           COALESCE(fa.academic_category, sp.academic_category) AS academic_category,
           COALESCE(fa.class_label, sp.class_label) AS class_label
    FROM fee_payments fp
    JOIN fee_accounts fa ON fa.id = fp.fee_account_id
    JOIN users u ON u.id = fa.student_user_id
    JOIN student_profiles sp ON sp.user_id = u.id
    LEFT JOIN payment_receipts pr ON pr.payment_id = fp.id
    LEFT JOIN courses c ON c.id = sp.course_id
    LEFT JOIN batches b ON b.id = sp.batch_id
    WHERE fp.id = ${paymentId}
    LIMIT 1
  `;
  const row = rows[0];
  if (!row) notFound();

  const isAdmin = user.role === "OWNER" || user.role === "ADMIN";
  const isOwnerStudent = user.role === "STUDENT" && row.student_user_id === user.id;
  const isLinkedParent =
    user.role === "PARENT" && (await isParentLinkedToStudent(user.id, row.student_user_id, true));
  if (!isAdmin && !isOwnerStudent && !isLinkedParent) notFound();

  const receiptNo = row.receipt_number || `SVC-PAY-${row.id.slice(0, 8).toUpperCase()}`;
  const planBadgeLabel =
    row.payment_plan_type === "FULL_PAYMENT"
      ? t.installmentFees.fullPaymentMode
      : row.payment_plan_type === "INSTALLMENT" && row.installment_number === 1
      ? t.installmentFees.firstInstallment
      : row.payment_plan_type === "INSTALLMENT" && row.installment_number === 2
      ? t.installmentFees.secondInstallment
      : null;

  const fallbackBackHref = isAdmin
    ? `/admin/students/${row.student_user_id}`
    : user.role === "PARENT"
    ? "/parent/fees"
    : "/student/fees";

  return (
    <div className="mx-auto max-w-2xl space-y-4 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <BackHistoryPill fallbackHref={fallbackBackHref} label={t.common.back} />
        <PrintButton label={t.print.printSavePdf} />
      </div>
      <Card className="border-2 border-[#0B1B5B]/20 bg-white p-8 space-y-6 print:border-[#0B1B5B] print:shadow-none">
        <div className="flex flex-col items-center justify-between gap-4 border-b-2 border-[#F4B400] pb-4 sm:flex-row">
          <SvcLogo variant="dark" showTagline />
          <div className="text-center sm:text-right">
            <h1 className="text-lg font-extrabold text-[#0B1B5B]">{t.print.receiptTitle}</h1>
            <p className="font-mono text-xs text-[#475569]">{receiptNo}</p>
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-4 text-xs">
          <div>
            <dt className="text-[#64748B]">Student</dt>
            <dd className="text-sm font-bold text-[#0F172A]">{row.student_name}</dd>
          </div>
          <div>
            <dt className="text-[#64748B]">Student ID</dt>
            <dd className="font-mono text-sm font-bold text-[#0B1B5B]">{row.student_code}</dd>
          </div>
          <div>
            <dt className="text-[#64748B]">Course / Batch</dt>
            <dd className="font-semibold text-[#0F172A]">
              {row.class_label
                ? `${row.academic_category ?? ""} • ${row.class_label}`
                : row.course_name || "—"}
              {row.batch_name ? ` (${row.batch_name})` : ""}
            </dd>
          </div>
          {planBadgeLabel && (
            <div>
              <dt className="text-[#64748B]">{t.installmentFees.paymentMode}</dt>
              <dd className="font-semibold text-[#0B1B5B]">{planBadgeLabel}</dd>
            </div>
          )}
          <div>
            <dt className="text-[#64748B]">Payment Date</dt>
            <dd className="font-semibold text-[#0F172A]">{toIsoStringSafe(row.paid_at).slice(0, 10)}</dd>
          </div>
          <div>
            <dt className="text-[#64748B]">Mode</dt>
            <dd className="font-semibold text-[#0F172A]">{row.payment_method}</dd>
          </div>
          <div>
            <dt className="text-[#64748B]">Reference</dt>
            <dd className="font-mono text-[#0F172A]">{row.reference_no || "—"}</dd>
          </div>
        </dl>

        <div className="flex items-center justify-between rounded-xl border border-[#F4B400]/45 bg-[#FFFBEB] p-4">
          <div>
            <p className="text-xs text-[#64748B]">{t.print.amountPaid}</p>
            <p className="text-2xl font-extrabold text-[#0B1B5B]">
              {formatCurrencyINR(toNumber(row.amount), locale)}
            </p>
          </div>
          <Badge variant={row.status === "CONFIRMED" ? "success" : "warning"}>{row.status}</Badge>
        </div>

        <p className="text-xs text-[#475569]">{t.common.description}: {row.description}</p>
        <div className="border-t border-[#E2E8F0] pt-8 text-right text-xs text-[#64748B]">
          {t.print.authorizedSignatory}
        </div>
      </Card>
    </div>
  );
}
