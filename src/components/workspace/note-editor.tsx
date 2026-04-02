"use client";

import { useMemo, useState, useTransition } from "react";
import { BlockEditor, type PageReference } from "@blocksmith/editor";
import { useRouter } from "next/navigation";

import { renameDocument } from "@/src/actions/documents";
import { Input } from "@/src/components/ui/input";
import { createMemoraKickoffPersistenceAdapter } from "@/src/lib/blocksmith/persistence";

interface NoteEditorProps {
  workspaceName: string;
  workspaceType: "personal" | "team";
  workspaceId: string;
  documentId: string;
  title: string;
  pageReferences: PageReference[];
}

export function NoteEditor({
  workspaceName,
  workspaceType,
  workspaceId,
  documentId,
  title,
  pageReferences,
}: NoteEditorProps) {
  const router = useRouter();
  const [draftTitle, setDraftTitle] = useState(title);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const persistence = useMemo(
    () => createMemoraKickoffPersistenceAdapter(workspaceId),
    [workspaceId],
  );

  const commitTitle = () => {
    const normalizedTitle = draftTitle.trim() || "Untitled";

    if (normalizedTitle === title) {
      setDraftTitle(normalizedTitle);
      return;
    }

    startTransition(async () => {
      const result = await renameDocument(documentId, normalizedTitle);

      if (result.error) {
        setSaveError(result.error);
        return;
      }

      setDraftTitle(normalizedTitle);
      setSaveError(null);
      router.refresh();
    });
  };

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <div className="border-b border-border bg-background/95 px-6 py-5 backdrop-blur">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-2">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            {workspaceType === "personal" ? "Personal Workspace" : "Team Workspace"}
          </p>
          <p className="text-sm text-muted-foreground">
            {workspaceName}
          </p>
          <Input
            className="h-auto border-0 px-0 py-0 text-3xl font-semibold tracking-tight shadow-none focus-visible:ring-0"
            value={draftTitle}
            onChange={(event) => setDraftTitle(event.target.value)}
            onBlur={commitTitle}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                commitTitle();
              }
            }}
            aria-label="Document title"
          />
          <div className="flex items-center gap-3 text-sm text-muted-foreground">
            <span>{isPending ? "Saving title..." : "Title saved to Supabase"}</span>
            {saveError ? <span className="text-destructive">{saveError}</span> : null}
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto bg-muted/40 px-4 py-6 sm:px-6">
        <div className="mx-auto w-full max-w-5xl rounded-2xl border border-border bg-card px-4 py-6 shadow-sm sm:px-6">
          <BlockEditor
            documentId={documentId}
            pageReferences={pageReferences}
            persistence={persistence}
            onNavigateToPage={(pageId) => {
              router.push(`/app/${workspaceId}/notes/${pageId}`);
            }}
          />
        </div>
      </div>
    </div>
  );
}
