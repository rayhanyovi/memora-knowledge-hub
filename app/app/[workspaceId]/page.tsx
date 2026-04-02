import { redirect } from "next/navigation";

import { FallbackState } from "@/src/components/system/fallback-state";
import { requireUser } from "@/src/lib/auth";
import { getWorkspaceLandingDocumentId } from "@/src/lib/data/documents";
import { getWorkspaceForUser } from "@/src/lib/data/workspaces";
import { formatMissingEnvMessage, getServerEnv } from "@/src/lib/env";

interface WorkspaceEntryPageProps {
  params: Promise<{
    workspaceId: string;
  }>;
}

export default async function WorkspaceEntryPage({
  params,
}: WorkspaceEntryPageProps) {
  const env = getServerEnv();

  if (!env.isSupabaseConfigured) {
    return (
      <FallbackState
        eyebrow="Configuration"
        title="Workspace routes are unavailable"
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

  await requireUser();
  const { workspaceId } = await params;

  const [workspace, documentId] = await Promise.all([
    getWorkspaceForUser(workspaceId),
    getWorkspaceLandingDocumentId(workspaceId),
  ]);

  if (!workspace) {
    return (
      <FallbackState
        eyebrow="Workspace"
        title="Workspace not found"
        description="This workspace is missing, inaccessible, or no longer available in your account."
        primaryAction={{
          href: "/app",
          label: "Back to app home",
        }}
      />
    );
  }

  if (!documentId) {
    return (
      <FallbackState
        eyebrow="Notes"
        title="No active notes yet"
        description="This workspace does not have an active note to open right now."
        primaryAction={{
          href: `/app/${workspaceId}/settings`,
          label: "Open workspace settings",
        }}
        secondaryAction={{
          href: "/app",
          label: "Back to app home",
        }}
      />
    );
  }

  redirect(`/app/${workspaceId}/notes/${documentId}`);
}
