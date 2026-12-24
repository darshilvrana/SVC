import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { hasAnyAdmin } from "@/lib/db";
import { LoginForm } from "@/components/auth/LoginForm";

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) {
    redirect(user.role === "ADMIN" ? "/admin" : "/student");
  }

  const adminProvisioned = await hasAnyAdmin();

  return <LoginForm adminProvisioned={adminProvisioned} />;
}
