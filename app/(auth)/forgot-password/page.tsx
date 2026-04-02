import { redirect } from "next/navigation";

import { requestPasswordReset } from "@/src/actions/auth";
import { ForgotPasswordForm } from "@/src/components/auth/forgot-password-form";
import { getCurrentUser } from "@/src/lib/auth";

export default async function ForgotPasswordPage() {
  const user = await getCurrentUser();

  if (user) {
    redirect("/app");
  }

  return <ForgotPasswordForm action={requestPasswordReset} />;
}
