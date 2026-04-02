"use client";

import { useActionState } from "react";

import {
  type WorkspaceMemberActionState,
  updateWorkspaceMemberRole,
} from "@/src/actions/workspace-members";
import { Button } from "@/src/components/ui/button";

const initialState: WorkspaceMemberActionState = {};

interface WorkspaceMemberRoleFormProps {
  workspaceId: string;
  userId: string;
  currentRole: "admin" | "editor" | "viewer";
}

export function WorkspaceMemberRoleForm({
  workspaceId,
  userId,
  currentRole,
}: WorkspaceMemberRoleFormProps) {
  const [state, formAction, isPending] = useActionState(
    updateWorkspaceMemberRole.bind(null, workspaceId, userId),
    initialState,
  );

  return (
    <form action={formAction} className="flex flex-col items-end gap-2">
      <div className="flex items-center gap-2">
        <select
          name="role"
          defaultValue={currentRole}
          disabled={isPending}
          className="h-9 rounded-lg border border-input bg-background px-3 text-sm text-foreground shadow-xs focus:outline-none focus:ring-2 focus:ring-ring"
        >
          <option value="admin">Admin</option>
          <option value="editor">Editor</option>
          <option value="viewer">Viewer</option>
        </select>
        <Button size="sm" type="submit" disabled={isPending}>
          {isPending ? "Saving..." : "Update"}
        </Button>
      </div>

      {state.error ? (
        <p className="text-xs text-destructive">{state.error}</p>
      ) : null}
      {!state.error && state.success ? (
        <p className="text-xs text-muted-foreground">{state.success}</p>
      ) : null}
    </form>
  );
}
