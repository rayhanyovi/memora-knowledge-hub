import Link from "next/link";

import { Button } from "@/src/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/src/components/ui/card";

export default function Home() {
  return (
    <main className="relative min-h-screen overflow-hidden bg-background">
      <div className="absolute inset-x-0 top-0 h-72 bg-linear-to-b from-accent/60 via-background to-background" />
      <div className="relative mx-auto flex min-h-screen w-full max-w-6xl flex-col px-6 py-10 sm:px-10 lg:px-12">
        <header className="flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
              Memora
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              Personal knowledge meets shared team docs.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Button asChild variant="ghost">
              <Link href="/login">Login</Link>
            </Button>
            <Button asChild>
              <Link href="/signup">Create account</Link>
            </Button>
          </div>
        </header>

        <section className="grid flex-1 items-center gap-10 py-16 lg:grid-cols-[1.15fr_0.85fr] lg:py-20">
          <div className="space-y-8">
            <div className="space-y-5">
              <p className="inline-flex rounded-full border border-border bg-secondary px-3 py-1 text-sm text-secondary-foreground shadow-xs">
                Kickoff slice now targets auth, personal workspace bootstrap, and a live note route.
              </p>
              <h1 className="max-w-3xl font-serif text-5xl leading-tight tracking-tight text-foreground sm:text-6xl">
                Build one home for notes, docs, and collaborative knowledge.
              </h1>
              <p className="max-w-2xl text-lg leading-8 text-muted-foreground">
                Memora wraps Blocksmith into a product shell with accounts,
                personal workspaces, and a note experience that can grow toward
                full realtime collaboration.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link href="/signup">Start with email/password</Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link href="/app">Open your workspace</Link>
              </Button>
            </div>
          </div>

          <Card className="border-border/80 bg-card/90 shadow-xl">
            <CardHeader>
              <CardTitle className="text-xl">Kickoff blueprint</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-muted-foreground">
              <div className="rounded-xl border border-border bg-background px-4 py-3">
                Email/password auth via Supabase.
              </div>
              <div className="rounded-xl border border-border bg-background px-4 py-3">
                Personal workspace bootstrap on first login.
              </div>
              <div className="rounded-xl border border-border bg-background px-4 py-3">
                Root-level note list with a live Blocksmith note route.
              </div>
              <div className="rounded-xl border border-border bg-background px-4 py-3">
                Token-driven shadcn foundation ready for the next slice.
              </div>
            </CardContent>
          </Card>
        </section>
      </div>
    </main>
  );
}
