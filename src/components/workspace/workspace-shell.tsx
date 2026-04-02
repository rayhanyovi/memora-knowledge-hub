import Link from "next/link";
import { ChevronDown, ChevronUp, FileText, LogOut, Plus, Settings } from "lucide-react";
import type { PageReference } from "@blocksmith/editor";

import { signOut } from "@/src/actions/auth";
import {
  createChildNote,
  createWorkspaceNote,
  reorderSiblingNote,
} from "@/src/actions/documents";
import { Button } from "@/src/components/ui/button";
import { cn } from "@/src/lib/utils";
import type { DocumentRow, WorkspaceRow } from "@/src/types/database";
import type { WorkspaceNavigationItem } from "@/src/lib/data/workspaces";

import { CreateWorkspaceForm } from "./create-workspace-form";
import { NoteEditor } from "./note-editor";

interface WorkspaceShellProps {
  workspace: WorkspaceRow;
  workspaces: WorkspaceNavigationItem[];
  documents: DocumentRow[];
  activeDocument: DocumentRow;
  userEmail: string;
}

type TreeDocument = DocumentRow & {
  children: TreeDocument[];
};

export function WorkspaceShell({
  workspace,
  workspaces,
  documents,
  activeDocument,
  userEmail,
}: WorkspaceShellProps) {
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

  const pageReferences: PageReference[] = documents.map((document) => ({
    id: document.id,
    title: document.title,
    icon: document.icon ?? undefined,
  }));

  const renderDocumentLinks = (nodes: TreeDocument[], depth = 0) =>
    nodes.map((document) => {
      const isActive = document.id === activeDocument.id;

      return (
        <div key={document.id} className="space-y-1">
          <div
            className={cn(
              "group flex items-center gap-2 rounded-xl px-2 py-1.5 transition-colors",
              isActive ? "bg-sidebar-primary/10" : "hover:bg-sidebar-accent/70",
            )}
            style={{ paddingLeft: `${depth * 14 + 8}px` }}
          >
            <Link
              href={`/app/${workspace.id}/notes/${document.id}`}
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
              <form action={reorderSiblingNote.bind(null, document.id, "up")}>
                <Button
                  size="icon"
                  type="submit"
                  variant="ghost"
                  aria-label={`Move ${document.title} up`}
                  className="size-8"
                >
                  <ChevronUp className="size-4" />
                </Button>
              </form>
              <form action={reorderSiblingNote.bind(null, document.id, "down")}>
                <Button
                  size="icon"
                  type="submit"
                  variant="ghost"
                  aria-label={`Move ${document.title} down`}
                  className="size-8"
                >
                  <ChevronDown className="size-4" />
                </Button>
              </form>
              <form action={createChildNote.bind(null, workspace.id, document.id)}>
                <Button
                  size="icon"
                  type="submit"
                  variant="ghost"
                  aria-label={`Create child note under ${document.title}`}
                  className="size-8"
                >
                  <Plus className="size-4" />
                </Button>
              </form>
            </div>
          </div>

          {document.children.length ? renderDocumentLinks(document.children, depth + 1) : null}
        </div>
      );
    });

  return (
    <div className="flex min-h-screen bg-background text-foreground">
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
          {workspaces.map((item) => {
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
          })}
        </nav>

        <div className="flex items-center justify-between border-b border-sidebar-border px-5 py-4">
          <div>
            <p className="text-sm font-medium text-sidebar-foreground">Notes</p>
            <p className="text-xs text-muted-foreground">
              Create top-level notes or nest them under an existing page
            </p>
          </div>
          <form action={createWorkspaceNote.bind(null, workspace.id)}>
            <Button size="icon" type="submit" aria-label="Create note">
              <Plus className="size-4" />
            </Button>
          </form>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-3">
          {rootDocuments.length ? (
            renderDocumentLinks(rootDocuments)
          ) : (
            <div className="rounded-2xl border border-dashed border-sidebar-border bg-sidebar-accent/40 px-4 py-5 text-sm text-muted-foreground">
              No notes yet. Create your first top-level note to start the workspace tree.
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
        />
      </main>
    </div>
  );
}
