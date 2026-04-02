import { redirect } from "next/navigation";

import { FallbackState } from "@/src/components/system/fallback-state";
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
import { formatMissingEnvMessage, getServerEnv } from "@/src/lib/env";

type NotePageDependencies = {
  getDocumentInWorkspace?: typeof getDocumentInWorkspace;
  getWorkspaceForUser?: typeof getWorkspaceForUser;
  listUserWorkspaces?: typeof listUserWorkspaces;
  listWorkspaceDocuments?: typeof listWorkspaceDocuments;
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
  const env = getServerEnv();
  if (!env.isSupabaseConfigured) {
    return (
      <FallbackState
        eyebrow="Configuration"
        title="The note route is unavailable"
        description={formatMissingEnvMessage(
          "The Supabase client layer",
          env.missingKeys,
        )}
        details={env.missingKeys}
        primaryAction={{
          href: "/",
          label: "Back to home",
        }}
      />
    );
  }

  const requireAuthenticatedUser = dependencies.requireUser ?? requireUser;
  const resolveWorkspace = dependencies.getWorkspaceForUser ?? getWorkspaceForUser;
  const resolveDocuments =
    dependencies.listWorkspaceDocuments ?? listWorkspaceDocuments;
  const resolveDocument =
    dependencies.getDocumentInWorkspace ?? getDocumentInWorkspace;
  const resolveUserWorkspaces =
    dependencies.listUserWorkspaces ?? listUserWorkspaces;
  const Shell = dependencies.renderShell ?? WorkspaceShell;
  const user = await requireAuthenticatedUser();
  const { workspaceId, documentId } = routeParams;

  const [workspace, documents, activeDocument, workspaces] = await Promise.all([
    resolveWorkspace(workspaceId),
    resolveDocuments(workspaceId),
    resolveDocument(workspaceId, documentId),
    resolveUserWorkspaces(user.id),
  ]);

  if (!workspace) {
    return (
      <FallbackState
        eyebrow="Workspace"
        title="Workspace not found"
        description="This workspace is missing, inaccessible, or no longer available."
        primaryAction={{
          href: "/app",
          label: "Back to app home",
        }}
      />
    );
  }

  if (!activeDocument && documents.length > 0) {
    redirect(`/app/${workspace.id}/notes/${documents[0].id}`);
  }

  if (!activeDocument) {
    return (
      <FallbackState
        eyebrow="Notes"
        title="No active note to open"
        description="Memora could not find the requested note, and this workspace currently has no other active note to fall back to."
        primaryAction={{
          href: `/app/${workspace.id}/settings`,
          label: "Open workspace settings",
        }}
        secondaryAction={{
          href: "/app",
          label: "Back to app home",
        }}
      />
    );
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
