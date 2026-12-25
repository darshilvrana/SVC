import { requireRole } from "@/lib/auth/session";
import { PortalShell } from "@/components/layout/PortalShell";

export default async function ParentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireRole("PARENT");
  return (
    <PortalShell user={user} portal="parent">
      {children}
    </PortalShell>
  );
}
