import { requireRole } from "@/lib/auth/session";
import { PortalShell } from "@/components/layout/PortalShell";

export default async function TeacherLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireRole("TEACHER");
  return (
    <PortalShell user={user} portal="teacher">
      {children}
    </PortalShell>
  );
}
