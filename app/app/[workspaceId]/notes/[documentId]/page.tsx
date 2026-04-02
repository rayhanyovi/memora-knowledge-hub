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

interface NotePageProps {
  params: Promise<{
    workspaceId: string;
    documentId: string;
  }>;
}

export default async function NotePage({ params }: NotePageProps) {
  const user = await requireUser();
  const { workspaceId, documentId } = await params;

  const [workspace, documents, activeDocument, workspaces] = await Promise.all([
    getWorkspaceForUser(workspaceId),
    listWorkspaceDocuments(workspaceId),
    getDocumentInWorkspace(workspaceId, documentId),
    listUserWorkspaces(user.id),
  ]);

  if (!workspace || !activeDocument) {
    notFound();
  }

  return (
    <WorkspaceShell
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
