import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { getPortalHome } from "@/lib/auth/permissions";
import { ChangePasswordGate } from "@/components/auth/ChangePasswordGate";

export default async function ChangePasswordPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=%2Fchange-password");
  }

  return (
    <ChangePasswordGate
      fullName={user.fullName}
      username={user.username}
      studentCode={user.studentCode}
      portalHome={getPortalHome(user.role)}
      isTempPassword={Boolean(user.mustChangePassword)}
    />
  );
}
