import { requireRole } from "@/lib/auth/session";
import { PortalShell } from "@/components/layout/PortalShell";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireRole("ADMIN");
  return (
    <PortalShell user={user} portal="admin">
      {children}
    </PortalShell>
  );
}
