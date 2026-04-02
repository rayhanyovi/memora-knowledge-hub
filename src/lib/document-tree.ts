export type TreeDocumentOrderRow = {
  id: string;
  parent_id: string | null;
  position: number;
  created_at: string;
  updated_at: string;
};

type ReorderDirection = "up" | "down";

export function reorderSiblingDocumentPositions(
  siblings: TreeDocumentOrderRow[],
  documentId: string,
  direction: ReorderDirection,
) {
  const orderedSiblings = [...siblings];
  const currentIndex = orderedSiblings.findIndex(
    (sibling) => sibling.id === documentId,
  );

  if (currentIndex < 0) {
    throw new Error("Document not found in sibling order.");
  }

  const targetIndex = direction === "up" ? currentIndex - 1 : currentIndex + 1;

  if (targetIndex >= 0 && targetIndex < orderedSiblings.length) {
    [orderedSiblings[currentIndex], orderedSiblings[targetIndex]] = [
      orderedSiblings[targetIndex],
      orderedSiblings[currentIndex],
    ];
  }

  return orderedSiblings.map((sibling, index) => ({
    ...sibling,
    position: index,
  }));
}

export function placeDocumentInSiblingOrder(
  siblings: TreeDocumentOrderRow[],
  documentId: string,
  targetIndex: number,
) {
  const orderedSiblings = [...siblings];
  const currentIndex = orderedSiblings.findIndex(
    (sibling) => sibling.id === documentId,
  );

  if (currentIndex < 0) {
    throw new Error("Document not found in sibling order.");
  }

  const [currentDocument] = orderedSiblings.splice(currentIndex, 1);
  const boundedTargetIndex = Math.max(
    0,
    Math.min(
      targetIndex - (currentIndex < targetIndex ? 1 : 0),
      orderedSiblings.length,
    ),
  );

  orderedSiblings.splice(boundedTargetIndex, 0, currentDocument);

  return orderedSiblings.map((sibling, index) => ({
    ...sibling,
    position: index,
  }));
}

export function validateDocumentMove(
  documents: Array<Pick<TreeDocumentOrderRow, "id" | "parent_id">>,
  documentId: string,
  nextParentId: string | null,
) {
  if (nextParentId === documentId) {
    return "A note cannot become its own parent.";
  }

  if (!nextParentId) {
    return null;
  }

  const targetDocument = documents.find((document) => document.id === nextParentId);

  if (!targetDocument) {
    return "Target parent note not found.";
  }

  let ancestorId: string | null = targetDocument.id;

  while (ancestorId) {
    if (ancestorId === documentId) {
      return "A note cannot be moved into its own descendant.";
    }

    ancestorId =
      documents.find((document) => document.id === ancestorId)?.parent_id ?? null;
  }

  return null;
}

export function collectDocumentSubtreeIds(
  documents: Array<Pick<TreeDocumentOrderRow, "id" | "parent_id">>,
  rootDocumentId: string,
) {
  const idsToArchive = new Set<string>([rootDocumentId]);
  let changed = true;

  while (changed) {
    changed = false;

    for (const document of documents) {
      if (
        document.parent_id &&
        idsToArchive.has(document.parent_id) &&
        !idsToArchive.has(document.id)
      ) {
        idsToArchive.add(document.id);
        changed = true;
      }
    }
  }

  return idsToArchive;
}

export function canArchiveDocumentSubtree(
  activeDocumentCount: number,
  archiveCount: number,
) {
  return activeDocumentCount > archiveCount;
}
