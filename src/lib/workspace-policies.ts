import type { WorkspaceRole, WorkspaceType } from "@/src/types/database";

interface WorkspaceMemberRoleUpdateOptions {
  actingRole: WorkspaceRole;
  targetRole: WorkspaceRole;
  currentUserId: string;
  targetUserId: string;
  nextRole: Extract<WorkspaceRole, "admin" | "editor" | "viewer">;
}

interface WorkspaceInviteCreationOptions {
  workspaceType: WorkspaceType;
  existingMembership: boolean;
}

interface WorkspaceInviteAcceptanceOptions {
  acceptedAt: string | null;
  expiresAt: string;
  invitedEmail: string;
  currentUserEmail?: string | null;
  hasExistingMembership: boolean;
  now?: number;
}

export function isWorkspaceManager(role: WorkspaceRole) {
  return role === "owner" || role === "admin";
}

export function isWorkspaceInviteExpired(expiresAt: string, now = Date.now()) {
  return new Date(expiresAt).getTime() <= now;
}

export function getWorkspaceMemberRoleUpdateError({
  actingRole,
  targetRole,
  currentUserId,
  targetUserId,
  nextRole,
}: WorkspaceMemberRoleUpdateOptions) {
  if (targetUserId === currentUserId) {
    return "You cannot change your own role here.";
  }

  if (targetRole === "owner") {
    return "Owner role changes are not supported in v1.";
  }

  if (actingRole === "admin" && targetRole === "admin" && nextRole !== "admin") {
    return "Admins cannot demote other admins in v1.";
  }

  return null;
}

export function getWorkspaceInviteCreationError({
  workspaceType,
  existingMembership,
}: WorkspaceInviteCreationOptions) {
  if (workspaceType !== "team") {
    return "Invites are only available for team workspaces.";
  }

  if (existingMembership) {
    return "That user is already a member of this workspace.";
  }

  return null;
}

export function evaluateWorkspaceInviteAcceptance({
  acceptedAt,
  expiresAt,
  invitedEmail,
  currentUserEmail,
  hasExistingMembership,
  now,
}: WorkspaceInviteAcceptanceOptions) {
  if (acceptedAt) {
    return {
      error: "This invite link has already been used.",
      shouldCreateMembership: false,
    };
  }

  if (isWorkspaceInviteExpired(expiresAt, now)) {
    return {
      error: "This invite link has expired.",
      shouldCreateMembership: false,
    };
  }

  if (!currentUserEmail || currentUserEmail.toLowerCase() !== invitedEmail.toLowerCase()) {
    return {
      error: `Sign in as ${invitedEmail} to accept this invite.`,
      shouldCreateMembership: false,
    };
  }

  return {
    error: null,
    shouldCreateMembership: !hasExistingMembership,
  };
}
