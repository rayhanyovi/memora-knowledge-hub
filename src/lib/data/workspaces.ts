import "server-only";

import type {
  WorkspaceInviteRole,
  WorkspaceRole,
  WorkspaceRow,
  WorkspaceType,
} from "@/src/types/database";
import { getCurrentUser } from "@/src/lib/auth";
import { getPublicEnv } from "@/src/lib/env";
import {
  getMockPersonalWorkspaceForUser,
  getMockWorkspaceForUser,
  listMockWorkspaceInvites,
  listMockWorkspaceMembers,
  listMockUserWorkspaces,
} from "@/src/lib/e2e/mock-auth";
import { createServerSupabaseClient } from "@/src/lib/supabase/server";

export interface WorkspaceNavigationItem {
  id: string;
  name: string;
  type: WorkspaceType;
  role: WorkspaceRole;
}

export interface WorkspaceMemberListItem {
  userId: string;
  email: string;
  displayName: string | null;
  avatarUrl: string | null;
  role: WorkspaceRole;
  joinedAt: string;
}

export interface WorkspaceInviteListItem {
  id: string;
  email: string;
  role: WorkspaceInviteRole;
  expiresAt: string;
  createdAt: string;
}

export async function getWorkspaceForUser(workspaceId: string) {
  if (getPublicEnv().isE2EAuthMockEnabled) {
    const user = await getCurrentUser();

    if (!user) {
      return null;
    }

    return getMockWorkspaceForUser(user.id, workspaceId);
  }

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
  if (getPublicEnv().isE2EAuthMockEnabled) {
    return getMockPersonalWorkspaceForUser(userId);
  }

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
  if (getPublicEnv().isE2EAuthMockEnabled) {
    return listMockUserWorkspaces(userId);
  }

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

export async function listWorkspaceMembers(workspaceId: string) {
  if (getPublicEnv().isE2EAuthMockEnabled) {
    return listMockWorkspaceMembers(workspaceId);
  }

  const supabase = await createServerSupabaseClient();
  const { data: memberships, error: membershipError } = await supabase
    .from("workspace_members")
    .select("user_id, role, joined_at")
    .eq("workspace_id", workspaceId);

  if (membershipError || !memberships?.length) {
    return [] as WorkspaceMemberListItem[];
  }

  const profileIds = memberships.map((membership) => membership.user_id);
  const { data: profiles, error: profileError } = await supabase
    .from("profiles")
    .select("id, email, display_name, avatar_url")
    .in("id", profileIds);

  if (profileError || !profiles?.length) {
    return [] as WorkspaceMemberListItem[];
  }

  const profileById = new Map(profiles.map((profile) => [profile.id, profile]));
  const roleOrder: Record<WorkspaceRole, number> = {
    owner: 0,
    admin: 1,
    editor: 2,
    viewer: 3,
  };

  return memberships
    .map((membership) => {
      const profile = profileById.get(membership.user_id);

      if (!profile) {
        return null;
      }

      return {
        userId: profile.id,
        email: profile.email,
        displayName: profile.display_name,
        avatarUrl: profile.avatar_url,
        role: membership.role,
        joinedAt: membership.joined_at,
      };
    })
    .filter((member): member is WorkspaceMemberListItem => member !== null)
    .sort((left, right) => {
      if (left.role !== right.role) {
        return roleOrder[left.role] - roleOrder[right.role];
      }

      return left.email.localeCompare(right.email);
    });
}

export async function listWorkspaceInvites(workspaceId: string) {
  if (getPublicEnv().isE2EAuthMockEnabled) {
    return listMockWorkspaceInvites(workspaceId);
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from("workspace_invites")
    .select("id, email, role, expires_at, created_at")
    .eq("workspace_id", workspaceId)
    .is("accepted_at", null)
    .gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: false });

  if (error || !data?.length) {
    return [] as WorkspaceInviteListItem[];
  }

  return data.map((invite) => ({
    id: invite.id,
    email: invite.email,
    role: invite.role,
    expiresAt: invite.expires_at,
    createdAt: invite.created_at,
  }));
}
