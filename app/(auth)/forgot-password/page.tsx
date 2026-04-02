import { redirect } from "next/navigation";

import { requestPasswordReset } from "@/src/actions/auth";
import { ForgotPasswordForm } from "@/src/components/auth/forgot-password-form";
import { getCurrentUser } from "@/src/lib/auth";
import { normalizeNextPath } from "@/src/lib/auth-routing";

interface ForgotPasswordPageProps {
  searchParams: Promise<{
    next?: string;
  }>;
}

export default async function ForgotPasswordPage({
  searchParams,
}: ForgotPasswordPageProps) {
  const user = await getCurrentUser();
  const { next } = await searchParams;

  if (user) {
    redirect(normalizeNextPath(next));
  }

  return <ForgotPasswordForm action={requestPasswordReset} next={next} />;
}
