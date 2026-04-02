"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { normalizeNextPath } from "@/src/lib/auth-routing";
import { getServerEnv } from "@/src/lib/env";
import { createServerSupabaseClient } from "@/src/lib/supabase/server";

export interface AuthActionState {
  error?: string;
  success?: string;
}

const authSchema = z.object({
  email: z.email("Please enter a valid email address."),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters long."),
});

const emailSchema = z.object({
  email: z.email("Please enter a valid email address."),
});

export async function signInWithEmailPassword(
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const parsed = authSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Invalid form submission.",
    };
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);

  if (error) {
    return {
      error: error.message,
    };
  }

  redirect(normalizeNextPath(formData.get("next")?.toString() ?? null));
}

export async function signUpWithEmailPassword(
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const parsed = authSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Invalid form submission.",
    };
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.auth.signUp(parsed.data);

  if (error) {
    return {
      error: error.message,
    };
  }

  if (data.session) {
    redirect(normalizeNextPath(formData.get("next")?.toString() ?? null));
  }

  return {
    success:
      "Account created. Check your email if confirmation is enabled, then sign in.",
  };
}

export async function signOut() {
  const supabase = await createServerSupabaseClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function requestPasswordReset(
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const parsed = emailSchema.safeParse({
    email: formData.get("email"),
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Invalid form submission.",
    };
  }

  const supabase = await createServerSupabaseClient();
  const { appUrl } = getServerEnv();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${appUrl}/reset-password`,
  });

  if (error) {
    return {
      error: error.message,
    };
  }

  return {
    success:
      "If that email exists, a password reset link has been sent to your inbox.",
  };
}

export async function requestMagicLink(
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const parsed = emailSchema.safeParse({
    email: formData.get("email"),
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Invalid form submission.",
    };
  }

  const supabase = await createServerSupabaseClient();
  const { appUrl } = getServerEnv();
  const callbackUrl = new URL("/auth/callback", appUrl);
  callbackUrl.searchParams.set(
    "next",
    normalizeNextPath(formData.get("next")?.toString() ?? null),
  );

  const { error } = await supabase.auth.signInWithOtp({
    email: parsed.data.email,
    options: {
      emailRedirectTo: callbackUrl.toString(),
    },
  });

  if (error) {
    return {
      error: error.message,
    };
  }

  return {
    success:
      "Check your inbox for a Memora magic link. Open it on this browser to complete sign-in.",
  };
}
