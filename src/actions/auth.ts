"use server";

import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { z } from "zod";

import { normalizeNextPath } from "@/src/lib/auth-routing";
import {
  buildMockSessionCookieValue,
  provisionMockUser,
  registerMockEmailUser,
  authenticateMockEmailUser,
  MEMORA_E2E_SESSION_COOKIE,
} from "@/src/lib/e2e/mock-auth";
import {
  formatMissingEnvMessage,
  getServerEnv,
  PUBLIC_SUPABASE_ENV_KEYS,
} from "@/src/lib/env";
import { getEmailDomain, logMemoraEvent } from "@/src/lib/logger";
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

function getAuthEnvErrorMessage() {
  const env = getServerEnv();

  if (env.isE2EAuthMockEnabled) {
    return null;
  }

  if (env.isSupabaseConfigured) {
    return null;
  }

  return formatMissingEnvMessage(
    "Memora authentication",
    env.missingKeys.filter((key) =>
      PUBLIC_SUPABASE_ENV_KEYS.includes(
        key as (typeof PUBLIC_SUPABASE_ENV_KEYS)[number],
      ),
    ),
  );
}

export async function signInWithEmailPassword(
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const env = getServerEnv();
  const authEnvError = getAuthEnvErrorMessage();

  if (authEnvError) {
    return {
      error: authEnvError,
    };
  }

  const parsed = authSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    logMemoraEvent("auth", "warn", "sign_in.validation_failed", {
      reason: parsed.error.issues[0]?.message ?? "Invalid form submission.",
    });
    return {
      error: parsed.error.issues[0]?.message ?? "Invalid form submission.",
    };
  }

  if (env.isE2EAuthMockEnabled) {
    const result = authenticateMockEmailUser(
      parsed.data.email,
      parsed.data.password,
    );

    if (result.error) {
      return {
        error: result.error,
      };
    }

    const cookieStore = await cookies();
    cookieStore.set(MEMORA_E2E_SESSION_COOKIE, buildMockSessionCookieValue(parsed.data.email), {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
    });

    redirect(normalizeNextPath(formData.get("next")?.toString() ?? null));
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);

  if (error) {
    logMemoraEvent("auth", "warn", "sign_in.failed", {
      emailDomain: getEmailDomain(parsed.data.email),
      message: error.message,
    });
    return {
      error: error.message,
    };
  }

  logMemoraEvent("auth", "info", "sign_in.succeeded", {
    emailDomain: getEmailDomain(parsed.data.email),
    nextPath: normalizeNextPath(formData.get("next")?.toString() ?? null),
  });
  redirect(normalizeNextPath(formData.get("next")?.toString() ?? null));
}

export async function signUpWithEmailPassword(
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const env = getServerEnv();
  const authEnvError = getAuthEnvErrorMessage();

  if (authEnvError) {
    return {
      error: authEnvError,
    };
  }

  const parsed = authSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    logMemoraEvent("auth", "warn", "sign_up.validation_failed", {
      reason: parsed.error.issues[0]?.message ?? "Invalid form submission.",
    });
    return {
      error: parsed.error.issues[0]?.message ?? "Invalid form submission.",
    };
  }

  if (env.isE2EAuthMockEnabled) {
    const result = registerMockEmailUser(parsed.data.email, parsed.data.password);

    if (result.error) {
      return {
        error: result.error,
      };
    }

    const cookieStore = await cookies();
    cookieStore.set(MEMORA_E2E_SESSION_COOKIE, buildMockSessionCookieValue(parsed.data.email), {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
    });

    redirect(normalizeNextPath(formData.get("next")?.toString() ?? null));
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.auth.signUp(parsed.data);

  if (error) {
    logMemoraEvent("auth", "warn", "sign_up.failed", {
      emailDomain: getEmailDomain(parsed.data.email),
      message: error.message,
    });
    return {
      error: error.message,
    };
  }

  if (data.session) {
    logMemoraEvent("auth", "info", "sign_up.succeeded", {
      emailDomain: getEmailDomain(parsed.data.email),
      sessionIssued: true,
    });
    redirect(normalizeNextPath(formData.get("next")?.toString() ?? null));
  }

  logMemoraEvent("auth", "info", "sign_up.pending_confirmation", {
    emailDomain: getEmailDomain(parsed.data.email),
    sessionIssued: false,
  });
  return {
    success:
      "Account created. Check your email if confirmation is enabled, then sign in.",
  };
}

export async function signOut() {
  const env = getServerEnv();

  if (env.isE2EAuthMockEnabled) {
    const cookieStore = await cookies();
    cookieStore.delete(MEMORA_E2E_SESSION_COOKIE);
    redirect("/login");
  }

  if (getAuthEnvErrorMessage()) {
    redirect("/login");
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  await supabase.auth.signOut();
  logMemoraEvent("auth", "info", "sign_out.succeeded", {
    userId: user?.id ?? null,
  });
  redirect("/login");
}

export async function requestPasswordReset(
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const env = getServerEnv();
  const authEnvError = getAuthEnvErrorMessage();

  if (authEnvError) {
    return {
      error: authEnvError,
    };
  }

  const parsed = emailSchema.safeParse({
    email: formData.get("email"),
  });

  if (!parsed.success) {
    logMemoraEvent("auth", "warn", "password_reset.validation_failed", {
      reason: parsed.error.issues[0]?.message ?? "Invalid form submission.",
    });
    return {
      error: parsed.error.issues[0]?.message ?? "Invalid form submission.",
    };
  }

  if (env.isE2EAuthMockEnabled) {
    return {
      success:
        "If that email exists, a password reset link has been sent to your inbox.",
    };
  }

  const supabase = await createServerSupabaseClient();
  const { appUrl } = env;
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${appUrl}/reset-password`,
  });

  if (error) {
    logMemoraEvent("auth", "warn", "password_reset.failed", {
      emailDomain: getEmailDomain(parsed.data.email),
      message: error.message,
    });
    return {
      error: error.message,
    };
  }

  logMemoraEvent("auth", "info", "password_reset.requested", {
    emailDomain: getEmailDomain(parsed.data.email),
  });
  return {
    success:
      "If that email exists, a password reset link has been sent to your inbox.",
  };
}

export async function requestMagicLink(
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const env = getServerEnv();
  const authEnvError = getAuthEnvErrorMessage();

  if (authEnvError) {
    return {
      error: authEnvError,
    };
  }

  const parsed = emailSchema.safeParse({
    email: formData.get("email"),
  });

  if (!parsed.success) {
    logMemoraEvent("auth", "warn", "magic_link.validation_failed", {
      reason: parsed.error.issues[0]?.message ?? "Invalid form submission.",
    });
    return {
      error: parsed.error.issues[0]?.message ?? "Invalid form submission.",
    };
  }

  if (env.isE2EAuthMockEnabled) {
    provisionMockUser(parsed.data.email, "magic_link");
    return {
      success:
        "Check your inbox for a Memora magic link. Open it on this browser to complete sign-in.",
    };
  }

  const supabase = await createServerSupabaseClient();
  const { appUrl } = env;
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
    logMemoraEvent("auth", "warn", "magic_link.failed", {
      emailDomain: getEmailDomain(parsed.data.email),
      message: error.message,
    });
    return {
      error: error.message,
    };
  }

  logMemoraEvent("auth", "info", "magic_link.requested", {
    emailDomain: getEmailDomain(parsed.data.email),
    nextPath: normalizeNextPath(formData.get("next")?.toString() ?? null),
  });
  return {
    success:
      "Check your inbox for a Memora magic link. Open it on this browser to complete sign-in.",
  };
}
