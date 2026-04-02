import { notFound } from "next/navigation";

import { WorkspaceSettingsShell } from "@/src/components/workspace/workspace-settings-shell";
import { requireUser } from "@/src/lib/auth";
import { getWorkspaceMembership } from "@/src/lib/authz";
import {
  getWorkspaceForUser,
  listWorkspaceInvites,
  listWorkspaceMembers,
} from "@/src/lib/data/workspaces";

interface WorkspaceSettingsPageProps {
  params: Promise<{
    workspaceId: string;
  }>;
}

export default async function WorkspaceSettingsPage({
  params,
}: WorkspaceSettingsPageProps) {
  const user = await requireUser();
  const { workspaceId } = await params;
  const [workspace, members, membership] = await Promise.all([
    getWorkspaceForUser(workspaceId),
    listWorkspaceMembers(workspaceId),
    getWorkspaceMembership(workspaceId, user.id),
  ]);

  if (!workspace || !membership) {
    notFound();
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
