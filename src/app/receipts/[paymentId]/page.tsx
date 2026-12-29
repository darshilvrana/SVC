import { notFound, redirect } from "next/navigation";
import { getCurrentUser, getRequestLocale } from "@/lib/auth/session";
import { getDictionary } from "@/lib/i18n";
import { getSql, toIsoStringSafe, toNumber } from "@/lib/db";
import { isParentLinkedToStudent } from "@/lib/db/stage3";
import { formatCurrencyINR } from "@/lib/utils";
import { SvcLogo } from "@/components/brand/SvcLogo";
import { Badge, Card } from "@/components/ui/primitives";
import { PrintButton } from "@/components/shared/PrintButton";
import { DownloadPdfButton } from "@/components/shared/DownloadPdfButton";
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
  const safeFile = receiptNo.replace(/[^A-Za-z0-9_-]/g, "_");
  const planBadgeLabel =
    row.payment_plan_type === "FULL_PAYMENT"
      ? t.installmentFees.fullPaymentMode
      : row.payment_plan_type === "INSTALLMENT" && row.installment_number === 1
      ? t.installmentFees.firstInstallment
      : row.payment_plan_type === "INSTALLMENT" && row.installment_number === 2
      ? t.installmentFees.secondInstallment
      : null;

  const standardLabel = row.class_label
    ? `${row.academic_category ? `${row.academic_category} • ` : ""}${row.class_label}`
    : row.course_name || "—";

  const fallbackBackHref = isAdmin
    ? `/admin/students/${row.student_user_id}`
    : user.role === "PARENT"
    ? "/parent/fees"
    : "/student/fees";

  return (
    <div className="mx-auto max-w-2xl space-y-4 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2.5 print:hidden">
        <BackHistoryPill fallbackHref={fallbackBackHref} label={t.common.back} />
        <div className="flex flex-wrap items-center gap-2">
          <DownloadPdfButton
            pdfUrl={`/api/fees/receipts/${row.id}/pdf`}
            filename={`SVC-Receipt-${safeFile}.pdf`}
          />
          <PrintButton label={t.print.printSavePdf} jobName={`SVC Receipt ${receiptNo}`} />
        </div>
      </div>

      <Card className="border-2 border-[#0B1B5B]/20 bg-white p-6 sm:p-8 space-y-6 print:border-[#0B1B5B] print:shadow-none">
        {/* Header + Official Slogan */}
        <div className="flex flex-col items-center justify-between gap-4 border-b-2 border-[#F4B400] pb-4 sm:flex-row">
          <div className="space-y-1.5 text-center sm:text-left">
            <SvcLogo variant="dark" showTagline />
            <p className="text-[11px] italic font-medium text-[#475569]">
              &ldquo;{t.brand.slogan}&rdquo;
            </p>
          </div>
          <div className="text-center sm:text-right shrink-0">
            <h1 className="text-lg font-extrabold text-[#0B1B5B]">{t.print.receiptTitle}</h1>
            <p className="text-[11px] font-semibold text-[#64748B]">{t.admission.receiptNo}</p>
            <p className="font-mono text-xs font-extrabold text-[#0B1B5B]">{receiptNo}</p>
          </div>
        </div>

        {/* Required Receipt Details (Standard, Date, Receipt No., Student, Mode, Ref) */}
        <dl className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
          <div>
            <dt className="text-[#64748B] font-semibold">{t.student.fullName}</dt>
            <dd className="text-sm font-bold text-[#0F172A]">{row.student_name}</dd>
          </div>
          <div>
            <dt className="text-[#64748B] font-semibold">{t.student.studentId}</dt>
            <dd className="font-mono text-sm font-bold text-[#0B1B5B]">{row.student_code}</dd>
          </div>
          <div>
            <dt className="text-[#64748B] font-semibold">{t.admission.receiptStandard}</dt>
            <dd className="font-bold text-[#0F172A]">
              {standardLabel}
              {row.batch_name ? ` (${row.batch_name})` : ""}
            </dd>
          </div>
          <div>
            <dt className="text-[#64748B] font-semibold">{t.admission.receiptDate}</dt>
            <dd className="font-bold text-[#0F172A]">{toIsoStringSafe(row.paid_at).slice(0, 10)}</dd>
          </div>
          <div>
            <dt className="text-[#64748B] font-semibold">{t.print.paymentMode}</dt>
            <dd className="font-semibold text-[#0F172A]">{row.payment_method}</dd>
          </div>
          <div>
            <dt className="text-[#64748B] font-semibold">{t.print.reference}</dt>
            <dd className="font-mono text-[#0F172A]">{row.reference_no || "—"}</dd>
          </div>
          {planBadgeLabel && (
            <div className="sm:col-span-2">
              <dt className="text-[#64748B] font-semibold">{t.installmentFees.paymentMode}</dt>
              <dd className="font-semibold text-[#0B1B5B]">{planBadgeLabel}</dd>
            </div>
          )}
        </dl>

        {/* Highlighted Received Box */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#F4B400]/55 bg-[#FFFBEB] p-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-[#92400E]">
              {t.admission.receiptReceived}
            </p>
            <p className="text-2xl font-extrabold text-[#0B1B5B] tabular-nums">
              {formatCurrencyINR(toNumber(row.amount), locale)}
            </p>
          </div>
          <Badge variant={row.status === "CONFIRMED" ? "success" : "warning"}>{row.status}</Badge>
        </div>

        <p className="text-xs text-[#475569]">
          <strong className="text-[#0F172A]">{t.common.description}:</strong> {row.description}
        </p>

        {/* Dedicated Signature Area */}
        <div className="flex flex-col items-center justify-between gap-4 border-t border-[#E2E8F0] pt-6 sm:flex-row sm:items-end">
          <p className="text-[10.5px] text-[#64748B]">
            {t.common.academicYear}: <strong>{row.academic_year}</strong>
          </p>
          <div className="w-full max-w-[220px] text-center">
            <div className="h-12 rounded-lg border border-dashed border-[#CBD5E1] bg-[#F8FAFC]" />
            <p className="mt-1.5 text-xs font-extrabold text-[#0B1B5B]">
              {t.admission.receiptSignature}
            </p>
            <p className="text-[10px] text-[#64748B]">{t.print.authorizedSignatory}</p>
          </div>
        </div>
      </Card>
    </div>
  );
}
