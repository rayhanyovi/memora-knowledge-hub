import { notFound } from "next/navigation";

import { WorkspaceShell } from "@/src/components/workspace/workspace-shell";
import { requireUser } from "@/src/lib/auth";
import {
  getDocumentInWorkspace,
  listWorkspaceDocuments,
} from "@/src/lib/data/documents";
import {
  getWorkspaceForUser,
  listUserWorkspaces,
} from "@/src/lib/data/workspaces";

type NotePageDependencies = {
  getDocumentInWorkspace?: typeof getDocumentInWorkspace;
  getWorkspaceForUser?: typeof getWorkspaceForUser;
  listUserWorkspaces?: typeof listUserWorkspaces;
  listWorkspaceDocuments?: typeof listWorkspaceDocuments;
  notFound?: typeof notFound;
  renderShell?: typeof WorkspaceShell;
  requireUser?: typeof requireUser;
};

interface NotePageProps {
  params: Promise<{
    workspaceId: string;
    documentId: string;
  }>;
}

export async function renderNotePage(
  routeParams: Awaited<NotePageProps["params"]>,
  dependencies: NotePageDependencies = {},
) {
  const requireAuthenticatedUser = dependencies.requireUser ?? requireUser;
  const resolveWorkspace = dependencies.getWorkspaceForUser ?? getWorkspaceForUser;
  const resolveDocuments =
    dependencies.listWorkspaceDocuments ?? listWorkspaceDocuments;
  const resolveDocument =
    dependencies.getDocumentInWorkspace ?? getDocumentInWorkspace;
  const resolveUserWorkspaces =
    dependencies.listUserWorkspaces ?? listUserWorkspaces;
  const notFoundHandler = dependencies.notFound ?? notFound;
  const Shell = dependencies.renderShell ?? WorkspaceShell;
  const user = await requireAuthenticatedUser();
  const { workspaceId, documentId } = routeParams;

  const [workspace, documents, activeDocument, workspaces] = await Promise.all([
    resolveWorkspace(workspaceId),
    resolveDocuments(workspaceId),
    resolveDocument(workspaceId, documentId),
    resolveUserWorkspaces(user.id),
  ]);

  if (!workspace || !activeDocument) {
    notFoundHandler();
    throw new Error("unreachable-not-found");
  }

  return (
    <Shell
      workspace={workspace}
      workspaces={workspaces}
      documents={documents}
      activeDocument={activeDocument}
      userEmail={user.email ?? "Signed in"}
      currentUser={{
        id: user.id,
        displayName:
          user.user_metadata?.display_name || user.user_metadata?.full_name || null,
        email: user.email ?? null,
      }}
    />
  );
}

export default async function NotePage({ params }: NotePageProps) {
  return renderNotePage(await params);
}
