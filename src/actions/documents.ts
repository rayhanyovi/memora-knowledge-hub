"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireUser } from "@/src/lib/auth";
import { requireDocumentEditor, requireWorkspaceEditor } from "@/src/lib/authz";
import { ensureUserBootstrap } from "@/src/lib/bootstrap";
import { getWorkspaceLandingDocumentId } from "@/src/lib/data/documents";
import { createServerSupabaseClient } from "@/src/lib/supabase/server";

function normalizeTitle(title: string) {
  const trimmed = title.trim();
  return trimmed.length > 0 ? trimmed : "Untitled";
}

function normalizeIcon(icon: string) {
  const trimmed = icon.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function normalizeCoverImagePath(coverImagePath: string) {
  const trimmed = coverImagePath.trim();
  return trimmed.length > 0 ? trimmed : null;
}

type ReorderDirection = "up" | "down";
type DocumentOrderRow = {
  id: string;
  position: number;
  created_at: string;
  updated_at: string;
};

interface DocumentActionResult {
  error: string | null;
  redirectTo?: string;
}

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

async function listSiblingDocuments(
  workspaceId: string,
  parentId: string | null,
) {
  const supabase = await createServerSupabaseClient();
  let siblingQuery = supabase
    .from("documents")
    .select("id, position, created_at, updated_at")
    .eq("workspace_id", workspaceId)
    .is("archived_at", null)
    .order("position", { ascending: true })
    .order("created_at", { ascending: true })
    .order("updated_at", { ascending: false });

  siblingQuery = parentId
    ? siblingQuery.eq("parent_id", parentId)
    : siblingQuery.is("parent_id", null);

  const { data, error } = await siblingQuery;

  if (error) {
    throw error;
  }

  return (data ?? []) as DocumentOrderRow[];
}

async function writeSiblingPositions(
  orderedSiblings: DocumentOrderRow[],
  userId: string,
) {
  const supabase = await createServerSupabaseClient();
  const updates = orderedSiblings
    .map((sibling, index) => {
      if (sibling.position === index) {
        return null;
      }

      return supabase
        .from("documents")
        .update({
          position: index,
          updated_by: userId,
        })
        .eq("id", sibling.id);
    })
    .filter((update) => update !== null);

  const results = await Promise.all(updates);
  const updateError = results.find((result) => result.error)?.error;

  if (updateError) {
    throw updateError;
  }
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

export async function updateDocumentIcon(documentId: string, icon: string) {
  const user = await requireUser();

  try {
    await requireDocumentEditor(documentId, user.id);
    const supabase = await createServerSupabaseClient();
    const { error } = await supabase
      .from("documents")
      .update({
        icon: normalizeIcon(icon),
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
        error instanceof Error ? error.message : "Unable to update the document icon.",
    };
  }

  return {
    error: null,
  };
}

export async function updateDocumentCover(
  documentId: string,
  coverImagePath: string,
) {
  const user = await requireUser();

  try {
    await requireDocumentEditor(documentId, user.id);
    const supabase = await createServerSupabaseClient();
    const { error } = await supabase
      .from("documents")
      .update({
        cover_image_path: normalizeCoverImagePath(coverImagePath),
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
        error instanceof Error
          ? error.message
          : "Unable to update the document cover.",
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

  const orderedSiblings = await listSiblingDocuments(
    currentDocument.workspace_id,
    currentDocument.parent_id,
  );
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

  await writeSiblingPositions(orderedSiblings, user.id);

  revalidatePath(`/app/${currentDocument.workspace_id}`);
  revalidatePath(`/app/${currentDocument.workspace_id}/notes/${documentId}`);
}

export async function moveDocument(
  documentId: string,
  nextParentId: string | null,
) {
  const user = await requireUser();
  await requireDocumentEditor(documentId, user.id);

  const supabase = await createServerSupabaseClient();
  const { data: currentDocument, error: currentDocumentError } = await supabase
    .from("documents")
    .select("id, workspace_id, parent_id")
    .eq("id", documentId)
    .is("archived_at", null)
    .single();

  if (currentDocumentError) {
    return {
      error: currentDocumentError.message,
    };
  }

  if (nextParentId === documentId) {
    return {
      error: "A note cannot become its own parent.",
    };
  }

  if (currentDocument.parent_id === nextParentId) {
    return {
      error: null,
    };
  }

  const { data: workspaceDocuments, error: workspaceDocumentsError } = await supabase
    .from("documents")
    .select("id, parent_id")
    .eq("workspace_id", currentDocument.workspace_id)
    .is("archived_at", null);

  if (workspaceDocumentsError) {
    return {
      error: workspaceDocumentsError.message,
    };
  }

  if (nextParentId) {
    const targetDocument = workspaceDocuments.find(
      (document) => document.id === nextParentId,
    );

    if (!targetDocument) {
      return {
        error: "Target parent note not found.",
      };
    }

    let ancestorId: string | null = targetDocument.id;

    while (ancestorId) {
      if (ancestorId === documentId) {
        return {
          error: "A note cannot be moved into its own descendant.",
        };
      }

      ancestorId =
        workspaceDocuments.find((document) => document.id === ancestorId)?.parent_id ??
        null;
    }
  }

  const oldParentId = currentDocument.parent_id;
  const nextPosition = await getNextSiblingPosition(
    currentDocument.workspace_id,
    nextParentId,
  );
  const { error: moveError } = await supabase
    .from("documents")
    .update({
      parent_id: nextParentId,
      position: nextPosition,
      updated_by: user.id,
    })
    .eq("id", documentId);

  if (moveError) {
    return {
      error: moveError.message,
    };
  }

  await writeSiblingPositions(
    await listSiblingDocuments(currentDocument.workspace_id, oldParentId),
    user.id,
  );

  revalidatePath(`/app/${currentDocument.workspace_id}`);
  revalidatePath(`/app/${currentDocument.workspace_id}/notes/${documentId}`);

  return {
    error: null,
  };
}

export async function archiveDocument(
  documentId: string,
): Promise<DocumentActionResult> {
  const user = await requireUser();
  await requireDocumentEditor(documentId, user.id);

  const supabase = await createServerSupabaseClient();
  const { data: currentDocument, error: currentDocumentError } = await supabase
    .from("documents")
    .select("id, workspace_id")
    .eq("id", documentId)
    .is("archived_at", null)
    .single();

  if (currentDocumentError) {
    return {
      error: currentDocumentError.message,
    };
  }

  const { data: workspaceDocuments, error: workspaceDocumentsError } = await supabase
    .from("documents")
    .select("id, parent_id")
    .eq("workspace_id", currentDocument.workspace_id)
    .is("archived_at", null);

  if (workspaceDocumentsError || !workspaceDocuments?.length) {
    return {
      error:
        workspaceDocumentsError?.message ?? "Unable to inspect the workspace notes.",
    };
  }

  const idsToArchive = new Set<string>([documentId]);
  let changed = true;

  while (changed) {
    changed = false;

    for (const document of workspaceDocuments) {
      if (document.parent_id && idsToArchive.has(document.parent_id) && !idsToArchive.has(document.id)) {
        idsToArchive.add(document.id);
        changed = true;
      }
    }
  }

  if (workspaceDocuments.length === idsToArchive.size) {
    return {
      error: "Archive is blocked because the workspace must keep at least one active note.",
    };
  }

  const { error: archiveError } = await supabase
    .from("documents")
    .update({
      archived_at: new Date().toISOString(),
      updated_by: user.id,
    })
    .in("id", [...idsToArchive]);

  if (archiveError) {
    return {
      error: archiveError.message,
    };
  }

  const redirectDocumentId = await getWorkspaceLandingDocumentId(
    currentDocument.workspace_id,
  );

  if (!redirectDocumentId) {
    return {
      error: "Unable to resolve the next active note after archiving.",
    };
  }

  revalidatePath(`/app/${currentDocument.workspace_id}`);
  revalidatePath(`/app/${currentDocument.workspace_id}/notes/${documentId}`);

  return {
    error: null,
    redirectTo: `/app/${currentDocument.workspace_id}/notes/${redirectDocumentId}`,
  };
}
