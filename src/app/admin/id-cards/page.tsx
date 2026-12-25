import { IdCard } from "lucide-react";
import { getRequestLocale, requireRole } from "@/lib/auth/session";
import { getDictionary } from "@/lib/i18n";
import { getSql } from "@/lib/db";
import { getInitials } from "@/lib/utils";
import { SvcLogo } from "@/components/brand/SvcLogo";
import { Card, EmptyState, PageHeader } from "@/components/ui/primitives";
import { PrintButton } from "@/components/shared/PrintButton";

export default async function AdminIdCardsPage() {
  const [, locale] = await Promise.all([requireRole("ADMIN"), getRequestLocale()]);
  const t = getDictionary(locale);
  const sql = getSql();
  const students = await sql<
    {
      id: string;
      full_name: string;
      student_code: string;
      course_name: string | null;
      batch_name: string | null;
      academic_year: string;
    }[]
  >`
    SELECT u.id, u.full_name, sp.student_code, c.name_en AS course_name,
           b.name AS batch_name, sp.academic_year
    FROM users u
    JOIN student_profiles sp ON sp.user_id = u.id
    LEFT JOIN courses c ON c.id = sp.course_id
    LEFT JOIN batches b ON b.id = sp.batch_id
    WHERE u.role = 'STUDENT' AND u.status = 'ACTIVE'
    ORDER BY sp.student_code ASC
  `;

  return (
    <div className="space-y-6">
      <div className="print:hidden">
        <PageHeader
          title={t.print.idCardsTitle}
          subtitle={t.print.idCardsSubtitle}
          action={students.length > 0 ? <PrintButton label={t.print.printSavePdf} /> : undefined}
        />
      </div>

      {students.length === 0 ? (
        <EmptyState
          icon={<IdCard className="h-6 w-6" />}
          title={t.print.idCardsTitle}
          description="Active students will automatically receive printable SVC ID cards here."
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {students.map((s) => (
            <Card
              key={s.id}
              className="overflow-hidden p-0 border border-[#0B1B5B]/25 shadow-md break-inside-avoid"
            >
              <div className="bg-svc-gradient px-4 py-3 text-white flex items-center justify-between border-b-2 border-[#F4B400]">
                <SvcLogo variant="light" />
                <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#FDE68A]">
                  {s.academic_year}
                </span>
              </div>
              <div className="p-4 flex items-center gap-4">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0B1B5B] to-[#1D3B94] text-lg font-extrabold text-[#F4B400] ring-2 ring-[#F4B400]/40 shadow-xs">
                  {getInitials(s.full_name)}
                </div>
                <div className="min-w-0 space-y-1 text-xs">
                  <p className="text-base font-extrabold text-[#0B1B5B] truncate">{s.full_name}</p>
                  <p className="inline-block rounded-md bg-[#FFFBEB] border border-[#FDE68A] px-2 py-0.5 font-mono text-[11px] font-bold text-[#92400E]">
                    {s.student_code}
                  </p>
                  <p className="text-[#334155] font-medium truncate">
                    {s.course_name || "—"}
                    {s.batch_name ? ` • ${s.batch_name}` : ""}
                  </p>
                </div>
              </div>
              <div className="h-1.5 bg-svc-gold-gradient" aria-hidden="true" />
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
