"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import type { CollaborationUser, PageReference } from "@blocksmith/editor";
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
import { Label } from "@/src/components/ui/label";
import { Select } from "@/src/components/ui/select";
import { BlockEditorShell } from "@/src/components/workspace/block-editor-shell";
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
  const [metadataError, setMetadataError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const titleInputRef = useRef<HTMLInputElement>(null);
  const iconInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);
  const parentSelectRef = useRef<HTMLSelectElement>(null);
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
  // Blocksmith's cursor-presence plugin crashes in the Playwright mock stack.
  // Realtime Yjs sync still works without passing a collaboration user here.
  const editorCollaborationUser = env.isE2EAuthMockEnabled
    ? undefined
    : collaborationUser;
  const moveTargets = documents.filter((document) => document.id !== documentId);

  useEffect(() => {
    setDraftTitle(title);
  }, [title]);

  useEffect(() => {
    setDraftIcon(icon ?? "");
  }, [icon]);

  useEffect(() => {
    setDraftCoverImagePath(coverImagePath ?? "");
  }, [coverImagePath]);

  useEffect(() => {
    setDraftParentId(parentId ?? "");
  }, [parentId]);

  const handleActionResult = async (
    action: () => Promise<{ error: string | null; redirectTo?: string }>,
  ) => {
    startTransition(async () => {
      const result = await action();

      if (result.error) {
        setMetadataError(result.error);
        return;
      }

      setMetadataError(null);

      if (result.redirectTo) {
        router.push(result.redirectTo);
        return;
      }

      router.refresh();
    });
  };

  const handleSaveTitle = async () => {
    const normalizedTitle = titleInputRef.current?.value.trim() || "Untitled";
    setDraftTitle(normalizedTitle);
    await handleActionResult(() => renameDocument(documentId, normalizedTitle));
  };

  const handleSaveIcon = async () => {
    const normalizedIcon = iconInputRef.current?.value.trim() ?? "";
    setDraftIcon(normalizedIcon);
    await handleActionResult(() => updateDocumentIcon(documentId, normalizedIcon));
  };

  const handleSaveCover = async () => {
    const normalizedCoverImagePath = coverInputRef.current?.value.trim() ?? "";
    setDraftCoverImagePath(normalizedCoverImagePath);
    await handleActionResult(() =>
      updateDocumentCover(documentId, normalizedCoverImagePath),
    );
  };

  const handleMoveDocument = async () => {
    await handleActionResult(() =>
      moveDocument(documentId, parentSelectRef.current?.value.trim() || null),
    );
  };

  const handleArchiveDocument = async () => {
    await handleActionResult(() => archiveDocument(documentId));
  };

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <div className="border-b border-border bg-background/95 px-6 py-5 backdrop-blur">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-2">
          {draftCoverImagePath ? (
            <div
              data-testid="note-cover-preview"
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
              <Label
                htmlFor="note-icon"
                className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground"
              >
                Icon
              </Label>
              <div className="space-y-2">
                <Input
                  ref={iconInputRef}
                  id="note-icon"
                  value={draftIcon}
                  onChange={(event) => setDraftIcon(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      void handleSaveIcon();
                    }
                  }}
                  placeholder=":)"
                  maxLength={8}
                  className="h-10"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="w-full"
                  disabled={isPending}
                  onClick={() => void handleSaveIcon()}
                >
                  Save icon
                </Button>
              </div>
            </div>
            <div className="min-w-[260px] flex-1 space-y-2">
              <Label
                htmlFor="cover-image-path"
                className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground"
              >
                Cover image
              </Label>
              <div className="space-y-2">
                <Input
                  ref={coverInputRef}
                  id="cover-image-path"
                  value={draftCoverImagePath}
                  onChange={(event) => setDraftCoverImagePath(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      void handleSaveCover();
                    }
                  }}
                  placeholder="https://..."
                  className="h-10"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isPending}
                  onClick={() => void handleSaveCover()}
                >
                  Save cover
                </Button>
              </div>
            </div>
            <div className="flex min-w-[220px] flex-wrap items-end gap-3">
              <div className="min-w-[220px] space-y-2">
                <Label
                  htmlFor="parent-note"
                  className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground"
                >
                  Parent note
                </Label>
                <Select
                  ref={parentSelectRef}
                  id="parent-note"
                  name="parentId"
                  value={draftParentId}
                  onChange={(event) => setDraftParentId(event.target.value)}
                >
                  <option value="">Root level</option>
                  {moveTargets.map((document) => (
                    <option key={document.id} value={document.id}>
                      {document.title}
                    </option>
                  ))}
                </Select>
              </div>
              <Button
                type="button"
                variant="outline"
                disabled={isPending}
                onClick={() => void handleMoveDocument()}
              >
                Move note
              </Button>
            </div>
            <div>
              <Button
                type="button"
                variant="outline"
                className="border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
                disabled={isPending}
                onClick={() => void handleArchiveDocument()}
              >
                Archive note
              </Button>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Archive hides this entire note subtree. Restore is not available in v1.
          </p>
          <div className="flex items-center gap-3">
            <Input
              ref={titleInputRef}
              className="h-auto border-0 px-0 py-0 text-3xl font-semibold tracking-tight shadow-none focus-visible:ring-0"
              value={draftTitle}
              onChange={(event) => setDraftTitle(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  void handleSaveTitle();
                }
              }}
              aria-label="Document title"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isPending}
              onClick={() => void handleSaveTitle()}
            >
              Save title
            </Button>
          </div>
          {metadataError ? (
            <p className="text-sm text-destructive">{metadataError}</p>
          ) : null}
          <div className="flex items-center gap-3 text-sm text-muted-foreground">
            <span>Metadata saved to Supabase</span>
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
            <BlockEditorShell
              documentId={documentId}
              pageReferences={pageReferences}
              persistence={persistence}
              collaborationUser={editorCollaborationUser}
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
