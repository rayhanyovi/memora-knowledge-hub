import Link from "next/link";
import { ArrowLeft, Settings } from "lucide-react";

import { Button } from "@/src/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/src/components/ui/card";
import type { WorkspaceRole, WorkspaceRow } from "@/src/types/database";
import type {
  WorkspaceInviteListItem,
  WorkspaceMemberListItem,
} from "@/src/lib/data/workspaces";
import { CreateWorkspaceInviteForm } from "@/src/components/workspace/create-workspace-invite-form";
import { WorkspaceMemberRoleForm } from "@/src/components/workspace/workspace-member-role-form";

interface WorkspaceSettingsShellProps {
  workspace: WorkspaceRow;
  members: WorkspaceMemberListItem[];
  currentUserId: string;
  currentUserRole: WorkspaceRole;
  invites: WorkspaceInviteListItem[];
}

export function WorkspaceSettingsShell({
  workspace,
  members,
  currentUserId,
  currentUserRole,
  invites,
}: WorkspaceSettingsShellProps) {
  const canManageRoles =
    currentUserRole === "owner" || currentUserRole === "admin";
  const canManageInvites = canManageRoles && workspace.type === "team";

  return (
    <main className="min-h-screen bg-background px-6 py-8 text-foreground sm:px-8">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              Workspace Settings
            </p>
            <h1 className="text-3xl font-semibold tracking-tight">
              {workspace.name}
            </h1>
            <p className="text-sm text-muted-foreground">
              Manage the shared configuration for this workspace.
            </p>
          </div>

          <Button asChild variant="outline">
            <Link href={`/app/${workspace.id}`}>
              <ArrowLeft className="size-4" />
              Back to workspace
            </Link>
          </Button>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-xl">
              <Settings className="size-5" />
              Workspace overview
            </CardTitle>
            <CardDescription>
              Core workspace details, membership, and team sharing controls.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-border bg-secondary/40 p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                Type
              </p>
              <p className="mt-2 text-base font-medium capitalize">
                {workspace.type}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-secondary/40 p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                Workspace ID
              </p>
              <p className="mt-2 break-all text-sm text-muted-foreground">
                {workspace.id}
              </p>
            </div>
          </CardContent>
        </Card>

        {workspace.type === "team" ? (
          <Card>
            <CardHeader>
              <CardTitle className="text-xl">Invites</CardTitle>
              <CardDescription>
                Issue one-time invite links for new team members.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {canManageInvites ? (
                <CreateWorkspaceInviteForm workspaceId={workspace.id} />
              ) : (
                <div className="rounded-xl border border-border bg-secondary/40 p-4 text-sm text-muted-foreground">
                  Only owners and admins can issue new invites.
                </div>
              )}

              <div className="space-y-3">
                {invites.length ? (
                  invites.map((invite) => {
                    const expiresAt = new Intl.DateTimeFormat("en-US", {
                      dateStyle: "medium",
                    }).format(new Date(invite.expiresAt));

                    return (
                      <div
                        key={invite.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-secondary/40 p-4"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium">{invite.email}</p>
                          <p className="text-sm text-muted-foreground">
                            Pending invite
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-medium capitalize">
                            {invite.role}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            Expires {expiresAt}
                          </p>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="rounded-xl border border-dashed border-border bg-secondary/20 p-4 text-sm text-muted-foreground">
                    No pending invites yet.
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        ) : null}

        <Card>
          <CardHeader>
            <CardTitle className="text-xl">Members</CardTitle>
            <CardDescription>
              Current workspace access and role assignments.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {members.length ? (
              members.map((member) => {
                const label = member.displayName || member.email;
                const joinedAt = new Intl.DateTimeFormat("en-US", {
                  dateStyle: "medium",
                }).format(new Date(member.joinedAt));

                return (
                  <div
                    key={member.userId}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-secondary/40 p-4"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium">
                        {label}
                        {member.userId === currentUserId ? " (You)" : ""}
                      </p>
                      <p className="truncate text-sm text-muted-foreground">
                        {member.email}
                      </p>
                    </div>

                    {canManageRoles &&
                    member.userId !== currentUserId &&
                    member.role !== "owner" ? (
                      <WorkspaceMemberRoleForm
                        workspaceId={workspace.id}
                        userId={member.userId}
                        currentRole={member.role}
                      />
                    ) : (
                      <div className="text-right">
                        <p className="text-sm font-medium capitalize">
                          {member.role}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Joined {joinedAt}
                        </p>
                      </div>
                    )}
                  </div>
                );
              })
            ) : (
              <div className="rounded-xl border border-dashed border-border bg-secondary/20 p-4 text-sm text-muted-foreground">
                No workspace members are available to show yet.
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
