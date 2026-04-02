"use client";

import { useActionState, useEffect, useRef, useState } from "react";

import {
  createWorkspaceInvite,
  type WorkspaceInviteActionState,
} from "@/src/actions/workspace-invites";
import { Button } from "@/src/components/ui/button";
import { Input } from "@/src/components/ui/input";
import { Label } from "@/src/components/ui/label";

const initialState: WorkspaceInviteActionState = {};

interface CreateWorkspaceInviteFormProps {
  workspaceId: string;
}

export function CreateWorkspaceInviteForm({
  workspaceId,
}: CreateWorkspaceInviteFormProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const [copiedLink, setCopiedLink] = useState<string | null>(null);
  const [state, formAction, isPending] = useActionState(
    createWorkspaceInvite.bind(null, workspaceId),
    initialState,
  );

  useEffect(() => {
    if (state.success) {
      formRef.current?.reset();
    }
  }, [state.success]);

  async function handleCopyInviteLink() {
    if (!state.inviteUrl) {
      return;
    }

    try {
      await navigator.clipboard.writeText(state.inviteUrl);
      setCopiedLink(state.inviteUrl);
    } catch {
      setCopiedLink(null);
    }
  }

  const copied = copiedLink === state.inviteUrl;

  return (
    <div className="space-y-4 rounded-xl border border-border bg-secondary/40 p-4">
      <form ref={formRef} action={formAction} className="grid gap-4 md:grid-cols-[1fr_180px_auto]">
        <div className="space-y-2 md:col-span-1">
          <Label htmlFor="invite-email">Invite email</Label>
          <Input
            id="invite-email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="teammate@memora.app"
            required
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="invite-role">Role</Label>
          <select
            id="invite-role"
            name="role"
            defaultValue="editor"
            className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
          >
            <option value="admin">Admin</option>
            <option value="editor">Editor</option>
            <option value="viewer">Viewer</option>
          </select>
        </div>

        <div className="flex items-end">
          <Button className="w-full" type="submit" disabled={isPending}>
            {isPending ? "Creating..." : "Create invite"}
          </Button>
        </div>
      </form>

      {state.error ? (
        <p className="rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {state.error}
        </p>
      ) : null}

      {state.success ? (
        <div className="space-y-3 rounded-lg border border-border bg-background p-3">
          <p className="text-sm font-medium text-foreground">{state.success}</p>
          {state.inviteUrl ? (
            <div className="space-y-2">
              <Label htmlFor="invite-url">Invite link</Label>
              <div className="flex flex-col gap-2 md:flex-row">
                <Input id="invite-url" readOnly value={state.inviteUrl} />
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleCopyInviteLink}
                >
                  {copied ? "Copied" : "Copy link"}
                </Button>
              </div>
            </div>
          ) : null}
          <p className="text-xs text-muted-foreground">
            Invite links are shown once here. Re-issue the invite later if you
            need a fresh link.
          </p>
        </div>
      ) : null}
    </div>
  );
}
