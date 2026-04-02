import {
  evaluateWorkspaceInviteAcceptance,
  getWorkspaceInviteCreationError,
  getWorkspaceMemberRoleUpdateError,
  isWorkspaceInviteExpired,
} from "@/src/lib/workspace-policies";

describe("getWorkspaceMemberRoleUpdateError", () => {
  it("blocks self role changes", () => {
    expect(
      getWorkspaceMemberRoleUpdateError({
        actingRole: "owner",
        targetRole: "editor",
        currentUserId: "user-1",
        targetUserId: "user-1",
        nextRole: "viewer",
      }),
    ).toBe("You cannot change your own role here.");
  });

  it("blocks owner role changes", () => {
    expect(
      getWorkspaceMemberRoleUpdateError({
        actingRole: "owner",
        targetRole: "owner",
        currentUserId: "user-1",
        targetUserId: "user-2",
        nextRole: "admin",
      }),
    ).toBe("Owner role changes are not supported in v1.");
  });

  it("prevents admin users from demoting other admins", () => {
    expect(
      getWorkspaceMemberRoleUpdateError({
        actingRole: "admin",
        targetRole: "admin",
        currentUserId: "user-1",
        targetUserId: "user-2",
        nextRole: "editor",
      }),
    ).toBe("Admins cannot demote other admins in v1.");
  });

  it("allows a valid owner-driven role change", () => {
    expect(
      getWorkspaceMemberRoleUpdateError({
        actingRole: "owner",
        targetRole: "editor",
        currentUserId: "user-1",
        targetUserId: "user-2",
        nextRole: "viewer",
      }),
    ).toBeNull();
  });
});

describe("getWorkspaceInviteCreationError", () => {
  it("rejects invites for personal workspaces", () => {
    expect(
      getWorkspaceInviteCreationError({
        workspaceType: "personal",
        existingMembership: false,
      }),
    ).toBe("Invites are only available for team workspaces.");
  });

  it("rejects invites for existing members", () => {
    expect(
      getWorkspaceInviteCreationError({
        workspaceType: "team",
        existingMembership: true,
      }),
    ).toBe("That user is already a member of this workspace.");
  });

  it("allows valid team invites", () => {
    expect(
      getWorkspaceInviteCreationError({
        workspaceType: "team",
        existingMembership: false,
      }),
    ).toBeNull();
  });
});

describe("evaluateWorkspaceInviteAcceptance", () => {
  it("rejects already-used invite links", () => {
    expect(
      evaluateWorkspaceInviteAcceptance({
        acceptedAt: "2026-04-02T00:00:00.000Z",
        expiresAt: "2026-04-09T00:00:00.000Z",
        invitedEmail: "invitee@memora.app",
        currentUserEmail: "invitee@memora.app",
        hasExistingMembership: false,
      }),
    ).toEqual({
      error: "This invite link has already been used.",
      shouldCreateMembership: false,
    });
  });

  it("rejects expired invite links", () => {
    expect(
      evaluateWorkspaceInviteAcceptance({
        acceptedAt: null,
        expiresAt: "2026-04-01T00:00:00.000Z",
        invitedEmail: "invitee@memora.app",
        currentUserEmail: "invitee@memora.app",
        hasExistingMembership: false,
        now: Date.parse("2026-04-02T00:00:00.000Z"),
      }),
    ).toEqual({
      error: "This invite link has expired.",
      shouldCreateMembership: false,
    });
  });

  it("rejects mismatched signed-in emails", () => {
    expect(
      evaluateWorkspaceInviteAcceptance({
        acceptedAt: null,
        expiresAt: "2026-04-09T00:00:00.000Z",
        invitedEmail: "invitee@memora.app",
        currentUserEmail: "other@memora.app",
        hasExistingMembership: false,
      }),
    ).toEqual({
      error: "Sign in as invitee@memora.app to accept this invite.",
      shouldCreateMembership: false,
    });
  });

  it("skips membership creation when the user already joined", () => {
    expect(
      evaluateWorkspaceInviteAcceptance({
        acceptedAt: null,
        expiresAt: "2026-04-09T00:00:00.000Z",
        invitedEmail: "invitee@memora.app",
        currentUserEmail: "invitee@memora.app",
        hasExistingMembership: true,
      }),
    ).toEqual({
      error: null,
      shouldCreateMembership: false,
    });
  });

  it("allows a fresh invite to create membership", () => {
    expect(
      evaluateWorkspaceInviteAcceptance({
        acceptedAt: null,
        expiresAt: "2026-04-09T00:00:00.000Z",
        invitedEmail: "invitee@memora.app",
        currentUserEmail: "invitee@memora.app",
        hasExistingMembership: false,
      }),
    ).toEqual({
      error: null,
      shouldCreateMembership: true,
    });
  });
});

describe("isWorkspaceInviteExpired", () => {
  it("treats timestamps at or before now as expired", () => {
    expect(
      isWorkspaceInviteExpired(
        "2026-04-02T00:00:00.000Z",
        Date.parse("2026-04-02T00:00:00.000Z"),
      ),
    ).toBe(true);
  });
});
