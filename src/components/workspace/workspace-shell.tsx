"use client";

import Link from "next/link";
import { useState, useSyncExternalStore, useTransition } from "react";
import { LogOut, Plus, Settings } from "lucide-react";
import type { PageReference } from "@blocksmith/editor";
import { useRouter } from "next/navigation";

import { signOut } from "@/src/actions/auth";
import { createWorkspaceNote } from "@/src/actions/documents";
import { Button } from "@/src/components/ui/button";
import { cn } from "@/src/lib/utils";
import type { DocumentRow, WorkspaceRow } from "@/src/types/database";
import type { WorkspaceNavigationItem } from "@/src/lib/data/workspaces";
import { createCollaborationUser } from "@/src/lib/collaboration";

import { CreateWorkspaceForm } from "./create-workspace-form";
import { NoteEditor } from "./note-editor";
import { WorkspaceNoteTree } from "./workspace-note-tree";

interface WorkspaceShellProps {
  workspace: WorkspaceRow;
  workspaces: WorkspaceNavigationItem[];
  documents: DocumentRow[];
  activeDocument: DocumentRow;
  userEmail: string;
  currentUser: {
    id: string;
    displayName: string | null;
    email: string | null;
  };
}

export function WorkspaceShell({
  workspace,
  workspaces,
  documents,
  activeDocument,
  userEmail,
  currentUser,
}: WorkspaceShellProps) {
  const router = useRouter();
  const [notesError, setNotesError] = useState<string | null>(null);
  const [isCreatingNote, startTransition] = useTransition();
  const isUiReady = useSyncExternalStore(
    () => () => undefined,
    () => true,
    () => false,
  );
  const pageReferences: PageReference[] = documents.map((document) => ({
    id: document.id,
    title: document.title,
    icon: document.icon ?? undefined,
  }));
  const collaborationUser = createCollaborationUser(currentUser);

  const handleCreateNote = () => {
    startTransition(async () => {
      const result = await createWorkspaceNote(workspace.id);

      if (result.error) {
        setNotesError(result.error);
        return;
      }

      setNotesError(null);

      if (result.redirectTo) {
        router.push(result.redirectTo);
        return;
      }

      router.refresh();
    });
  };

  return (
    <div
      className="flex min-h-screen bg-background text-foreground"
      data-ui-ready={isUiReady ? "true" : "false"}
    >
      <aside className="flex w-80 shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground">
        <div className="border-b border-sidebar-border px-5 py-5">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                Memora
              </p>
              <h1 className="text-xl font-semibold tracking-tight">
                {workspace.name}
              </h1>
              <p className="text-sm text-muted-foreground">{userEmail}</p>
            </div>
            <div className="flex items-center gap-1">
              <Button asChild variant="ghost" size="icon">
                <Link href={`/app/${workspace.id}/settings`} aria-label="Workspace settings">
                  <Settings className="size-4" />
                </Link>
              </Button>
              <form action={signOut}>
                <Button variant="ghost" size="icon" type="submit" aria-label="Sign out">
                  <LogOut className="size-4" />
                </Button>
              </form>
            </div>
          </div>
        </div>

        <CreateWorkspaceForm />

        <div className="border-b border-sidebar-border px-5 py-4">
          <div className="space-y-1">
            <p className="text-sm font-medium text-sidebar-foreground">
              Workspaces
            </p>
            <p className="text-xs text-muted-foreground">
              Switch between personal and team spaces.
            </p>
          </div>
        </div>

        <nav className="space-y-1 border-b border-sidebar-border px-3 py-3">
          {workspaces.length ? (
            workspaces.map((item) => {
              const isActive = item.id === workspace.id;

              return (
                <Link
                  key={item.id}
                  href={`/app/${item.id}`}
                  className={cn(
                    "flex items-center justify-between rounded-xl px-3 py-2.5 text-sm transition-colors",
                    isActive
                      ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-sm"
                      : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                  )}
                >
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{item.name}</span>
                    <span className="block text-xs opacity-80">
                      {item.type === "personal" ? "Personal" : "Team"} · {item.role}
                    </span>
                  </span>
                </Link>
              );
            })
          ) : (
            <div className="rounded-xl border border-dashed border-sidebar-border px-3 py-3 text-sm text-muted-foreground">
              Workspace navigation is empty right now.
            </div>
          )}
        </nav>

        <div className="flex items-center justify-between border-b border-sidebar-border px-5 py-4">
          <div>
            <p className="text-sm font-medium text-sidebar-foreground">Notes</p>
            <p className="text-xs text-muted-foreground">
              Create top-level notes or nest them under an existing page
            </p>
          </div>
          <Button
            size="icon"
            type="button"
            aria-label="Create note"
            disabled={!isUiReady || isCreatingNote}
            onClick={handleCreateNote}
          >
            <Plus className="size-4" />
          </Button>
        </div>
        {notesError ? (
          <div className="border-b border-sidebar-border px-5 py-3 text-sm text-destructive">
            {notesError}
          </div>
        ) : null}

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-3">
          {documents.length ? (
            <WorkspaceNoteTree
              workspaceId={workspace.id}
              documents={documents}
              activeDocumentId={activeDocument.id}
            />
          ) : (
            <div className="rounded-xl border border-dashed border-sidebar-border px-3 py-3 text-sm text-muted-foreground">
              No active notes are available in this workspace yet.
            </div>
          )}
        </nav>
      </aside>

      <main className="flex min-w-0 flex-1 flex-col">
        <NoteEditor
          key={activeDocument.id}
          workspaceName={workspace.name}
          workspaceType={workspace.type}
          workspaceId={workspace.id}
          documentId={activeDocument.id}
          title={activeDocument.title}
          icon={activeDocument.icon}
          coverImagePath={activeDocument.cover_image_path}
          parentId={activeDocument.parent_id}
          documents={documents}
          pageReferences={pageReferences}
          collaborationUser={collaborationUser}
        />
      </main>
    </div>
  );
}
