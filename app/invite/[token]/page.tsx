import Link from "next/link";

import { AcceptWorkspaceInviteForm } from "@/src/components/workspace/accept-workspace-invite-form";
import { Button } from "@/src/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/src/components/ui/card";
import { buildNextHref } from "@/src/lib/auth-routing";
import { getCurrentUser } from "@/src/lib/auth";
import { ensureUserBootstrap } from "@/src/lib/bootstrap";
import { getWorkspaceInviteByToken, isInviteExpired } from "@/src/lib/invites";

interface WorkspaceInvitePageProps {
  params: Promise<{
    token: string;
  }>;
}

function InviteStatusCard({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: React.ReactNode;
}) {
  return (
    <Card className="w-full max-w-lg shadow-lg">
      <CardHeader className="space-y-3">
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

export default async function WorkspaceInvitePage({
  params,
}: WorkspaceInvitePageProps) {
  const { token } = await params;
  const inviteReturnPath = `/invite/${token}`;
  const [user, invite] = await Promise.all([
    getCurrentUser(),
    getWorkspaceInviteByToken(token),
  ]);

  if (!invite) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background px-6 py-10">
        <InviteStatusCard
          title="Invite unavailable"
          description="This invite link is invalid or has already been removed."
        >
          <Button asChild className="w-full">
            <Link href="/login">Go to login</Link>
          </Button>
        </InviteStatusCard>
      </main>
    );
  }

  if (invite.acceptedAt) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background px-6 py-10">
        <InviteStatusCard
          title="Invite already used"
          description="This invite link has already been accepted."
        >
          <Button asChild className="w-full">
            <Link href="/app">Open Memora</Link>
          </Button>
        </InviteStatusCard>
      </main>
    );
  }

  if (isInviteExpired(invite.expiresAt)) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background px-6 py-10">
        <InviteStatusCard
          title="Invite expired"
          description="Ask a workspace owner or admin to create a fresh invite link."
        >
          <Button asChild className="w-full">
            <Link href="/login">Back to login</Link>
          </Button>
        </InviteStatusCard>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background px-6 py-10">
        <InviteStatusCard
          title={`Join ${invite.workspaceName}`}
          description={`Sign in as ${invite.email} to accept this ${invite.role} invite.`}
        >
          <div className="space-y-3">
            <Button asChild className="w-full">
              <Link href={buildNextHref("/login", inviteReturnPath)}>Sign in</Link>
            </Button>
            <Button asChild className="w-full" variant="outline">
              <Link href={buildNextHref("/signup", inviteReturnPath)}>
                Create account
              </Link>
            </Button>
          </div>
        </InviteStatusCard>
      </main>
    );
  }

  await ensureUserBootstrap(user);

  const emailMatches =
    !!user.email && user.email.toLowerCase() === invite.email.toLowerCase();

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-6 py-10">
      <InviteStatusCard
        title={`Join ${invite.workspaceName}`}
        description={`This link grants ${invite.role} access to a shared Memora workspace.`}
      >
        <div className="space-y-4">
          <div className="rounded-xl border border-border bg-secondary/40 p-4 text-sm text-muted-foreground">
            <p>
              Invited email: <span className="font-medium text-foreground">{invite.email}</span>
            </p>
            <p>
              Signed in as: <span className="font-medium text-foreground">{user.email}</span>
            </p>
          </div>

          {emailMatches ? (
            <AcceptWorkspaceInviteForm token={token} />
          ) : (
            <div className="space-y-3">
              <p className="rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                Sign in as {invite.email} to accept this invite.
              </p>
              <Button asChild className="w-full" variant="outline">
                <Link href={buildNextHref("/login", inviteReturnPath)}>
                  Switch account
                </Link>
              </Button>
            </div>
          )}
        </div>
      </InviteStatusCard>
    </main>
  );
}
