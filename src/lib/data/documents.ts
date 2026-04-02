import "server-only";

import type { DocumentRow } from "@/src/types/database";
import { createServerSupabaseClient } from "@/src/lib/supabase/server";

export async function listWorkspaceRootDocuments(workspaceId: string) {
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from("documents")
    .select(
      "id, workspace_id, parent_id, title, icon, cover_image_path, created_by, updated_by, archived_at, created_at, updated_at",
    )
    .eq("workspace_id", workspaceId)
    .is("parent_id", null)
    .is("archived_at", null)
    .order("position", { ascending: true })
    .order("updated_at", { ascending: false });

  if (error) {
    return [] as DocumentRow[];
  }

  return data as DocumentRow[];
}

export async function getWorkspaceLandingDocumentId(workspaceId: string) {
  const supabase = await createServerSupabaseClient();
  const { data: rootDocument } = await supabase
    .from("documents")
    .select("id")
    .eq("workspace_id", workspaceId)
    .is("parent_id", null)
    .is("archived_at", null)
    .order("position", { ascending: true })
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (rootDocument?.id) {
    return rootDocument.id;
  }

  const { data: fallbackDocument } = await supabase
    .from("documents")
    .select("id")
    .eq("workspace_id", workspaceId)
    .is("archived_at", null)
    .order("position", { ascending: true })
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  return fallbackDocument?.id ?? null;
}

export async function getDocumentInWorkspace(
  workspaceId: string,
  documentId: string,
) {
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from("documents")
    .select(
      "id, workspace_id, parent_id, title, icon, cover_image_path, created_by, updated_by, archived_at, created_at, updated_at",
    )
    .eq("workspace_id", workspaceId)
    .eq("id", documentId)
    .is("archived_at", null)
    .single();

  if (error) {
    return null;
  }

  return data as DocumentRow;
}
