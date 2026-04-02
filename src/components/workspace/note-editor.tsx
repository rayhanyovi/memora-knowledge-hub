"use client";

import { useMemo, useState, useTransition } from "react";
import {
  BlockEditor,
  type CollaborationUser,
  type PageReference,
} from "@blocksmith/editor";
import { useRouter } from "next/navigation";

import {
  archiveDocument,
  moveDocument,
  renameDocument,
  updateDocumentCover,
  updateDocumentIcon,
} from "@/src/actions/documents";
import { Button } from "@/src/components/ui/button";
import { Input } from "@/src/components/ui/input";
import { createMemoraRealtimePersistenceAdapter } from "@/src/lib/blocksmith/persistence";
import { createMemoraFileUploadAdapter } from "@/src/lib/blocksmith/uploads";
import {
  formatMissingEnvMessage,
  getPublicEnv,
  PUBLIC_REALTIME_ENV_KEYS,
  PUBLIC_SUPABASE_ENV_KEYS,
} from "@/src/lib/env";
import type { DocumentRow } from "@/src/types/database";

interface NoteEditorProps {
  workspaceName: string;
  workspaceType: "personal" | "team";
  workspaceId: string;
  documentId: string;
  title: string;
  icon: string | null;
  coverImagePath: string | null;
  parentId: string | null;
  documents: Pick<DocumentRow, "id" | "title" | "parent_id">[];
  pageReferences: PageReference[];
  collaborationUser: CollaborationUser;
}

export function NoteEditor({
  workspaceName,
  workspaceType,
  workspaceId,
  documentId,
  title,
  icon,
  coverImagePath,
  parentId,
  documents,
  pageReferences,
  collaborationUser,
}: NoteEditorProps) {
  const router = useRouter();
  const [draftTitle, setDraftTitle] = useState(title);
  const [draftIcon, setDraftIcon] = useState(icon ?? "");
  const [draftCoverImagePath, setDraftCoverImagePath] = useState(
    coverImagePath ?? "",
  );
  const [draftParentId, setDraftParentId] = useState(parentId ?? "");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [moveError, setMoveError] = useState<string | null>(null);
  const [archiveError, setArchiveError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const env = useMemo(() => getPublicEnv(), []);
  const editorConfigError =
    env.isSupabaseConfigured && env.isRealtimeConfigured
      ? null
      : formatMissingEnvMessage(
          "The collaborative editor",
          env.missingKeys.filter((key) =>
            [...PUBLIC_SUPABASE_ENV_KEYS, ...PUBLIC_REALTIME_ENV_KEYS].includes(
              key as
                | (typeof PUBLIC_SUPABASE_ENV_KEYS)[number]
                | (typeof PUBLIC_REALTIME_ENV_KEYS)[number],
            ),
          ),
        );
  const persistence = useMemo(
    () =>
      editorConfigError
        ? null
        : createMemoraRealtimePersistenceAdapter(workspaceId),
    [editorConfigError, workspaceId],
  );
  const fileUploadAdapter = useMemo(
    () => createMemoraFileUploadAdapter(workspaceId, documentId),
    [documentId, workspaceId],
  );
  const moveTargets = documents.filter((document) => document.id !== documentId);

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

  const commitIcon = () => {
    const normalizedIcon = draftIcon.trim();

    if (normalizedIcon === (icon ?? "")) {
      setDraftIcon(normalizedIcon);
      return;
    }

    startTransition(async () => {
      const result = await updateDocumentIcon(documentId, normalizedIcon);

      if (result.error) {
        setSaveError(result.error);
        return;
      }

      setDraftIcon(normalizedIcon);
      setSaveError(null);
      router.refresh();
    });
  };

  const commitCoverImagePath = () => {
    const normalizedCoverImagePath = draftCoverImagePath.trim();

    if (normalizedCoverImagePath === (coverImagePath ?? "")) {
      setDraftCoverImagePath(normalizedCoverImagePath);
      return;
    }

    startTransition(async () => {
      const result = await updateDocumentCover(
        documentId,
        normalizedCoverImagePath,
      );

      if (result.error) {
        setSaveError(result.error);
        return;
      }

      setDraftCoverImagePath(normalizedCoverImagePath);
      setSaveError(null);
      router.refresh();
    });
  };

  const commitMove = () => {
    const normalizedParentId = draftParentId || null;

    if (normalizedParentId === (parentId ?? null)) {
      return;
    }

    startTransition(async () => {
      const result = await moveDocument(documentId, normalizedParentId);

      if (result.error) {
        setMoveError(result.error);
        return;
      }

      setMoveError(null);
      router.refresh();
    });
  };

  const commitArchive = () => {
    startTransition(async () => {
      const result = await archiveDocument(documentId);

      if (result.error) {
        setArchiveError(result.error);
        return;
      }

      setArchiveError(null);

      if (result.redirectTo) {
        router.push(result.redirectTo);
        router.refresh();
      }
    });
  };

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <div className="border-b border-border bg-background/95 px-6 py-5 backdrop-blur">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-2">
          {draftCoverImagePath ? (
            <div
              className="h-32 w-full rounded-2xl border border-border bg-cover bg-center"
              style={{ backgroundImage: `url(${draftCoverImagePath})` }}
            />
          ) : null}
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            {workspaceType === "personal" ? "Personal Workspace" : "Team Workspace"}
          </p>
          <p className="text-sm text-muted-foreground">
            {workspaceName}
          </p>
          <div className="flex flex-wrap items-end gap-3">
            <div className="w-24 space-y-2">
              <label
                htmlFor="note-icon"
                className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground"
              >
                Icon
              </label>
              <Input
                id="note-icon"
                value={draftIcon}
                onChange={(event) => setDraftIcon(event.target.value)}
                onBlur={commitIcon}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    commitIcon();
                  }
                }}
                placeholder=":)"
                maxLength={8}
                className="h-10"
              />
            </div>
            <div className="min-w-[260px] flex-1 space-y-2">
              <label
                htmlFor="cover-image-path"
                className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground"
              >
                Cover image
              </label>
              <Input
                id="cover-image-path"
                value={draftCoverImagePath}
                onChange={(event) => setDraftCoverImagePath(event.target.value)}
                onBlur={commitCoverImagePath}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    commitCoverImagePath();
                  }
                }}
                placeholder="https://..."
                className="h-10"
              />
            </div>
            <div className="min-w-[220px] space-y-2">
              <label
                htmlFor="parent-note"
                className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground"
              >
                Parent note
              </label>
              <select
                id="parent-note"
                value={draftParentId}
                onChange={(event) => setDraftParentId(event.target.value)}
                className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="">Root level</option>
                {moveTargets.map((document) => (
                  <option key={document.id} value={document.id}>
                    {document.title}
                  </option>
                ))}
              </select>
            </div>
            <Button type="button" variant="outline" onClick={commitMove} disabled={isPending}>
              Move note
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={commitArchive}
              disabled={isPending}
              className="border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
            >
              Archive note
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Archive hides this entire note subtree. Restore is not available in v1.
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
            <span>{isPending ? "Saving changes..." : "Metadata saved to Supabase"}</span>
            {saveError ? <span className="text-destructive">{saveError}</span> : null}
            {moveError ? <span className="text-destructive">{moveError}</span> : null}
            {archiveError ? <span className="text-destructive">{archiveError}</span> : null}
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto bg-muted/40 px-4 py-6 sm:px-6">
        <div className="mx-auto w-full max-w-5xl rounded-2xl border border-border bg-card px-4 py-6 shadow-sm sm:px-6">
          {editorConfigError || !persistence ? (
            <div className="rounded-2xl border border-dashed border-border bg-secondary/20 p-6 text-sm text-muted-foreground">
              {editorConfigError}
            </div>
          ) : (
            <BlockEditor
              documentId={documentId}
              pageReferences={pageReferences}
              persistence={persistence}
              collaborationUser={collaborationUser}
              fileUploadAdapter={fileUploadAdapter}
              onNavigateToPage={(pageId) => {
                router.push(`/app/${workspaceId}/notes/${pageId}`);
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}
