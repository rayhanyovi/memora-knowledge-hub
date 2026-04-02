import Link from "next/link";
import { AlertTriangle } from "lucide-react";

import { Button } from "@/src/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/src/components/ui/card";

interface FallbackStateProps {
  eyebrow?: string;
  title: string;
  description: string;
  details?: string[];
  primaryAction?: {
    href: string;
    label: string;
  };
  secondaryAction?: {
    href: string;
    label: string;
  };
}

export function FallbackState({
  eyebrow = "Memora",
  title,
  description,
  details = [],
  primaryAction,
  secondaryAction,
}: FallbackStateProps) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-6 py-10 text-foreground">
      <Card className="w-full max-w-2xl shadow-lg">
        <CardHeader className="space-y-3">
          <div className="flex items-center gap-3 text-primary">
            <AlertTriangle className="size-5" />
            <p className="text-xs font-semibold uppercase tracking-[0.18em]">
              {eyebrow}
            </p>
          </div>
          <CardTitle className="text-2xl">{title}</CardTitle>
          <CardDescription className="text-sm leading-6">
            {description}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {details.length ? (
            <div className="rounded-xl border border-border bg-secondary/40 p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                Details
              </p>
              <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
                {details.map((detail) => (
                  <li key={detail}>{detail}</li>
                ))}
              </ul>
            </div>
          ) : null}

          {primaryAction || secondaryAction ? (
            <div className="flex flex-wrap gap-3">
              {primaryAction ? (
                <Button asChild>
                  <Link href={primaryAction.href}>{primaryAction.label}</Link>
                </Button>
              ) : null}
              {secondaryAction ? (
                <Button asChild variant="outline">
                  <Link href={secondaryAction.href}>{secondaryAction.label}</Link>
                </Button>
              ) : null}
            </div>
          ) : null}
        </CardContent>
      </Card>
    </main>
  );
}
