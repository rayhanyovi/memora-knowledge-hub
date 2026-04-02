import "server-only";

import { createHash } from "node:crypto";

import { getPublicEnv } from "@/src/lib/env";
import { getMockWorkspaceInviteByToken } from "@/src/lib/e2e/mock-auth";
import { createAdminSupabaseClient } from "@/src/lib/supabase/admin";
import type { WorkspaceInviteRole } from "@/src/types/database";
import { isWorkspaceInviteExpired } from "@/src/lib/workspace-policies";

export interface WorkspaceInviteDetails {
  id: string;
  workspaceId: string;
  workspaceName: string;
  workspaceType: "personal" | "team";
  email: string;
  role: WorkspaceInviteRole;
  expiresAt: string;
  acceptedAt: string | null;
}

export function hashInviteToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function getWorkspaceInviteByToken(token: string) {
  if (getPublicEnv().isE2EAuthMockEnabled) {
    return getMockWorkspaceInviteByToken(token);
  }

  const admin = createAdminSupabaseClient();
  const { data: invite, error: inviteError } = await admin
    .from("workspace_invites")
    .select("id, workspace_id, email, role, expires_at, accepted_at")
    .eq("token_hash", hashInviteToken(token))
    .maybeSingle();

  if (inviteError || !invite) {
    return null;
  }

  const { data: workspace, error: workspaceError } = await admin
    .from("workspaces")
    .select("id, name, type")
    .eq("id", invite.workspace_id)
    .maybeSingle();

  if (workspaceError || !workspace) {
    return null;
  }

  return {
    id: invite.id,
    workspaceId: invite.workspace_id,
    workspaceName: workspace.name,
    workspaceType: workspace.type,
    email: invite.email,
    role: invite.role,
    expiresAt: invite.expires_at,
    acceptedAt: invite.accepted_at,
  } satisfies WorkspaceInviteDetails;
}

export function isInviteExpired(expiresAt: string) {
  return isWorkspaceInviteExpired(expiresAt);
}
