import { notFound, redirect } from "next/navigation";

import { requireUser } from "@/src/lib/auth";
import { getWorkspaceLandingDocumentId } from "@/src/lib/data/documents";
import { getWorkspaceForUser } from "@/src/lib/data/workspaces";

interface WorkspaceEntryPageProps {
  params: Promise<{
    workspaceId: string;
  }>;
}

export default async function WorkspaceEntryPage({
  params,
}: WorkspaceEntryPageProps) {
  await requireUser();
  const { workspaceId } = await params;

  const [workspace, documentId] = await Promise.all([
    getWorkspaceForUser(workspaceId),
    getWorkspaceLandingDocumentId(workspaceId),
  ]);

  if (!workspace || !documentId) {
    notFound();
  }

  redirect(`/app/${workspaceId}/notes/${documentId}`);
}
