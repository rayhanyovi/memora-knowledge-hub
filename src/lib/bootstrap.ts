import "server-only";

import type { User } from "@supabase/supabase-js";

import { getPublicEnv } from "@/src/lib/env";
import { ensureMockUserBootstrap } from "@/src/lib/e2e/mock-auth";
import { createAdminSupabaseClient } from "@/src/lib/supabase/admin";

function starterTitle(user: User) {
  const name =
    user.user_metadata?.display_name ||
    user.user_metadata?.full_name ||
    user.email?.split("@")[0] ||
    "there";

  return `${name}'s First Note`;
}

export async function ensureUserBootstrap(user: User) {
  if (getPublicEnv().isE2EAuthMockEnabled) {
    return ensureMockUserBootstrap(user);
  }

  const admin = createAdminSupabaseClient();

  const { error: profileError } = await admin.from("profiles").upsert(
    {
      id: user.id,
      email: user.email ?? "",
      display_name:
        user.user_metadata?.display_name || user.user_metadata?.full_name || null,
      avatar_url: user.user_metadata?.avatar_url || null,
    },
    { onConflict: "id" },
  );

  if (profileError) {
    throw profileError;
  }

  const { data: existingWorkspace, error: workspaceLookupError } = await admin
    .from("workspaces")
    .select("id")
    .eq("created_by", user.id)
    .eq("type", "personal")
    .maybeSingle();

  if (workspaceLookupError) {
    throw workspaceLookupError;
  }

  let workspaceId = existingWorkspace?.id;

  if (!workspaceId) {
    const { data, error } = await admin
      .from("workspaces")
      .insert({
        type: "personal",
        name: "Personal Workspace",
        created_by: user.id,
      })
      .select("id")
      .single();

    if (error) {
      throw error;
    }

    workspaceId = data.id;
  }

  const { data: membership } = await admin
    .from("workspace_members")
    .select("id")
    .eq("workspace_id", workspaceId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!membership) {
    const { error } = await admin.from("workspace_members").insert({
      workspace_id: workspaceId,
      user_id: user.id,
      role: "owner",
    });

    if (error) {
      throw error;
    }
  }

  const { data: starterDocument, error: starterLookupError } = await admin
    .from("documents")
    .select("id")
    .eq("workspace_id", workspaceId)
    .is("parent_id", null)
    .is("archived_at", null)
    .order("position", { ascending: true })
    .order("created_at", { ascending: true })
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (starterLookupError) {
    throw starterLookupError;
  }

  let documentId = starterDocument?.id;

  if (!documentId) {
    const { data, error } = await admin
      .from("documents")
      .insert({
        workspace_id: workspaceId,
        parent_id: null,
        position: 0,
        title: starterTitle(user),
        created_by: user.id,
        updated_by: user.id,
      })
      .select("id")
      .single();

    if (error) {
      throw error;
    }

    documentId = data.id;
  }

  const { data: existingBody } = await admin
    .from("document_bodies")
    .select("document_id")
    .eq("document_id", documentId)
    .maybeSingle();

  if (!existingBody) {
    const { error } = await admin.from("document_bodies").insert({
      document_id: documentId,
      workspace_id: workspaceId,
      updated_by: user.id,
    });

    if (error) {
      throw error;
    }
  }

  return {
    workspaceId,
    documentId,
  };
}
