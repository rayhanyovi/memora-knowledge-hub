"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireUser } from "@/src/lib/auth";
import { requireDocumentEditor, requireWorkspaceEditor } from "@/src/lib/authz";
import { ensureUserBootstrap } from "@/src/lib/bootstrap";
import { getWorkspaceLandingDocumentId } from "@/src/lib/data/documents";
import {
  canArchiveDocumentSubtree,
  collectDocumentSubtreeIds,
  placeDocumentInSiblingOrder,
  reorderSiblingDocumentPositions,
  validateDocumentMove,
} from "@/src/lib/document-tree";
import {
  archiveMockWorkspaceDocument,
  createMockWorkspaceDocument,
  getMockDocumentInWorkspace,
  moveMockWorkspaceDocument,
  placeMockWorkspaceDocument,
  renameMockWorkspaceDocument,
  reorderMockWorkspaceDocument,
  updateMockWorkspaceDocumentCover,
  updateMockWorkspaceDocumentIcon,
} from "@/src/lib/e2e/mock-auth";
import { getPublicEnv } from "@/src/lib/env";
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
  parent_id?: string | null;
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

  if (getPublicEnv().isE2EAuthMockEnabled) {
    const document = createMockWorkspaceDocument(workspaceId, user.id, null);
    redirect(`/app/${workspaceId}/notes/${document.id}`);
  }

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

  if (getPublicEnv().isE2EAuthMockEnabled) {
    const parentDocument = getMockDocumentInWorkspace(user.id, workspaceId, parentId);

    if (!parentDocument) {
      throw new Error("Parent document not found.");
    }

    const document = createMockWorkspaceDocument(workspaceId, user.id, parentId);
    redirect(`/app/${workspaceId}/notes/${document.id}`);
  }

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
    const document = await requireDocumentEditor(documentId, user.id);

    if (getPublicEnv().isE2EAuthMockEnabled) {
      const renamedDocument = renameMockWorkspaceDocument(
        documentId,
        user.id,
        normalizeTitle(title),
      );

      if (renamedDocument) {
        revalidatePath(`/app/${renamedDocument.workspace_id}`);
        revalidatePath(`/app/${renamedDocument.workspace_id}/notes/${documentId}`);
      }

      return {
        error: renamedDocument ? null : "Document not found.",
      };
    }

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

    revalidatePath(`/app/${document.workspace_id}`);
    revalidatePath(`/app/${document.workspace_id}/notes/${documentId}`);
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
    const document = await requireDocumentEditor(documentId, user.id);

    if (getPublicEnv().isE2EAuthMockEnabled) {
      const updatedDocument = updateMockWorkspaceDocumentIcon(
        documentId,
        user.id,
        normalizeIcon(icon),
      );

      if (updatedDocument) {
        revalidatePath(`/app/${updatedDocument.workspace_id}`);
        revalidatePath(`/app/${updatedDocument.workspace_id}/notes/${documentId}`);
      }

      return {
        error: updatedDocument ? null : "Document not found.",
      };
    }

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

    revalidatePath(`/app/${document.workspace_id}`);
    revalidatePath(`/app/${document.workspace_id}/notes/${documentId}`);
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
    const document = await requireDocumentEditor(documentId, user.id);

    if (getPublicEnv().isE2EAuthMockEnabled) {
      const updatedDocument = updateMockWorkspaceDocumentCover(
        documentId,
        user.id,
        normalizeCoverImagePath(coverImagePath),
      );

      if (updatedDocument) {
        revalidatePath(`/app/${updatedDocument.workspace_id}`);
        revalidatePath(`/app/${updatedDocument.workspace_id}/notes/${documentId}`);
      }

      return {
        error: updatedDocument ? null : "Document not found.",
      };
    }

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

    revalidatePath(`/app/${document.workspace_id}`);
    revalidatePath(`/app/${document.workspace_id}/notes/${documentId}`);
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

  if (getPublicEnv().isE2EAuthMockEnabled) {
    const workspaceId = reorderMockWorkspaceDocument(documentId, direction, user.id);

    if (!workspaceId) {
      throw new Error("Document not found.");
    }

    revalidatePath(`/app/${workspaceId}`);
    revalidatePath(`/app/${workspaceId}/notes/${documentId}`);
    return;
  }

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
  await writeSiblingPositions(
    reorderSiblingDocumentPositions(
      orderedSiblings.map((sibling) => ({
        ...sibling,
        parent_id: currentDocument.parent_id,
      })),
      currentDocument.id,
      direction,
    ),
    user.id,
  );

  revalidatePath(`/app/${currentDocument.workspace_id}`);
  revalidatePath(`/app/${currentDocument.workspace_id}/notes/${documentId}`);
}

export async function moveDocument(
  documentId: string,
  nextParentId: string | null,
) {
  const user = await requireUser();
  await requireDocumentEditor(documentId, user.id);

  if (getPublicEnv().isE2EAuthMockEnabled) {
    const result = moveMockWorkspaceDocument(documentId, user.id, nextParentId);

    if (result.workspaceId) {
      revalidatePath(`/app/${result.workspaceId}`);
      revalidatePath(`/app/${result.workspaceId}/notes/${documentId}`);
    }

    return {
      error: result.error,
    };
  }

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

  const moveValidationError = validateDocumentMove(
    workspaceDocuments,
    documentId,
    nextParentId,
  );

  if (moveValidationError) {
    return {
      error: moveValidationError,
    };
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

export async function placeDocument(
  documentId: string,
  targetParentId: string | null,
  targetIndex: number,
) {
  const user = await requireUser();
  await requireDocumentEditor(documentId, user.id);

  if (getPublicEnv().isE2EAuthMockEnabled) {
    const result = placeMockWorkspaceDocument(
      documentId,
      user.id,
      targetParentId,
      targetIndex,
    );

    if (result.workspaceId) {
      revalidatePath(`/app/${result.workspaceId}`);
      revalidatePath(`/app/${result.workspaceId}/notes/${documentId}`);
    }

    return {
      error: result.error,
    };
  }

  const supabase = await createServerSupabaseClient();
  const { data: currentDocument, error: currentDocumentError } = await supabase
    .from("documents")
    .select("id, workspace_id, parent_id, position, created_at, updated_at")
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

  if (workspaceDocumentsError) {
    return {
      error: workspaceDocumentsError.message,
    };
  }

  const moveValidationError = validateDocumentMove(
    workspaceDocuments,
    documentId,
    targetParentId,
  );

  if (moveValidationError) {
    return {
      error: moveValidationError,
    };
  }

  if (currentDocument.parent_id === targetParentId) {
    const currentSiblings = await listSiblingDocuments(
      currentDocument.workspace_id,
      currentDocument.parent_id,
    );

    await writeSiblingPositions(
      placeDocumentInSiblingOrder(
        currentSiblings.map((sibling) => ({
          ...sibling,
          parent_id: currentDocument.parent_id,
        })),
        documentId,
        targetIndex,
      ),
      user.id,
    );
  } else {
    const oldParentId = currentDocument.parent_id;
    const oldSiblings = await listSiblingDocuments(
      currentDocument.workspace_id,
      oldParentId,
    );
    const normalizedOldSiblings = oldSiblings
      .filter((sibling) => sibling.id !== documentId)
      .map((sibling, index) => ({
        ...sibling,
        position: index,
      }));

    const targetSiblings = await listSiblingDocuments(
      currentDocument.workspace_id,
      targetParentId,
    );
    const movedDocument = {
      id: currentDocument.id,
      parent_id: targetParentId,
      position: targetIndex,
      created_at: currentDocument.created_at,
      updated_at: currentDocument.updated_at,
    };

    const { error: parentUpdateError } = await supabase
      .from("documents")
      .update({
        parent_id: targetParentId,
        position: Math.max(0, Math.min(targetIndex, targetSiblings.length)),
        updated_by: user.id,
      })
      .eq("id", documentId);

    if (parentUpdateError) {
      return {
        error: parentUpdateError.message,
      };
    }

    await writeSiblingPositions(normalizedOldSiblings, user.id);
    await writeSiblingPositions(
      placeDocumentInSiblingOrder(
        [
          ...targetSiblings.map((sibling) => ({
            ...sibling,
            parent_id: targetParentId,
          })),
          movedDocument,
        ],
        documentId,
        targetIndex,
      ),
      user.id,
    );
  }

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

  if (getPublicEnv().isE2EAuthMockEnabled) {
    const result = archiveMockWorkspaceDocument(documentId, user.id);

    if (result.workspaceId) {
      revalidatePath(`/app/${result.workspaceId}`);
      revalidatePath(`/app/${result.workspaceId}/notes/${documentId}`);
    }

    return {
      error: result.error,
      redirectTo: result.redirectTo,
    };
  }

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

  const idsToArchive = collectDocumentSubtreeIds(workspaceDocuments, documentId);

  if (!canArchiveDocumentSubtree(workspaceDocuments.length, idsToArchive.size)) {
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

function readStringField(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export async function submitRenameDocument(
  documentId: string,
  formData: FormData,
) {
  await renameDocument(documentId, readStringField(formData, "title"));
}

export async function submitDocumentIcon(
  documentId: string,
  formData: FormData,
) {
  await updateDocumentIcon(documentId, readStringField(formData, "icon"));
}

export async function submitDocumentCover(
  documentId: string,
  formData: FormData,
) {
  await updateDocumentCover(
    documentId,
    readStringField(formData, "coverImagePath"),
  );
}

export async function submitMoveDocument(
  documentId: string,
  formData: FormData,
) {
  const parentId = readStringField(formData, "parentId").trim();
  await moveDocument(documentId, parentId || null);
}

export async function submitArchiveDocument(
  documentId: string,
) {
  const result = await archiveDocument(documentId);

  if (result.redirectTo) {
    redirect(result.redirectTo);
  }
}
