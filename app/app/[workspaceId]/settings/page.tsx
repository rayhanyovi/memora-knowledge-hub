import { FallbackState } from "@/src/components/system/fallback-state";
import { WorkspaceSettingsShell } from "@/src/components/workspace/workspace-settings-shell";
import { requireUser } from "@/src/lib/auth";
import { getWorkspaceMembership } from "@/src/lib/authz";
import {
  getWorkspaceForUser,
  listWorkspaceInvites,
  listWorkspaceMembers,
} from "@/src/lib/data/workspaces";
import { formatMissingEnvMessage, getServerEnv } from "@/src/lib/env";

interface WorkspaceSettingsPageProps {
  params: Promise<{
    workspaceId: string;
  }>;
}

export default async function WorkspaceSettingsPage({
  params,
}: WorkspaceSettingsPageProps) {
  const env = getServerEnv();

  if (!env.isSupabaseConfigured) {
    return (
      <FallbackState
        eyebrow="Configuration"
        title="Workspace settings are unavailable"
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

  const user = await requireUser();
  const { workspaceId } = await params;
  const [workspace, members, membership] = await Promise.all([
    getWorkspaceForUser(workspaceId),
    listWorkspaceMembers(workspaceId),
    getWorkspaceMembership(workspaceId, user.id),
  ]);

  if (!workspace) {
    return (
      <FallbackState
        eyebrow="Workspace"
        title="Workspace settings not found"
        description="This workspace is missing or you no longer have access to its settings."
        primaryAction={{
          href: "/app",
          label: "Back to app home",
        }}
      />
    );
  }

  if (!membership) {
    return (
      <FallbackState
        eyebrow="Access"
        title="Workspace settings are unavailable"
        description="Memora could not load your membership role for this workspace."
        primaryAction={{
          href: `/app/${workspaceId}`,
          label: "Back to workspace",
        }}
        secondaryAction={{
          href: "/app",
          label: "Back to app home",
        }}
      />
    );
  }

  const canManageInvites =
    membership.role === "owner" || membership.role === "admin";
  const invites = canManageInvites ? await listWorkspaceInvites(workspaceId) : [];

  return (
    <WorkspaceSettingsShell
      workspace={workspace}
      members={members}
      currentUserId={user.id}
      currentUserRole={membership.role}
      invites={invites}
    />
  );
}
