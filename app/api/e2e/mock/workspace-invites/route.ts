import { NextResponse } from "next/server";
import { z } from "zod";

import { getCurrentUser } from "@/src/lib/auth";
import { requireWorkspaceRole } from "@/src/lib/authz";
import { getServerEnv } from "@/src/lib/env";
import {
  createMockWorkspaceInvite,
  getMockUserByEmail,
  getMockWorkspaceMembership,
  getMockWorkspaceForUser,
} from "@/src/lib/e2e/mock-auth";
import { getWorkspaceInviteCreationError } from "@/src/lib/workspace-policies";

const payloadSchema = z.object({
  workspaceId: z.uuid(),
  email: z.email(),
  role: z.enum(["admin", "editor", "viewer"]),
});

export async function POST(request: Request) {
  const env = getServerEnv();

  if (!env.isE2EAuthMockEnabled) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  const user = await getCurrentUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const parsed = payloadSchema.safeParse(await request.json());

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid invite payload." },
      { status: 400 },
    );
  }

  try {
    await requireWorkspaceRole(parsed.data.workspaceId, user.id, ["owner", "admin"]);
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "You do not have permission to create invites.",
      },
      { status: 403 },
    );
  }

  const workspace = getMockWorkspaceForUser(user.id, parsed.data.workspaceId);

  if (!workspace) {
    return NextResponse.json({ error: "Workspace not found." }, { status: 404 });
  }

  const normalizedEmail = parsed.data.email.toLowerCase();
  const existingProfile = getMockUserByEmail(normalizedEmail);
  const hasExistingMembership = existingProfile
    ? !!getMockWorkspaceMembership(parsed.data.workspaceId, existingProfile.id)
    : false;
  const inviteCreationError = getWorkspaceInviteCreationError({
    workspaceType: workspace.type,
    existingMembership: hasExistingMembership,
  });

  if (inviteCreationError) {
    return NextResponse.json({ error: inviteCreationError }, { status: 400 });
  }

  const { inviteUrl } = createMockWorkspaceInvite({
    workspaceId: parsed.data.workspaceId,
    invitedBy: user.id,
    email: normalizedEmail,
    role: parsed.data.role,
    appUrl: env.appUrl,
  });

  return NextResponse.json({ inviteUrl });
}
