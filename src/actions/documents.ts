"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireUser } from "@/src/lib/auth";
import { requireDocumentEditor, requireWorkspaceEditor } from "@/src/lib/authz";
import { ensureUserBootstrap } from "@/src/lib/bootstrap";
import { createServerSupabaseClient } from "@/src/lib/supabase/server";

function normalizeTitle(title: string) {
  const trimmed = title.trim();
  return trimmed.length > 0 ? trimmed : "Untitled";
}

type ReorderDirection = "up" | "down";

async function getNextSiblingPosition(
  workspaceId: string,
  parentId: string | null,
) {
  const supabase = await createServerSupabaseClient();
  let query = supabase
    .from("documents")
    .select("position")
    .eq("workspace_id", workspaceId)
    .is("archived_at", null)
    .order("position", { ascending: false })
    .limit(1);

  query = parentId ? query.eq("parent_id", parentId) : query.is("parent_id", null);

  const { data, error } = await query.maybeSingle();

  if (error) {
    throw error;
  }

  return (data?.position ?? -1) + 1;
}

export async function bootstrapUser() {
  const user = await requireUser();
  return ensureUserBootstrap(user);
}

export async function createWorkspaceNote(workspaceId: string) {
  const user = await requireUser();
  await requireWorkspaceEditor(workspaceId, user.id);
  const supabase = await createServerSupabaseClient();
  const position = await getNextSiblingPosition(workspaceId, null);

  const { data: document, error: documentError } = await supabase
    .from("documents")
    .insert({
      workspace_id: workspaceId,
      parent_id: null,
      position,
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

export async function createChildNote(workspaceId: string, parentId: string) {
  const user = await requireUser();
  await requireWorkspaceEditor(workspaceId, user.id);
  const supabase = await createServerSupabaseClient();
  const { data: parentDocument, error: parentError } = await supabase
    .from("documents")
    .select("id")
    .eq("workspace_id", workspaceId)
    .eq("id", parentId)
    .is("archived_at", null)
    .maybeSingle();

  if (parentError) {
    throw parentError;
  }

  if (!parentDocument) {
    throw new Error("Parent document not found.");
  }

  const position = await getNextSiblingPosition(workspaceId, parentId);
  const { data: document, error: documentError } = await supabase
    .from("documents")
    .insert({
      workspace_id: workspaceId,
      parent_id: parentId,
      position,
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

export async function reorderSiblingNote(
  documentId: string,
  direction: ReorderDirection,
) {
  const user = await requireUser();
  await requireDocumentEditor(documentId, user.id);

  const supabase = await createServerSupabaseClient();
  const { data: currentDocument, error: documentError } = await supabase
    .from("documents")
    .select("id, workspace_id, parent_id, position, created_at, updated_at")
    .eq("id", documentId)
    .is("archived_at", null)
    .single();

  if (documentError) {
    throw documentError;
  }

  let siblingQuery = supabase
    .from("documents")
    .select("id, position, created_at, updated_at")
    .eq("workspace_id", currentDocument.workspace_id)
    .is("archived_at", null)
    .order("position", { ascending: true })
    .order("created_at", { ascending: true })
    .order("updated_at", { ascending: false });

  siblingQuery = currentDocument.parent_id
    ? siblingQuery.eq("parent_id", currentDocument.parent_id)
    : siblingQuery.is("parent_id", null);

  const { data: siblings, error: siblingError } = await siblingQuery;

  if (siblingError || !siblings?.length) {
    throw siblingError ?? new Error("Unable to load sibling documents.");
  }

  const orderedSiblings = [...siblings];
  const currentIndex = orderedSiblings.findIndex(
    (sibling) => sibling.id === currentDocument.id,
  );

  if (currentIndex < 0) {
    throw new Error("Document not found in sibling order.");
  }

  const targetIndex = direction === "up" ? currentIndex - 1 : currentIndex + 1;

  if (targetIndex < 0 || targetIndex >= orderedSiblings.length) {
    return;
  }

  [orderedSiblings[currentIndex], orderedSiblings[targetIndex]] = [
    orderedSiblings[targetIndex],
    orderedSiblings[currentIndex],
  ];

  const updates = orderedSiblings
    .map((sibling, index) => {
      if (sibling.position === index) {
        return null;
      }

      return supabase
        .from("documents")
        .update({
          position: index,
          updated_by: user.id,
        })
        .eq("id", sibling.id);
    })
    .filter((update) => update !== null);

  const results = await Promise.all(updates);
  const updateError = results.find((result) => result.error)?.error;

  if (updateError) {
    throw updateError;
  }

  revalidatePath(`/app/${currentDocument.workspace_id}`);
  revalidatePath(`/app/${currentDocument.workspace_id}/notes/${documentId}`);
}
