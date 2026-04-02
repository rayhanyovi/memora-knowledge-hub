"use client";

import { useActionState } from "react";
import Link from "next/link";

import type { AuthActionState } from "@/src/actions/auth";
import { buildNextHref } from "@/src/lib/auth-routing";
import {
  formatMissingEnvMessage,
  getPublicEnv,
  PUBLIC_SUPABASE_ENV_KEYS,
} from "@/src/lib/env";
import { Button } from "@/src/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/src/components/ui/card";
import { Input } from "@/src/components/ui/input";
import { Label } from "@/src/components/ui/label";

const initialState: AuthActionState = {};

interface MagicLinkFormProps {
  action: (
    state: AuthActionState,
    payload: FormData,
  ) => Promise<AuthActionState>;
  next?: string | null;
}

export function MagicLinkForm({ action, next }: MagicLinkFormProps) {
  const [state, formAction, isPending] = useActionState(action, initialState);
  const env = getPublicEnv();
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

  return (
    <Card className="w-full max-w-md shadow-lg">
      <CardHeader className="space-y-3">
        <CardTitle>Email me a magic link</CardTitle>
        <CardDescription>
          Enter your email and Memora will send a passwordless sign-in link to
          this browser.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form action={formAction} className="space-y-5">
          {next ? <input type="hidden" name="next" value={next} /> : null}
          {authConfigError ? (
            <p className="rounded-lg border border-border bg-secondary px-3 py-2 text-sm text-secondary-foreground">
              {authConfigError}
            </p>
          ) : null}
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@memora.app"
              disabled={!!authConfigError || isPending}
              required
            />
          </div>
          {state.error ? (
            <p className="rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {state.error}
            </p>
          ) : null}
          {state.success ? (
            <p className="rounded-lg border border-border bg-secondary px-3 py-2 text-sm text-secondary-foreground">
              {state.success}
            </p>
          ) : null}
          <Button
            className="w-full"
            type="submit"
            disabled={!!authConfigError || isPending}
          >
            {isPending ? "Sending magic link..." : "Send magic link"}
          </Button>
        </form>

        <p className="mt-5 text-sm text-muted-foreground">
          Prefer your password instead?{" "}
          <Link
            className="font-medium text-primary"
            href={buildNextHref("/login", next)}
          >
            Sign in
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
