import "server-only";

import type { WorkspaceRole } from "@/src/types/database";
import { getPublicEnv } from "@/src/lib/env";
import {
  getMockDocumentForUser,
  getMockWorkspaceMembership,
} from "@/src/lib/e2e/mock-auth";
import { createServerSupabaseClient } from "@/src/lib/supabase/server";

const editorRoles: WorkspaceRole[] = ["owner", "admin", "editor"];

export async function getWorkspaceMembership(workspaceId: string, userId: string) {
  if (getPublicEnv().isE2EAuthMockEnabled) {
    return getMockWorkspaceMembership(workspaceId, userId);
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from("workspace_members")
    .select("workspace_id, user_id, role, joined_at")
    .eq("workspace_id", workspaceId)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

export async function requireWorkspaceRole(
  workspaceId: string,
  userId: string,
  allowedRoles: WorkspaceRole[],
) {
  const membership = await getWorkspaceMembership(workspaceId, userId);

  if (!membership) {
    throw new Error("You do not have access to this workspace.");
  }

  if (!allowedRoles.includes(membership.role)) {
    throw new Error("You do not have permission to perform this action.");
  }

  return membership;
}

export async function requireWorkspaceEditor(
  workspaceId: string,
  userId: string,
) {
  return requireWorkspaceRole(workspaceId, userId, editorRoles);
}

export async function requireDocumentRole(
  documentId: string,
  userId: string,
  allowedRoles: WorkspaceRole[],
) {
  if (getPublicEnv().isE2EAuthMockEnabled) {
    const document = getMockDocumentForUser(userId, documentId);

    if (!document) {
      throw new Error("Document not found.");
    }

    await requireWorkspaceRole(document.workspace_id, userId, allowedRoles);

    return {
      id: document.id,
      workspace_id: document.workspace_id,
    };

  }

  const supabase = await createServerSupabaseClient();
  const { data: document, error } = await supabase
    .from("documents")
    .select("id, workspace_id")
    .eq("id", documentId)
    .is("archived_at", null)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  if (!document) {
    throw new Error("Document not found.");
  }

  await requireWorkspaceRole(document.workspace_id, userId, allowedRoles);

  return document;
}

export async function requireDocumentEditor(documentId: string, userId: string) {
  return requireDocumentRole(documentId, userId, editorRoles);
}
