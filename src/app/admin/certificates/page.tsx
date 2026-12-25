import { requireRole } from "@/lib/auth/session";
import { getSql, toIsoStringSafe } from "@/lib/db";
import { AdminCertificatesView } from "@/components/admin/AdminCertificatesView";

export default async function AdminCertificatesPage() {
  await requireRole("ADMIN");
  const sql = getSql();
  const students = await sql<{ id: string; full_name: string; student_code: string }[]>`
    SELECT u.id, u.full_name, sp.student_code
    FROM users u
    JOIN student_profiles sp ON sp.user_id = u.id
    WHERE u.role = 'STUDENT' AND u.status = 'ACTIVE'
    ORDER BY u.full_name ASC
  `;

  let rows: {
    id: string;
    certificate_number: string;
    verification_code: string;
    title: string;
    status: string;
    student_name: string;
    issued_at: string;
  }[] = [];

  try {
    const raw = await sql<
      {
        id: string;
        certificate_number: string;
        verification_code: string;
        title: string;
        status: string;
        student_name: string;
        issued_at: Date | string;
      }[]
    >`
      SELECT cert.id, cert.certificate_number, cert.verification_code, cert.title, cert.status,
             u.full_name AS student_name, cert.issued_at
      FROM certificates cert
      JOIN users u ON u.id = cert.student_user_id
      ORDER BY cert.issued_at DESC
    `;
    rows = raw.map((r) => ({ ...r, issued_at: toIsoStringSafe(r.issued_at).slice(0, 10) }));
  } catch {
    rows = [];
  }

  return (
    <AdminCertificatesView
      initialItems={rows}
      students={students.map((s) => ({ ...s }))}
    />
  );
}
