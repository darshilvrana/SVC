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
  if (user.mustChangePassword) redirect("/change-password");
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
    <div className="mx-auto max-w-2xl space-y-4 px-3 py-4 sm:p-6 print:max-w-none print:p-0">
      {/* Compact, Balanced Action Bar */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between print:hidden">
        <div className="flex items-center justify-between">
          <BackHistoryPill fallbackHref={fallbackBackHref} label={t.common.back} />
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] sm:hidden">
            {t.print.receiptTitle}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:flex sm:items-center">
          <DownloadPdfButton
            pdfUrl={`/api/fees/receipts/${row.id}/pdf`}
            filename={`SVC-Receipt-${safeFile}.pdf`}
            className="w-full justify-center whitespace-nowrap text-xs sm:w-auto sm:text-sm"
          />
          <PrintButton
            label={t.print.printSavePdf}
            jobName={`SVC Receipt ${receiptNo}`}
            className="w-full justify-center whitespace-nowrap text-xs sm:w-auto sm:text-sm"
          />
        </div>
      </div>

      {/* Premium Official Receipt Card */}
      <Card className="overflow-hidden border border-[#0B1B5B]/15 bg-white p-0 shadow-[0_18px_45px_-20px_rgba(11,27,91,0.28)] print:border-2 print:border-[#0B1B5B] print:shadow-none">
        {/* Royal Indigo & Gold Banner Header */}
        <div className="relative bg-svc-gradient px-5 py-6 text-white sm:px-7">
          <div
            className="svc-dot-pattern pointer-events-none absolute inset-0 opacity-25"
            aria-hidden="true"
          />
          <div className="relative z-10 flex flex-col items-center gap-4 text-center sm:flex-row sm:items-center sm:justify-between sm:text-left">
            <div className="flex flex-col items-center gap-2 sm:items-start">
              <SvcLogo variant="light" showTagline />
              <p className="max-w-xs text-[11px] italic font-medium leading-relaxed text-[#E0E7FF]">
                &ldquo;{t.brand.slogan}&rdquo;
              </p>
            </div>
            <div className="w-full rounded-2xl border border-white/15 bg-white/10 px-4 py-2.5 backdrop-blur-sm sm:w-auto sm:min-w-[185px] sm:text-right">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#FDE68A]">
                {t.print.receiptTitle}
              </p>
              <p className="mt-0.5 text-[10px] font-medium text-[#CBD5E1]">
                {t.admission.receiptNo}
              </p>
              <p className="font-mono text-xs font-extrabold tracking-wide text-white">
                {receiptNo}
              </p>
            </div>
          </div>
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1 bg-gradient-to-r from-[#F4B400] via-[#FDE68A] to-[#F4B400]" />
        </div>

        <div className="space-y-5 p-5 sm:p-7">
          {/* Highlighted Amount Received Box */}
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#F4B400]/55 bg-gradient-to-br from-[#FFFBEB] via-white to-[#FEF3C7]/45 px-4 py-4 shadow-[0_8px_24px_-16px_rgba(244,180,0,0.45)] sm:px-5">
            <div>
              <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#92400E]">
                {t.admission.receiptReceived}
              </p>
              <p className="mt-0.5 text-2xl font-extrabold tracking-tight text-[#0B1B5B] tabular-nums sm:text-3xl">
                {formatCurrencyINR(toNumber(row.amount), locale)}
              </p>
            </div>
            <Badge
              variant={row.status === "CONFIRMED" ? "success" : "warning"}
              className="px-3 py-1 text-[11px] font-extrabold tracking-wide"
            >
              {row.status}
            </Badge>
          </div>

          {/* Crisp 2-Column Details Grid (Mobile & Desktop) */}
          <dl className="grid grid-cols-2 gap-2.5 text-xs sm:gap-3">
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/90 px-3.5 py-2.5">
              <dt className="text-[10px] font-semibold uppercase tracking-wide text-[#64748B]">
                {t.student.fullName}
              </dt>
              <dd className="mt-0.5 truncate text-sm font-extrabold text-[#0F172A]">
                {row.student_name}
              </dd>
            </div>
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/90 px-3.5 py-2.5">
              <dt className="text-[10px] font-semibold uppercase tracking-wide text-[#64748B]">
                {t.student.studentId}
              </dt>
              <dd className="mt-0.5 font-mono text-sm font-extrabold text-[#0B1B5B]">
                {row.student_code}
              </dd>
            </div>
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/90 px-3.5 py-2.5">
              <dt className="text-[10px] font-semibold uppercase tracking-wide text-[#64748B]">
                {t.admission.receiptStandard}
              </dt>
              <dd className="mt-0.5 text-xs font-bold text-[#0F172A] sm:text-sm">
                {standardLabel}
                {row.batch_name ? ` (${row.batch_name})` : ""}
              </dd>
            </div>
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/90 px-3.5 py-2.5">
              <dt className="text-[10px] font-semibold uppercase tracking-wide text-[#64748B]">
                {t.admission.receiptDate}
              </dt>
              <dd className="mt-0.5 text-xs font-bold text-[#0F172A] tabular-nums sm:text-sm">
                {toIsoStringSafe(row.paid_at).slice(0, 10)}
              </dd>
            </div>
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/90 px-3.5 py-2.5">
              <dt className="text-[10px] font-semibold uppercase tracking-wide text-[#64748B]">
                {t.print.paymentMode}
              </dt>
              <dd className="mt-0.5 text-xs font-bold text-[#0F172A] sm:text-sm">
                {row.payment_method}
              </dd>
            </div>
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/90 px-3.5 py-2.5">
              <dt className="text-[10px] font-semibold uppercase tracking-wide text-[#64748B]">
                {t.print.reference}
              </dt>
              <dd className="mt-0.5 truncate font-mono text-xs font-bold text-[#0F172A] sm:text-sm">
                {row.reference_no || "—"}
              </dd>
            </div>
            {planBadgeLabel && (
              <div className="col-span-2 rounded-xl border border-[#0B1B5B]/15 bg-[#EEF2FF]/70 px-3.5 py-2.5">
                <dt className="text-[10px] font-semibold uppercase tracking-wide text-[#3730A3]">
                  {t.installmentFees.paymentMode}
                </dt>
                <dd className="mt-0.5 text-xs font-extrabold text-[#0B1B5B] sm:text-sm">
                  {planBadgeLabel}
                </dd>
              </div>
            )}
          </dl>

          {/* Description Strip */}
          {row.description && (
            <div className="rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-xs text-[#475569]">
              <span className="font-bold text-[#0F172A]">{t.common.description}:</span>{" "}
              {row.description}
            </div>
          )}

          {/* Footer: Academic Year & Signature Box */}
          <div className="flex flex-col items-center justify-between gap-4 border-t border-dashed border-[#CBD5E1] pt-5 sm:flex-row sm:items-end">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1 text-[11px] font-semibold text-[#475569]">
              <span>{t.common.academicYear}:</span>
              <strong className="text-[#0B1B5B]">{row.academic_year}</strong>
            </div>
            <div className="w-full max-w-[220px] text-center">
              <div className="h-12 rounded-xl border border-dashed border-[#94A3B8]/70 bg-[#F8FAFC]" />
              <p className="mt-1.5 text-xs font-extrabold text-[#0B1B5B]">
                {t.admission.receiptSignature}
              </p>
              <p className="text-[10px] text-[#64748B]">{t.print.authorizedSignatory}</p>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}
