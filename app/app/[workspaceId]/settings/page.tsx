import { notFound } from "next/navigation";

import { WorkspaceSettingsShell } from "@/src/components/workspace/workspace-settings-shell";
import { requireUser } from "@/src/lib/auth";
import {
  getWorkspaceForUser,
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
  const [workspace, members] = await Promise.all([
    getWorkspaceForUser(workspaceId),
    listWorkspaceMembers(workspaceId),
  ]);

  if (!workspace) {
    notFound();
  }

  return (
    <WorkspaceSettingsShell
      workspace={workspace}
      members={members}
      currentUserId={user.id}
    />
  );
}
