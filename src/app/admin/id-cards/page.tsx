import { getRequestLocale, requireRole } from "@/lib/auth/session";
import { getDictionary } from "@/lib/i18n";
import { getSql } from "@/lib/db";
import { SvcLogo } from "@/components/brand/SvcLogo";
import { Card, PageHeader } from "@/components/ui/primitives";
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
          action={<PrintButton label={t.print.printSavePdf} />}
        />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {students.map((s) => (
          <Card key={s.id} className="overflow-hidden p-0 border-2 border-[#0B1B5B]/25 break-inside-avoid">
            <div className="bg-[#0B1B5B] px-4 py-3 text-white flex items-center justify-between">
              <SvcLogo variant="light" />
            </div>
            <div className="p-4 space-y-1 text-xs">
              <p className="text-base font-extrabold text-[#0B1B5B]">{s.full_name}</p>
              <p className="font-mono font-bold text-[#B45309]">{s.student_code}</p>
              <p className="text-[#334155]">
                {s.course_name || "—"}
                {s.batch_name ? ` • ${s.batch_name}` : ""}
              </p>
              <p className="text-[#64748B]">Session: {s.academic_year}</p>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
