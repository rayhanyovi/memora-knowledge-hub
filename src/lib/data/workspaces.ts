import "server-only";

import type {
  WorkspaceRole,
  WorkspaceRow,
  WorkspaceType,
} from "@/src/types/database";
import { createServerSupabaseClient } from "@/src/lib/supabase/server";

export interface WorkspaceNavigationItem {
  id: string;
  name: string;
  type: WorkspaceType;
  role: WorkspaceRole;
}

export async function getWorkspaceForUser(workspaceId: string) {
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from("workspaces")
    .select("id, type, name, slug, created_by, created_at, updated_at")
    .eq("id", workspaceId)
    .single();

  if (error) {
    return null;
  }

  return data as WorkspaceRow;
}

export async function getPersonalWorkspaceForUser(userId: string) {
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from("workspaces")
    .select("id, type, name, slug, created_by, created_at, updated_at")
    .eq("created_by", userId)
    .eq("type", "personal")
    .single();

  if (error) {
    return null;
  }

  return data as WorkspaceRow;
}

export async function listUserWorkspaces(userId: string) {
  const supabase = await createServerSupabaseClient();
  const { data: memberships, error: membershipError } = await supabase
    .from("workspace_members")
    .select("workspace_id, role")
    .eq("user_id", userId);

  if (membershipError || !memberships?.length) {
    return [] as WorkspaceNavigationItem[];
  }

  const workspaceIds = memberships.map((membership) => membership.workspace_id);
  const { data: workspaces, error: workspaceError } = await supabase
    .from("workspaces")
    .select("id, type, name, slug, created_by, created_at, updated_at")
    .in("id", workspaceIds);

  if (workspaceError || !workspaces?.length) {
    return [] as WorkspaceNavigationItem[];
  }

  const roleByWorkspaceId = new Map(
    memberships.map((membership) => [membership.workspace_id, membership.role]),
  );

  return (workspaces as WorkspaceRow[])
    .map((workspace) => ({
      id: workspace.id,
      name: workspace.name,
      type: workspace.type,
      role: roleByWorkspaceId.get(workspace.id) ?? "viewer",
    }))
    .sort((left, right) => {
      if (left.type !== right.type) {
        return left.type === "personal" ? -1 : 1;
      }

      return left.name.localeCompare(right.name);
    });
}
