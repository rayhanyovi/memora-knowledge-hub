import { notFound } from "next/navigation";

import { WorkspaceSettingsShell } from "@/src/components/workspace/workspace-settings-shell";
import { requireUser } from "@/src/lib/auth";
import { getWorkspaceForUser } from "@/src/lib/data/workspaces";

interface WorkspaceSettingsPageProps {
  params: Promise<{
    workspaceId: string;
  }>;
}

export default async function WorkspaceSettingsPage({
  params,
}: WorkspaceSettingsPageProps) {
  await requireUser();
  const { workspaceId } = await params;
  const workspace = await getWorkspaceForUser(workspaceId);

  if (!workspace) {
    notFound();
  }

  return <WorkspaceSettingsShell workspace={workspace} />;
}
