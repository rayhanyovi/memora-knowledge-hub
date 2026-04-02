"use client";

import { useState } from "react";

import { Button } from "@/src/components/ui/button";
import { normalizeNextPath } from "@/src/lib/auth-routing";
import {
  formatMissingEnvMessage,
  getPublicEnv,
  PUBLIC_SUPABASE_ENV_KEYS,
} from "@/src/lib/env";
import { createBrowserSupabaseClient } from "@/src/lib/supabase/browser";

interface SocialAuthButtonsProps {
  next?: string | null;
}

export function SocialAuthButtons({ next }: SocialAuthButtonsProps) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);
  const env = getPublicEnv();
  const authConfigError = env.isSupabaseConfigured
    ? null
    : formatMissingEnvMessage(
        "Google sign-in",
        env.missingKeys.filter((key) =>
          PUBLIC_SUPABASE_ENV_KEYS.includes(
            key as (typeof PUBLIC_SUPABASE_ENV_KEYS)[number],
          ),
        ),
      );

  const onGoogleSignIn = async () => {
    if (authConfigError) {
      setError(authConfigError);
      return;
    }

    const callbackUrl = new URL("/auth/callback", window.location.origin);
    callbackUrl.searchParams.set("next", normalizeNextPath(next));

    if (env.isE2EAuthMockEnabled) {
      callbackUrl.searchParams.set("mock_provider", "google");
      callbackUrl.searchParams.set("mock_email", "google-user@memora.app");
      window.location.assign(callbackUrl.toString());
      return;
    }

    setError(null);
    setIsPending(true);

    const supabase = createBrowserSupabaseClient();

    const { error: signInError } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: callbackUrl.toString(),
      },
    });

    if (signInError) {
      setError(signInError.message);
      setIsPending(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="relative">
        <div className="absolute inset-0 flex items-center">
          <span className="w-full border-t border-border" />
        </div>
        <div className="relative flex justify-center text-xs uppercase tracking-[0.18em] text-muted-foreground">
          <span className="bg-card px-3">Or continue with</span>
        </div>
      </div>

      <Button
        className="w-full"
        type="button"
        variant="outline"
        disabled={!!authConfigError || isPending}
        onClick={onGoogleSignIn}
      >
        {isPending ? "Redirecting to Google..." : "Continue with Google"}
      </Button>

      {error ? (
        <p className="rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
