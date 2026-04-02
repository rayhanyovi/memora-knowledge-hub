"use server";

import { redirect } from "next/navigation";

import { requireUser } from "@/src/lib/auth";
import { requireDocumentEditor, requireWorkspaceEditor } from "@/src/lib/authz";
import { ensureUserBootstrap } from "@/src/lib/bootstrap";
import { createServerSupabaseClient } from "@/src/lib/supabase/server";

function normalizeTitle(title: string) {
  const trimmed = title.trim();
  return trimmed.length > 0 ? trimmed : "Untitled";
}

export async function bootstrapUser() {
  const user = await requireUser();
  return ensureUserBootstrap(user);
}

export async function createWorkspaceNote(workspaceId: string) {
  const user = await requireUser();
  await requireWorkspaceEditor(workspaceId, user.id);
  const supabase = await createServerSupabaseClient();

  const { data: document, error: documentError } = await supabase
    .from("documents")
    .insert({
      workspace_id: workspaceId,
      parent_id: null,
      title: "Untitled",
      created_by: user.id,
      updated_by: user.id,
    })
    .select("id")
    .single();

  if (documentError) {
    throw documentError;
  }

  const { error: bodyError } = await supabase.from("document_bodies").insert({
    document_id: document.id,
    workspace_id: workspaceId,
    updated_by: user.id,
  });

  if (bodyError) {
    throw bodyError;
  }

  redirect(`/app/${workspaceId}/notes/${document.id}`);
}

export async function renameDocument(documentId: string, title: string) {
  const user = await requireUser();
  try {
    await requireDocumentEditor(documentId, user.id);
    const supabase = await createServerSupabaseClient();

    const { error } = await supabase
      .from("documents")
      .update({
        title: normalizeTitle(title),
        updated_by: user.id,
      })
      .eq("id", documentId);

    if (error) {
      return {
        error: error.message,
      };
    }
  } catch (error) {
    return {
      error:
        error instanceof Error ? error.message : "Unable to rename the document.",
    };
  }

  return {
    error: null,
  };
}
