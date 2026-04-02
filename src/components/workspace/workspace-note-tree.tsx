"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { ChevronDown, ChevronUp, FileText, GripVertical, Plus } from "lucide-react";
import { useRouter } from "next/navigation";

import {
  createChildNote,
  placeDocument,
  reorderSiblingNote,
} from "@/src/actions/documents";
import { Button } from "@/src/components/ui/button";
import { cn } from "@/src/lib/utils";
import type { DocumentRow } from "@/src/types/database";

type TreeDocument = DocumentRow & {
  children: TreeDocument[];
};

interface WorkspaceNoteTreeProps {
  workspaceId: string;
  documents: DocumentRow[];
  activeDocumentId: string;
}

function buildDocumentTree(documents: DocumentRow[]) {
  const documentsById = new Map<string, TreeDocument>(
    documents.map((document) => [document.id, { ...document, children: [] }]),
  );
  const rootDocuments: TreeDocument[] = [];

  for (const document of documents) {
    const node = documentsById.get(document.id);

    if (!node) {
      continue;
    }

    if (document.parent_id) {
      const parent = documentsById.get(document.parent_id);

      if (parent) {
        parent.children.push(node);
        continue;
      }
    }

    rootDocuments.push(node);
  }

  return rootDocuments;
}

export function WorkspaceNoteTree({
  workspaceId,
  documents,
  activeDocumentId,
}: WorkspaceNoteTreeProps) {
  const router = useRouter();
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [treeError, setTreeError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const rootDocuments = useMemo(() => buildDocumentTree(documents), [documents]);

  const handleDrop = (targetParentId: string | null, targetIndex: number) => {
    if (!draggedId) {
      return;
    }

    startTransition(async () => {
      const result = await placeDocument(draggedId, targetParentId, targetIndex);

      if (result.error) {
        setTreeError(result.error);
        return;
      }

      setTreeError(null);
      setDraggedId(null);
      router.refresh();
    });
  };

  const handleCreateChildNote = (parentDocumentId: string) => {
    startTransition(async () => {
      const result = await createChildNote(workspaceId, parentDocumentId);

      if (result.error) {
        setTreeError(result.error);
        return;
      }

      setTreeError(null);

      if (result.redirectTo) {
        router.push(result.redirectTo);
        return;
      }

      router.refresh();
    });
  };

  const handleReorderNote = (
    documentId: string,
    direction: "up" | "down",
  ) => {
    startTransition(async () => {
      const result = await reorderSiblingNote(documentId, direction);

      if (result.error) {
        setTreeError(result.error);
        return;
      }

      setTreeError(null);
      router.refresh();
    });
  };

  const renderDocumentLinks = (nodes: TreeDocument[], depth = 0) =>
    nodes.map((document, index) => {
      const isActive = document.id === activeDocumentId;

      return (
        <div key={document.id} className="space-y-1">
          <div
            className={cn(
              "group flex items-center gap-2 rounded-xl px-2 py-1.5 transition-colors",
              isActive ? "bg-sidebar-primary/10" : "hover:bg-sidebar-accent/70",
              draggedId === document.id ? "opacity-60" : null,
            )}
            style={{ paddingLeft: `${depth * 14 + 8}px` }}
            draggable
            onDragStart={() => setDraggedId(document.id)}
            onDragEnd={() => setDraggedId(null)}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              handleDrop(document.parent_id, index);
            }}
          >
            <span className="text-muted-foreground">
              <GripVertical className="size-4" />
            </span>

            <Link
              href={`/app/${workspaceId}/notes/${document.id}`}
              className={cn(
                "flex min-w-0 flex-1 items-center gap-3 rounded-lg px-2 py-1.5 text-sm transition-colors",
                isActive
                  ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-sm"
                  : "text-sidebar-foreground hover:text-sidebar-accent-foreground",
              )}
            >
              <span className="flex size-8 items-center justify-center rounded-lg border border-border/70 bg-background/80">
                {document.icon ? <span>{document.icon}</span> : <FileText className="size-4" />}
              </span>
              <span className="truncate font-medium">{document.title}</span>
            </Link>

            <div className="flex shrink-0 items-center gap-1 opacity-70 group-hover:opacity-100">
              <Button
                size="icon"
                type="button"
                variant="ghost"
                aria-label={`Move ${document.title} up`}
                className="size-8"
                disabled={isPending}
                onClick={() => handleReorderNote(document.id, "up")}
              >
                <ChevronUp className="size-4" />
              </Button>
              <Button
                size="icon"
                type="button"
                variant="ghost"
                aria-label={`Move ${document.title} down`}
                className="size-8"
                disabled={isPending}
                onClick={() => handleReorderNote(document.id, "down")}
              >
                <ChevronDown className="size-4" />
              </Button>
              <Button
                size="icon"
                type="button"
                variant="ghost"
                aria-label={`Create child note under ${document.title}`}
                className="size-8"
                disabled={isPending}
                onClick={() => handleCreateChildNote(document.id)}
              >
                <Plus className="size-4" />
              </Button>
            </div>
          </div>

          {document.children.length ? renderDocumentLinks(document.children, depth + 1) : null}
        </div>
      );
    });

  return (
    <>
      {treeError ? (
        <div className="mb-3 rounded-xl border border-destructive/20 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {treeError}
        </div>
      ) : null}

      <div
        className="space-y-1"
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          handleDrop(null, rootDocuments.length);
        }}
      >
        {rootDocuments.length ? (
          renderDocumentLinks(rootDocuments)
        ) : (
          <div className="rounded-2xl border border-dashed border-sidebar-border bg-sidebar-accent/40 px-4 py-5 text-sm text-muted-foreground">
            No notes yet. Create your first top-level note to start the workspace tree.
          </div>
        )}
      </div>
    </>
  );
}
