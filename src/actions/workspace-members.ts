"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireUser } from "@/src/lib/auth";
import { getWorkspaceMembership, requireWorkspaceRole } from "@/src/lib/authz";
import { createServerSupabaseClient } from "@/src/lib/supabase/server";

export interface WorkspaceMemberActionState {
  error?: string;
  success?: string;
}

const roleSchema = z.object({
  role: z.enum(["admin", "editor", "viewer"]),
});

export async function updateWorkspaceMemberRole(
  workspaceId: string,
  targetUserId: string,
  _prevState: WorkspaceMemberActionState,
  formData: FormData,
): Promise<WorkspaceMemberActionState> {
  const user = await requireUser();
  const parsed = roleSchema.safeParse({
    role: formData.get("role"),
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Invalid role selection.",
    };
  }

  try {
    const actingMembership = await requireWorkspaceRole(workspaceId, user.id, [
      "owner",
      "admin",
    ]);
    const targetMembership = await getWorkspaceMembership(workspaceId, targetUserId);

    if (!targetMembership) {
      return {
        error: "Member not found.",
      };
    }

    if (targetMembership.user_id === user.id) {
      return {
        error: "You cannot change your own role here.",
      };
    }

    if (targetMembership.role === "owner") {
      return {
        error: "Owner role changes are not supported in v1.",
      };
    }

    if (
      actingMembership.role === "admin" &&
      targetMembership.role === "admin" &&
      parsed.data.role !== "admin"
    ) {
      return {
        error: "Admins cannot demote other admins in v1.",
      };
    }

    const supabase = await createServerSupabaseClient();
    const { error } = await supabase
      .from("workspace_members")
      .update({
        role: parsed.data.role,
      })
      .eq("workspace_id", workspaceId)
      .eq("user_id", targetUserId);

    if (error) {
      return {
        error: error.message,
      };
    }

    revalidatePath(`/app/${workspaceId}/settings`);
    revalidatePath(`/app/${workspaceId}`);

    return {
      success: "Role updated.",
    };
  } catch (error) {
    return {
      error:
        error instanceof Error
          ? error.message
          : "Unable to update the member role.",
    };
  }
}
