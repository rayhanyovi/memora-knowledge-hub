export default function NoteLoadingPage() {
  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <aside className="hidden w-80 shrink-0 border-r border-sidebar-border bg-sidebar p-6 lg:block">
        <div className="space-y-4">
          <div className="h-5 w-32 animate-pulse rounded bg-sidebar-accent" />
          <div className="h-4 w-48 animate-pulse rounded bg-sidebar-accent" />
          <div className="space-y-3 pt-6">
            <div className="h-12 animate-pulse rounded-xl bg-sidebar-accent" />
            <div className="h-12 animate-pulse rounded-xl bg-sidebar-accent" />
            <div className="h-12 animate-pulse rounded-xl bg-sidebar-accent" />
          </div>
        </div>
      </aside>

      <main className="flex flex-1 flex-col">
        <div className="border-b border-border px-6 py-6">
          <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
            <div className="h-4 w-40 animate-pulse rounded bg-muted" />
            <div className="h-10 w-72 animate-pulse rounded bg-muted" />
            <div className="h-10 w-full animate-pulse rounded bg-muted" />
          </div>
        </div>

        <div className="flex-1 bg-muted/40 px-4 py-6 sm:px-6">
          <div className="mx-auto h-[480px] w-full max-w-5xl animate-pulse rounded-2xl border border-border bg-card" />
        </div>
      </main>
    </div>
  );
}
