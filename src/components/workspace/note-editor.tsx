"use client";

import { useMemo, useState } from "react";
import type { CollaborationUser, PageReference } from "@blocksmith/editor";
import { useRouter } from "next/navigation";

import {
  submitArchiveDocument,
  submitDocumentCover,
  submitDocumentIcon,
  submitMoveDocument,
  submitRenameDocument,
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
  const deferSubmit = (callback: () => void) => {
    window.setTimeout(callback, 0);
  };
  const requestFormSubmit = (form: HTMLFormElement | null) => {
    if (!form) {
      return;
    }

    const submitter = form.querySelector<HTMLButtonElement>("[data-form-submit]");
    form.requestSubmit(submitter ?? undefined);
  };

  const submitTitle = (form: HTMLFormElement | null) => {
    const normalizedTitle = draftTitle.trim() || "Untitled";
    setDraftTitle(normalizedTitle);

    if (normalizedTitle === title) {
      return;
    }

    requestFormSubmit(form);
  };

  const submitIcon = (form: HTMLFormElement | null) => {
    const normalizedIcon = draftIcon.trim();
    setDraftIcon(normalizedIcon);

    if (normalizedIcon === (icon ?? "")) {
      return;
    }

    requestFormSubmit(form);
  };

  const submitCoverImagePath = (form: HTMLFormElement | null) => {
    const normalizedCoverImagePath = draftCoverImagePath.trim();
    setDraftCoverImagePath(normalizedCoverImagePath);

    if (normalizedCoverImagePath === (coverImagePath ?? "")) {
      return;
    }

    requestFormSubmit(form);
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
              <form action={submitDocumentIcon.bind(null, documentId)} className="space-y-2">
                <Input
                  id="note-icon"
                  name="icon"
                  value={draftIcon}
                  onChange={(event) => setDraftIcon(event.target.value)}
                  onBlur={(event) => submitIcon(event.currentTarget.form)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      const form = event.currentTarget.form;
                      deferSubmit(() => submitIcon(form));
                    }
                  }}
                  placeholder=":)"
                  maxLength={8}
                  className="h-10"
                />
                <Button type="submit" variant="outline" size="sm" className="w-full">
                  Save icon
                </Button>
                <button type="submit" hidden tabIndex={-1} data-form-submit />
              </form>
            </div>
            <div className="min-w-[260px] flex-1 space-y-2">
              <Label
                htmlFor="cover-image-path"
                className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground"
              >
                Cover image
              </Label>
              <form action={submitDocumentCover.bind(null, documentId)} className="space-y-2">
                <Input
                  id="cover-image-path"
                  name="coverImagePath"
                  value={draftCoverImagePath}
                  onChange={(event) => setDraftCoverImagePath(event.target.value)}
                  onBlur={(event) => submitCoverImagePath(event.currentTarget.form)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      const form = event.currentTarget.form;
                      deferSubmit(() => submitCoverImagePath(form));
                    }
                  }}
                  placeholder="https://..."
                  className="h-10"
                />
                <Button type="submit" variant="outline" size="sm">
                  Save cover
                </Button>
                <button type="submit" hidden tabIndex={-1} data-form-submit />
              </form>
            </div>
            <form
              action={submitMoveDocument.bind(null, documentId)}
              className="flex min-w-[220px] flex-wrap items-end gap-3"
            >
              <div className="min-w-[220px] space-y-2">
                <Label
                  htmlFor="parent-note"
                  className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground"
                >
                  Parent note
                </Label>
                <Select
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
              <Button type="submit" variant="outline">
                Move note
              </Button>
            </form>
            <form action={submitArchiveDocument.bind(null, documentId)}>
              <Button
                type="submit"
                variant="outline"
                className="border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
              >
                Archive note
              </Button>
            </form>
          </div>
          <p className="text-xs text-muted-foreground">
            Archive hides this entire note subtree. Restore is not available in v1.
          </p>
          <form
            action={submitRenameDocument.bind(null, documentId)}
            className="flex items-center gap-3"
          >
            <Input
              name="title"
              className="h-auto border-0 px-0 py-0 text-3xl font-semibold tracking-tight shadow-none focus-visible:ring-0"
              value={draftTitle}
              onChange={(event) => setDraftTitle(event.target.value)}
              onBlur={(event) => submitTitle(event.currentTarget.form)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  const form = event.currentTarget.form;
                  deferSubmit(() => submitTitle(form));
                }
              }}
              aria-label="Document title"
            />
            <Button type="submit" variant="outline" size="sm">
              Save title
            </Button>
            <button type="submit" hidden tabIndex={-1} data-form-submit />
          </form>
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
