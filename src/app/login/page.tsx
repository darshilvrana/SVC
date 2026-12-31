import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { getPortalHome } from "@/lib/auth/permissions";
import { resolveSafePostLoginRedirect } from "@/lib/push/constants";
import { hasAnyAdmin } from "@/lib/db";
import { LoginForm } from "@/components/auth/LoginForm";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const params = await searchParams;
  const rawNext = typeof params.next === "string" ? params.next : null;

  const user = await getCurrentUser();
  if (user) {
    redirect(resolveSafePostLoginRedirect(rawNext, user.role) ?? getPortalHome(user.role));
  }

  const adminProvisioned = await hasAnyAdmin();

  return <LoginForm adminProvisioned={adminProvisioned} nextPath={rawNext} />;
}
