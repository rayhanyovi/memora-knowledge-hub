export default function AuthLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <main className="relative min-h-screen overflow-hidden bg-background">
      <div className="absolute inset-x-0 top-0 h-80 bg-linear-to-b from-accent/70 via-background to-background" />
      <div className="relative mx-auto flex min-h-screen w-full max-w-6xl items-center justify-center px-6 py-12 sm:px-10">
        <div className="grid w-full items-center gap-12 lg:grid-cols-[0.9fr_1.1fr]">
          <div className="hidden lg:block">
            <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">
              Memora
            </p>
            <h1 className="mt-6 max-w-xl font-serif text-5xl leading-tight tracking-tight">
              A quieter, sharper place to write what matters.
            </h1>
            <p className="mt-6 max-w-lg text-lg leading-8 text-muted-foreground">
              Start with a personal workspace, keep your note bodies inside
              Blocksmith, and grow toward shared documentation from the same
              product shell.
            </p>
          </div>
          <div className="flex justify-center lg:justify-end">{children}</div>
        </div>
      </div>
    </main>
  );
}
