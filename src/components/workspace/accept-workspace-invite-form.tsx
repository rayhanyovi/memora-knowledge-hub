"use client";

import { useActionState } from "react";

import {
  acceptWorkspaceInvite,
  type AcceptWorkspaceInviteActionState,
} from "@/src/actions/workspace-invites";
import { Button } from "@/src/components/ui/button";

const initialState: AcceptWorkspaceInviteActionState = {};

interface AcceptWorkspaceInviteFormProps {
  token: string;
}

export function AcceptWorkspaceInviteForm({
  token,
}: AcceptWorkspaceInviteFormProps) {
  const [state, formAction, isPending] = useActionState(
    acceptWorkspaceInvite.bind(null, token),
    initialState,
  );

  return (
    <form action={formAction} className="space-y-4">
      {state.error ? (
        <p className="rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {state.error}
        </p>
      ) : null}

      <Button className="w-full" type="submit" disabled={isPending}>
        {isPending ? "Joining..." : "Accept invite"}
      </Button>
    </form>
  );
}
