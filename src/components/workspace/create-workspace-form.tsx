"use client";

import { useActionState } from "react";

import type { WorkspaceActionState } from "@/src/actions/workspaces";
import { createTeamWorkspace } from "@/src/actions/workspaces";
import { Button } from "@/src/components/ui/button";
import { Card, CardContent } from "@/src/components/ui/card";
import { Input } from "@/src/components/ui/input";

const initialState: WorkspaceActionState = {};

export function CreateWorkspaceForm() {
  const [state, formAction, isPending] = useActionState(
    createTeamWorkspace,
    initialState,
  );

  return (
    <Card className="mx-3 mt-3 border-sidebar-border bg-background/80 shadow-none">
      <CardContent className="p-3">
        <form action={formAction} className="space-y-3">
          <div className="space-y-1">
            <p className="text-sm font-medium text-foreground">New team workspace</p>
            <p className="text-xs text-muted-foreground">
              Create a shared space for collaborative notes.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Input
              name="name"
              placeholder="Product Planning"
              autoComplete="off"
              maxLength={80}
              required
            />
            <Button size="sm" type="submit" disabled={isPending}>
              {isPending ? "Creating..." : "Create"}
            </Button>
          </div>

          {state.error ? (
            <p className="rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {state.error}
            </p>
          ) : null}
        </form>
      </CardContent>
    </Card>
  );
}
