"use client";

import type { FormEvent } from "react";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";

import { Button } from "@/src/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/src/components/ui/card";
import {
  formatMissingEnvMessage,
  getPublicEnv,
  PUBLIC_SUPABASE_ENV_KEYS,
} from "@/src/lib/env";
import { Input } from "@/src/components/ui/input";
import { Label } from "@/src/components/ui/label";
import { createBrowserSupabaseClient } from "@/src/lib/supabase/browser";

export function ResetPasswordForm() {
  const env = useMemo(() => getPublicEnv(), []);
  const authConfigError = env.isSupabaseConfigured
    ? null
    : formatMissingEnvMessage(
        "Memora authentication",
        env.missingKeys.filter((key) =>
          PUBLIC_SUPABASE_ENV_KEYS.includes(
            key as (typeof PUBLIC_SUPABASE_ENV_KEYS)[number],
          ),
        ),
      );
  const supabase = useMemo(
    () => (authConfigError ? null : createBrowserSupabaseClient()),
    [authConfigError],
  );
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isReady, setIsReady] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!supabase) {
      return;
    }

    let isMounted = true;

    void supabase.auth.getSession().then(({ data }) => {
      if (isMounted && data.session) {
        setIsReady(true);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!isMounted) {
        return;
      }

      if (event === "PASSWORD_RECOVERY") {
        setIsReady(true);
        setError(null);
        return;
      }

      if (event === "INITIAL_SESSION" && session) {
        setIsReady(true);
      }
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [supabase]);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!supabase) {
      setError(authConfigError ?? "Authentication is not configured yet.");
      return;
    }

    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setIsPending(true);
    setError(null);
    setSuccess(null);

    const { error: updateError } = await supabase.auth.updateUser({ password });

    if (updateError) {
      setError(updateError.message);
      setIsPending(false);
      return;
    }

    setSuccess("Password updated. You can now continue into Memora.");
    setIsPending(false);
    setPassword("");
    setConfirmPassword("");
  };

  return (
    <Card className="w-full max-w-md shadow-lg">
      <CardHeader className="space-y-3">
        <CardTitle>Create a new password</CardTitle>
        <CardDescription>
          {isReady
            ? "Enter a new password for your Memora account."
            : "Open this page from a valid recovery email to set a new password."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form className="space-y-5" onSubmit={onSubmit}>
          {authConfigError ? (
            <p className="rounded-lg border border-border bg-secondary px-3 py-2 text-sm text-secondary-foreground">
              {authConfigError}
            </p>
          ) : null}
          <div className="space-y-2">
            <Label htmlFor="password">New password</Label>
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete="new-password"
              placeholder="At least 8 characters"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              disabled={!!authConfigError || !isReady || isPending}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="confirmPassword">Confirm password</Label>
            <Input
              id="confirmPassword"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              placeholder="Repeat your new password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              disabled={!!authConfigError || !isReady || isPending}
              required
            />
          </div>
          {error ? (
            <p className="rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {error}
            </p>
          ) : null}
          {success ? (
            <p className="rounded-lg border border-border bg-secondary px-3 py-2 text-sm text-secondary-foreground">
              {success}
            </p>
          ) : null}
          <Button
            className="w-full"
            type="submit"
            disabled={!!authConfigError || !isReady || isPending}
          >
            {isPending ? "Updating password..." : "Update password"}
          </Button>
        </form>

        <p className="mt-5 text-sm text-muted-foreground">
          Back to sign in?{" "}
          <Link className="font-medium text-primary" href="/login">
            Open login
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
