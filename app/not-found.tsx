import Link from "next/link";

import { Button } from "@/src/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-6">
      <div className="space-y-5 text-center">
        <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
          Memora
        </p>
        <h1 className="font-serif text-5xl tracking-tight">Page not found</h1>
        <p className="max-w-md text-muted-foreground">
          The route you requested does not exist, or you do not have access to
          it from the current session.
        </p>
        <div className="flex justify-center gap-3">
          <Button asChild variant="outline">
            <Link href="/">Go home</Link>
          </Button>
          <Button asChild>
            <Link href="/app">Open workspace</Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
