"use client";

import { useState } from "react";

import { Button } from "@/src/components/ui/button";
import { createBrowserSupabaseClient } from "@/src/lib/supabase/browser";

export function SocialAuthButtons() {
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);

  const onGoogleSignIn = async () => {
    setError(null);
    setIsPending(true);

    const supabase = createBrowserSupabaseClient();
    const callbackUrl = new URL("/auth/callback", window.location.origin);
    callbackUrl.searchParams.set("next", "/app");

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
        disabled={isPending}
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
