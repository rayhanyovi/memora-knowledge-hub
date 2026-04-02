import { redirect } from "next/navigation";

import { signUpWithEmailPassword } from "@/src/actions/auth";
import { AuthForm } from "@/src/components/auth/auth-form";
import { getCurrentUser } from "@/src/lib/auth";
import { normalizeNextPath } from "@/src/lib/auth-routing";

interface SignupPageProps {
  searchParams: Promise<{
    next?: string;
  }>;
}

export default async function SignupPage({ searchParams }: SignupPageProps) {
  const user = await getCurrentUser();
  const { next } = await searchParams;

  if (user) {
    redirect(normalizeNextPath(next));
  }

  return (
    <AuthForm
      action={signUpWithEmailPassword}
      title="Create your account"
      description="Kick off Memora with email and password. Your personal workspace is bootstrapped on first entry."
      submitLabel="Create account"
      altHref="/login"
      altLabel="Sign in"
      altText="Already have an account?"
      next={next}
    />
  );
}
