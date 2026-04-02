"use client";

import { useActionState } from "react";
import Link from "next/link";

import type { AuthActionState } from "@/src/actions/auth";
import { Button } from "@/src/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/src/components/ui/card";
import { SocialAuthButtons } from "@/src/components/auth/social-auth-buttons";
import { Input } from "@/src/components/ui/input";
import { Label } from "@/src/components/ui/label";

const initialState: AuthActionState = {};

interface AuthFormProps {
  action: (
    state: AuthActionState,
    payload: FormData,
  ) => Promise<AuthActionState>;
  title: string;
  description: string;
  submitLabel: string;
  altHref: string;
  altLabel: string;
  altText: string;
}

export function AuthForm({
  action,
  title,
  description,
  submitLabel,
  altHref,
  altLabel,
  altText,
}: AuthFormProps) {
  const [state, formAction, isPending] = useActionState(action, initialState);

  return (
    <Card className="w-full max-w-md shadow-lg">
      <CardHeader className="space-y-3">
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <form action={formAction} className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@memora.app"
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              placeholder="At least 8 characters"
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
          <Button className="w-full" type="submit" disabled={isPending}>
            {isPending ? "Working..." : submitLabel}
          </Button>
        </form>

        <div className="mt-5">
          <SocialAuthButtons />
        </div>

        <div className="mt-5 space-y-3 text-sm text-muted-foreground">
          <div className="flex items-center justify-between gap-4">
            <p>
              {altText}{" "}
              <Link className="font-medium text-primary" href={altHref}>
                {altLabel}
              </Link>
            </p>
            <Link className="font-medium text-primary" href="/forgot-password">
              Forgot password?
            </Link>
          </div>
          <p>
            Prefer passwordless sign-in?{" "}
            <Link className="font-medium text-primary" href="/magic-link">
              Use a magic link
            </Link>
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
