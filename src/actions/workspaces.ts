"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { requireUser } from "@/src/lib/auth";
import {
  formatMissingEnvMessage,
  getServerEnv,
  SERVER_ADMIN_ENV_KEYS,
} from "@/src/lib/env";
import { createMockTeamWorkspace } from "@/src/lib/e2e/mock-auth";
import { logMemoraEvent } from "@/src/lib/logger";
import { createAdminSupabaseClient } from "@/src/lib/supabase/admin";

export interface WorkspaceActionState {
  error?: string;
}

const createWorkspaceSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Workspace name is required.")
    .max(80, "Workspace name must be 80 characters or fewer."),
});

function starterTitle(workspaceName: string) {
  return `${workspaceName} Home`;
}

export async function createTeamWorkspace(
  _prevState: WorkspaceActionState,
  formData: FormData,
): Promise<WorkspaceActionState> {
  const env = getServerEnv();
  const parsed = createWorkspaceSchema.safeParse({
    name: formData.get("name"),
  });

  if (!parsed.success) {
    logMemoraEvent("workspace", "warn", "workspace.create.validation_failed", {
      reason: parsed.error.issues[0]?.message ?? "Invalid form submission.",
    });
    return {
      error: parsed.error.issues[0]?.message ?? "Invalid form submission.",
    };
  }

  const user = await requireUser();

  if (env.isE2EAuthMockEnabled) {
    const result = createMockTeamWorkspace(user, parsed.data.name);

    logMemoraEvent("workspace", "info", "workspace.create.succeeded", {
      userId: user.id,
      workspaceId: result.workspaceId,
      documentId: result.documentId,
      mockMode: true,
    });
    redirect(`/app/${result.workspaceId}`);
  }

  if (!env.isAdminConfigured) {
    return {
      error: formatMissingEnvMessage(
        "Team workspace creation",
        env.missingKeys.filter((key) =>
          SERVER_ADMIN_ENV_KEYS.includes(
            key as (typeof SERVER_ADMIN_ENV_KEYS)[number],
          ),
        ),
      ),
    };
  }

  const admin = createAdminSupabaseClient();

  const { data: workspace, error: workspaceError } = await admin
    .from("workspaces")
    .insert({
      type: "team",
      name: parsed.data.name,
      created_by: user.id,
    })
    .select("id, name")
    .single();

  if (workspaceError) {
    logMemoraEvent("workspace", "error", "workspace.create.failed", {
      userId: user.id,
      message: workspaceError.message,
      stage: "workspace_insert",
    });
    return {
      error: workspaceError.message,
    };
  }

  const { error: membershipError } = await admin.from("workspace_members").insert({
    workspace_id: workspace.id,
    user_id: user.id,
    role: "owner",
  });

  if (membershipError) {
    logMemoraEvent("workspace", "error", "workspace.create.failed", {
      userId: user.id,
      workspaceId: workspace.id,
      message: membershipError.message,
      stage: "membership_insert",
    });
    return {
      error: membershipError.message,
    };
  }

  const { data: document, error: documentError } = await admin
    .from("documents")
    .insert({
      workspace_id: workspace.id,
      parent_id: null,
      position: 0,
      title: starterTitle(workspace.name),
      created_by: user.id,
      updated_by: user.id,
    })
    .select("id")
    .single();

  if (documentError) {
    logMemoraEvent("workspace", "error", "workspace.create.failed", {
      userId: user.id,
      workspaceId: workspace.id,
      message: documentError.message,
      stage: "starter_document_insert",
    });
    return {
      error: documentError.message,
    };
  }

  const { error: bodyError } = await admin.from("document_bodies").insert({
    document_id: document.id,
    workspace_id: workspace.id,
    updated_by: user.id,
  });

  if (bodyError) {
    logMemoraEvent("workspace", "error", "workspace.create.failed", {
      userId: user.id,
      workspaceId: workspace.id,
      documentId: document.id,
      message: bodyError.message,
      stage: "starter_body_insert",
    });
    return {
      error: bodyError.message,
    };
  }

  logMemoraEvent("workspace", "info", "workspace.create.succeeded", {
    userId: user.id,
    workspaceId: workspace.id,
    documentId: document.id,
  });
  redirect(`/app/${workspace.id}`);
}
