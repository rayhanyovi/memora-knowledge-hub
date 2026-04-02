import { redirect } from "next/navigation";

import { signInWithEmailPassword } from "@/src/actions/auth";
import { AuthForm } from "@/src/components/auth/auth-form";
import { getCurrentUser } from "@/src/lib/auth";
import { normalizeNextPath } from "@/src/lib/auth-routing";

interface LoginPageProps {
  searchParams: Promise<{
    next?: string;
  }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const user = await getCurrentUser();
  const { next } = await searchParams;

  if (user) {
    redirect(normalizeNextPath(next));
  }

  return (
    <AuthForm
      action={signInWithEmailPassword}
      title="Welcome back"
      description="Sign in with email and password to reach your personal workspace."
      submitLabel="Sign in"
      altHref="/signup"
      altLabel="Create one"
      altText="Need an account?"
      next={next}
    />
  );
}
