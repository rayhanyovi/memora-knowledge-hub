"use server";

import { createHash, randomBytes } from "node:crypto";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { requireUser } from "@/src/lib/auth";
import { requireWorkspaceRole } from "@/src/lib/authz";
import {
  addMockWorkspaceMembership,
  consumeMockWorkspaceInvite,
  createMockWorkspaceInvite,
  getMockUserByEmail,
  getMockWorkspaceMembership,
  getMockWorkspaceForUser,
} from "@/src/lib/e2e/mock-auth";
import {
  formatMissingEnvMessage,
  getServerEnv,
  SERVER_ADMIN_ENV_KEYS,
} from "@/src/lib/env";
import { getWorkspaceInviteByToken } from "@/src/lib/invites";
import { getEmailDomain, logMemoraEvent } from "@/src/lib/logger";
import { createAdminSupabaseClient } from "@/src/lib/supabase/admin";
import { createServerSupabaseClient } from "@/src/lib/supabase/server";
import {
  evaluateWorkspaceInviteAcceptance,
  getWorkspaceInviteCreationError,
} from "@/src/lib/workspace-policies";

export interface WorkspaceInviteActionState {
  error?: string;
  success?: string;
  inviteUrl?: string;
}

export interface AcceptWorkspaceInviteActionState {
  error?: string;
}

const inviteSchema = z.object({
  email: z.string().trim().email("Enter a valid invite email."),
  role: z.enum(["admin", "editor", "viewer"]),
});

function createInviteToken() {
  const rawToken = randomBytes(24).toString("base64url");
  const tokenHash = createHash("sha256").update(rawToken).digest("hex");

  return {
    rawToken,
    tokenHash,
  };
}

function createInviteExpiry() {
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 7);

  return expiresAt.toISOString();
}

export async function createWorkspaceInvite(
  workspaceId: string,
  _prevState: WorkspaceInviteActionState,
  formData: FormData,
): Promise<WorkspaceInviteActionState> {
  const env = getServerEnv();
  const parsed = inviteSchema.safeParse({
    email: formData.get("email"),
    role: formData.get("role"),
  });

  if (!parsed.success) {
    logMemoraEvent("workspace", "warn", "invite.create.validation_failed", {
      workspaceId,
      reason: parsed.error.issues[0]?.message ?? "Invalid invite submission.",
    });
    return {
      error: parsed.error.issues[0]?.message ?? "Invalid invite submission.",
    };
  }

  const user = await requireUser();

  if (env.isE2EAuthMockEnabled) {
    try {
      await requireWorkspaceRole(workspaceId, user.id, ["owner", "admin"]);

      const workspace = getMockWorkspaceForUser(user.id, workspaceId);

      if (!workspace) {
        return {
          error: "Workspace not found.",
        };
      }

      const normalizedEmail = parsed.data.email.toLowerCase();
      const existingProfile = getMockUserByEmail(normalizedEmail);
      const hasExistingMembership = existingProfile
        ? !!getMockWorkspaceMembership(workspaceId, existingProfile.id)
        : false;
      const inviteCreationError = getWorkspaceInviteCreationError({
        workspaceType: workspace.type,
        existingMembership: hasExistingMembership,
      });

      if (inviteCreationError) {
        return {
          error: inviteCreationError,
        };
      }

      const { inviteUrl } = createMockWorkspaceInvite({
        workspaceId,
        invitedBy: user.id,
        email: normalizedEmail,
        role: parsed.data.role,
        appUrl: env.appUrl,
      });

      return {
        success: `Invite ready for ${normalizedEmail}.`,
        inviteUrl,
      };
    } catch (error) {
      return {
        error:
          error instanceof Error
            ? error.message
            : "Unable to create a workspace invite.",
      };
    }
  }

  if (!env.isAdminConfigured) {
    return {
      error: formatMissingEnvMessage(
        "Workspace invites",
        env.missingKeys.filter((key) =>
          SERVER_ADMIN_ENV_KEYS.includes(
            key as (typeof SERVER_ADMIN_ENV_KEYS)[number],
          ),
        ),
      ),
    };
  }

  try {
    await requireWorkspaceRole(workspaceId, user.id, ["owner", "admin"]);

    const supabase = await createServerSupabaseClient();
    const normalizedEmail = parsed.data.email.toLowerCase();
    const { data: workspace, error: workspaceError } = await supabase
      .from("workspaces")
      .select("id, type, name")
      .eq("id", workspaceId)
      .single();

    if (workspaceError || !workspace) {
      logMemoraEvent("workspace", "warn", "invite.create.failed", {
        workspaceId,
        userId: user.id,
        stage: "workspace_lookup",
        message: workspaceError?.message ?? "Workspace not found.",
      });
      return {
        error: workspaceError?.message ?? "Workspace not found.",
      };
    }

    const { data: existingProfile, error: profileError } = await supabase
      .from("profiles")
      .select("id")
      .eq("email", normalizedEmail)
      .maybeSingle();

    if (profileError) {
      logMemoraEvent("workspace", "error", "invite.create.failed", {
        workspaceId,
        userId: user.id,
        stage: "profile_lookup",
        message: profileError.message,
      });
      return {
        error: profileError.message,
      };
    }

    let hasExistingMembership = false;

    if (existingProfile) {
      const { data: existingMembership, error: membershipError } = await supabase
        .from("workspace_members")
        .select("id")
        .eq("workspace_id", workspaceId)
        .eq("user_id", existingProfile.id)
        .maybeSingle();

      if (membershipError) {
        logMemoraEvent("workspace", "error", "invite.create.failed", {
          workspaceId,
          userId: user.id,
          stage: "membership_lookup",
          message: membershipError.message,
        });
        return {
          error: membershipError.message,
        };
      }
      hasExistingMembership = !!existingMembership;
    }

    const inviteCreationError = getWorkspaceInviteCreationError({
      workspaceType: workspace.type,
      existingMembership: hasExistingMembership,
    });

    if (inviteCreationError) {
      logMemoraEvent("workspace", "warn", "invite.create.rejected", {
        workspaceId,
        userId: user.id,
        role: parsed.data.role,
        inviteeDomain: getEmailDomain(normalizedEmail),
        reason: inviteCreationError,
      });
      return {
        error: inviteCreationError,
      };
    }

    const { rawToken, tokenHash } = createInviteToken();
    const expiresAt = createInviteExpiry();
    const { data: pendingInvite, error: pendingInviteError } = await supabase
      .from("workspace_invites")
      .select("id")
      .eq("workspace_id", workspaceId)
      .eq("email", normalizedEmail)
      .is("accepted_at", null)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (pendingInviteError) {
      logMemoraEvent("workspace", "error", "invite.create.failed", {
        workspaceId,
        userId: user.id,
        stage: "pending_lookup",
        message: pendingInviteError.message,
      });
      return {
        error: pendingInviteError.message,
      };
    }

    if (pendingInvite) {
      const { error: updateError } = await supabase
        .from("workspace_invites")
        .update({
          role: parsed.data.role,
          token_hash: tokenHash,
          invited_by: user.id,
          expires_at: expiresAt,
        })
        .eq("id", pendingInvite.id);

      if (updateError) {
        logMemoraEvent("workspace", "error", "invite.create.failed", {
          workspaceId,
          userId: user.id,
          stage: "invite_update",
          message: updateError.message,
        });
        return {
          error: updateError.message,
        };
      }
    } else {
      const { error: insertError } = await supabase.from("workspace_invites").insert({
        workspace_id: workspaceId,
        email: normalizedEmail,
        role: parsed.data.role,
        token_hash: tokenHash,
        invited_by: user.id,
        expires_at: expiresAt,
      });

      if (insertError) {
        logMemoraEvent("workspace", "error", "invite.create.failed", {
          workspaceId,
          userId: user.id,
          stage: "invite_insert",
          message: insertError.message,
        });
        return {
          error: insertError.message,
        };
      }
    }
    logMemoraEvent("workspace", "info", "invite.create.succeeded", {
      workspaceId,
      userId: user.id,
      role: parsed.data.role,
      inviteeDomain: getEmailDomain(normalizedEmail),
    });
    return {
      success: `Invite ready for ${normalizedEmail}.`,
      inviteUrl: new URL(`/invite/${rawToken}`, getServerEnv().appUrl).toString(),
    };
  } catch (error) {
    logMemoraEvent("workspace", "error", "invite.create.failed", {
      workspaceId,
      userId: user.id,
      stage: "authorization_or_unknown",
      message:
        error instanceof Error
          ? error.message
          : "Unable to create a workspace invite.",
    });
    return {
      error:
        error instanceof Error
          ? error.message
          : "Unable to create a workspace invite.",
    };
  }
}

export async function acceptWorkspaceInvite(
  token: string,
  prevState: AcceptWorkspaceInviteActionState,
): Promise<AcceptWorkspaceInviteActionState> {
  void prevState;
  const env = getServerEnv();
  const user = await requireUser();
  const invite = await getWorkspaceInviteByToken(token);

  if (!invite) {
    logMemoraEvent("workspace", "warn", "invite.accept.failed", {
      tokenPresent: token.length > 0,
      userId: user.id,
      reason: "Invite not found.",
    });
    return {
      error: "This invite link is no longer available.",
    };
  }

  if (env.isE2EAuthMockEnabled) {
    const existingMembership = getMockWorkspaceMembership(invite.workspaceId, user.id);
    const acceptanceResult = evaluateWorkspaceInviteAcceptance({
      acceptedAt: invite.acceptedAt,
      expiresAt: invite.expiresAt,
      invitedEmail: invite.email,
      currentUserEmail: user.email,
      hasExistingMembership: !!existingMembership,
    });

    if (acceptanceResult.error) {
      return {
        error: acceptanceResult.error,
      };
    }

    if (acceptanceResult.shouldCreateMembership) {
      addMockWorkspaceMembership(invite.workspaceId, user.id, invite.role);
    }

    const consumedInvite = consumeMockWorkspaceInvite(invite.id);

    if (!consumedInvite) {
      return {
        error: "This invite link has already been consumed.",
      };
    }

    revalidatePath(`/app/${invite.workspaceId}/settings`);
    revalidatePath(`/app/${invite.workspaceId}`);
    redirect(`/app/${invite.workspaceId}`);
  }

  if (!env.isAdminConfigured) {
    return {
      error: formatMissingEnvMessage(
        "Workspace invites",
        env.missingKeys.filter((key) =>
          SERVER_ADMIN_ENV_KEYS.includes(
            key as (typeof SERVER_ADMIN_ENV_KEYS)[number],
          ),
        ),
      ),
    };
  }

  const admin = createAdminSupabaseClient();
  const { data: existingMembership, error: membershipError } = await admin
    .from("workspace_members")
    .select("id")
    .eq("workspace_id", invite.workspaceId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (membershipError) {
    logMemoraEvent("workspace", "error", "invite.accept.failed", {
      workspaceId: invite.workspaceId,
      userId: user.id,
      stage: "membership_lookup",
      message: membershipError.message,
    });
    return {
      error: membershipError.message,
    };
  }

  const acceptanceResult = evaluateWorkspaceInviteAcceptance({
    acceptedAt: invite.acceptedAt,
    expiresAt: invite.expiresAt,
    invitedEmail: invite.email,
    currentUserEmail: user.email,
    hasExistingMembership: !!existingMembership,
  });

  if (acceptanceResult.error) {
    logMemoraEvent("workspace", "warn", "invite.accept.rejected", {
      workspaceId: invite.workspaceId,
      userId: user.id,
      reason: acceptanceResult.error,
    });
    return {
      error: acceptanceResult.error,
    };
  }

  if (acceptanceResult.shouldCreateMembership) {
    const { error: insertError } = await admin.from("workspace_members").insert({
      workspace_id: invite.workspaceId,
      user_id: user.id,
      role: invite.role,
    });

    if (insertError) {
      logMemoraEvent("workspace", "error", "invite.accept.failed", {
        workspaceId: invite.workspaceId,
        userId: user.id,
        stage: "membership_insert",
        message: insertError.message,
      });
      return {
        error: insertError.message,
      };
    }
  }

  const { data: consumedInvite, error: inviteUpdateError } = await admin
    .from("workspace_invites")
    .update({
      accepted_at: new Date().toISOString(),
    })
    .eq("id", invite.id)
    .is("accepted_at", null)
    .select("id")
    .maybeSingle();

  if (inviteUpdateError) {
    logMemoraEvent("workspace", "error", "invite.accept.failed", {
      workspaceId: invite.workspaceId,
      userId: user.id,
      stage: "invite_consume",
      message: inviteUpdateError.message,
    });
    return {
      error: inviteUpdateError.message,
    };
  }

  if (!consumedInvite) {
    logMemoraEvent("workspace", "warn", "invite.accept.rejected", {
      workspaceId: invite.workspaceId,
      userId: user.id,
      reason: "Invite already consumed.",
    });
    return {
      error: "This invite link has already been consumed.",
    };
  }

  revalidatePath(`/app/${invite.workspaceId}/settings`);
  revalidatePath(`/app/${invite.workspaceId}`);
  logMemoraEvent("workspace", "info", "invite.accept.succeeded", {
    workspaceId: invite.workspaceId,
    userId: user.id,
    role: invite.role,
  });
  redirect(`/app/${invite.workspaceId}`);
}
