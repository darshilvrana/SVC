import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { getPortalHome } from "@/lib/auth/permissions";
import { hasAnyAdmin } from "@/lib/db";
import { LoginForm } from "@/components/auth/LoginForm";

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) {
    redirect(getPortalHome(user.role));
  }

  const adminProvisioned = await hasAnyAdmin();

  return <LoginForm adminProvisioned={adminProvisioned} />;
}
