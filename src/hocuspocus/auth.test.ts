import { authenticateRealtimeConnection } from "@/src/hocuspocus/auth";

function createRealtimeSupabaseDouble(options?: {
  claimsSub?: string | null;
  claimsError?: { message: string } | null;
  membershipRole?: "owner" | "admin" | "editor" | "viewer" | null;
  membershipError?: { message: string } | null;
  documentExists?: boolean;
  documentError?: { message: string } | null;
}) {
  const state = {
    claimsSub:
      options && "claimsSub" in options ? options.claimsSub : "user-1",
    claimsError: options?.claimsError ?? null,
    membershipRole:
      options && "membershipRole" in options ? options.membershipRole : "editor",
    membershipError: options?.membershipError ?? null,
    documentExists: options?.documentExists ?? true,
    documentError: options?.documentError ?? null,
  };

  return {
    auth: {
      getClaims: vi.fn().mockResolvedValue({
        data: state.claimsSub
          ? {
              claims: {
                sub: state.claimsSub,
              },
            }
          : null,
        error: state.claimsError,
      }),
    },
    from(table: "workspace_members" | "documents") {
      return {
        select() {
          return {
            eq() {
              return this;
            },
            is() {
              return this;
            },
            maybeSingle: vi.fn().mockResolvedValue(
              table === "workspace_members"
                ? {
                    data: state.membershipRole
                      ? {
                          role: state.membershipRole,
                        }
                      : null,
                    error: state.membershipError,
                  }
                : {
                    data: state.documentExists
                      ? {
                          id: "document-1",
                          workspace_id: "5c480e9b-c7a7-4d09-af2e-b8993cc1db6d",
                        }
                      : null,
                    error: state.documentError,
                  },
            ),
          };
        },
      };
    },
  };
}

describe("authenticateRealtimeConnection", () => {
  it("returns the Supabase subject and parsed room ids", async () => {
    await expect(
      authenticateRealtimeConnection(
        "access-token",
        "workspace/5c480e9b-c7a7-4d09-af2e-b8993cc1db6d/document/1f3afaf2-e8f0-43d0-85d8-c80d8d0d79f0",
        createRealtimeSupabaseDouble(),
      ),
    ).resolves.toEqual({
      userId: "user-1",
      workspaceId: "5c480e9b-c7a7-4d09-af2e-b8993cc1db6d",
      documentId: "1f3afaf2-e8f0-43d0-85d8-c80d8d0d79f0",
      role: "editor",
    });
  });

  it("rejects missing access tokens", async () => {
    await expect(
      authenticateRealtimeConnection(
        " ",
        "workspace/5c480e9b-c7a7-4d09-af2e-b8993cc1db6d/document/1f3afaf2-e8f0-43d0-85d8-c80d8d0d79f0",
        {
          auth: {
            getClaims: vi.fn(),
          },
        },
      ),
    ).rejects.toThrow("A Supabase access token is required.");
  });

  it("rejects tokens that cannot be verified", async () => {
    await expect(
      authenticateRealtimeConnection(
        "broken-token",
        "workspace/5c480e9b-c7a7-4d09-af2e-b8993cc1db6d/document/1f3afaf2-e8f0-43d0-85d8-c80d8d0d79f0",
        createRealtimeSupabaseDouble({
          claimsSub: null,
          claimsError: {
            message: "invalid token",
          },
        }),
      ),
    ).rejects.toThrow("Unable to verify the Supabase access token.");
  });

  it("rejects users who are not members of the workspace", async () => {
    await expect(
      authenticateRealtimeConnection(
        "access-token",
        "workspace/5c480e9b-c7a7-4d09-af2e-b8993cc1db6d/document/1f3afaf2-e8f0-43d0-85d8-c80d8d0d79f0",
        createRealtimeSupabaseDouble({
          membershipRole: null,
        }),
      ),
    ).rejects.toThrow("You do not have access to this workspace.");
  });

  it("rejects rooms that point to a missing document", async () => {
    await expect(
      authenticateRealtimeConnection(
        "access-token",
        "workspace/5c480e9b-c7a7-4d09-af2e-b8993cc1db6d/document/1f3afaf2-e8f0-43d0-85d8-c80d8d0d79f0",
        createRealtimeSupabaseDouble({
          documentExists: false,
        }),
      ),
    ).rejects.toThrow("Document not found in this workspace.");
  });
});
