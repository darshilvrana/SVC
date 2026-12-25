import { requireRole } from "@/lib/auth/session";
import { getSql, toIsoStringSafe } from "@/lib/db";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui/primitives";
import { GraduationCap } from "lucide-react";

export default async function AdminCertificatesPage() {
  await requireRole("ADMIN");
  const sql = getSql();
  let rows: {
    id: string;
    certificate_number: string;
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
        title: string;
        status: string;
        student_name: string;
        issued_at: Date | string;
      }[]
    >`
      SELECT cert.id, cert.certificate_number, cert.title, cert.status,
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
    <div className="space-y-6">
      <PageHeader title="Certificates" subtitle="Authorized academic certificates issued by SVC." />
      {rows.length === 0 ? (
        <Card className="p-6">
          <EmptyState
            icon={<GraduationCap className="h-6 w-6" />}
            title="Certificates"
            description="No certificates issued yet. Issue authorized certificates via the API after running migration 0008."
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {rows.map((r) => (
            <Card key={r.id} className="p-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-[#0B1B5B]">{r.title}</p>
                <p className="text-xs text-[#64748B]">
                  {r.student_name} • {r.certificate_number} • {r.issued_at}
                </p>
              </div>
              <Badge variant={r.status === "ISSUED" ? "success" : "danger"}>{r.status}</Badge>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
