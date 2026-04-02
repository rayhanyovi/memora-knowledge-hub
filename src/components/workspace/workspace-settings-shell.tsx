import Link from "next/link";
import { ArrowLeft, Settings } from "lucide-react";

import { Button } from "@/src/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/src/components/ui/card";
import type { WorkspaceRow } from "@/src/types/database";

interface WorkspaceSettingsShellProps {
  workspace: WorkspaceRow;
}

export function WorkspaceSettingsShell({
  workspace,
}: WorkspaceSettingsShellProps) {
  return (
    <main className="min-h-screen bg-background px-6 py-8 text-foreground sm:px-8">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              Workspace Settings
            </p>
            <h1 className="text-3xl font-semibold tracking-tight">
              {workspace.name}
            </h1>
            <p className="text-sm text-muted-foreground">
              Manage the shared configuration for this workspace.
            </p>
          </div>

          <Button asChild variant="outline">
            <Link href={`/app/${workspace.id}`}>
              <ArrowLeft className="size-4" />
              Back to workspace
            </Link>
          </Button>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-xl">
              <Settings className="size-5" />
              Workspace overview
            </CardTitle>
            <CardDescription>
              These core workspace details are already live. Member management
              and invite controls land here next.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-border bg-secondary/40 p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                Type
              </p>
              <p className="mt-2 text-base font-medium capitalize">
                {workspace.type}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-secondary/40 p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                Workspace ID
              </p>
              <p className="mt-2 break-all text-sm text-muted-foreground">
                {workspace.id}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
