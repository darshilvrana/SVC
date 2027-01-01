import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import { PortalShell } from "@/components/layout/PortalShell";

export default async function StudentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireRole("STUDENT");
  if (user.mustChangePassword) {
    redirect("/change-password");
  }
  return (
    <PortalShell user={user} portal="student">
      {children}
    </PortalShell>
  );
}
