import { authenticateRealtimeConnection } from "@/src/hocuspocus/auth";

describe("authenticateRealtimeConnection", () => {
  it("returns the Supabase subject and parsed room ids", async () => {
    await expect(
      authenticateRealtimeConnection(
        "access-token",
        "workspace/5c480e9b-c7a7-4d09-af2e-b8993cc1db6d/document/1f3afaf2-e8f0-43d0-85d8-c80d8d0d79f0",
        {
          auth: {
            getClaims: vi.fn().mockResolvedValue({
              data: {
                claims: {
                  sub: "user-1",
                },
              },
              error: null,
            }),
          },
        },
      ),
    ).resolves.toEqual({
      userId: "user-1",
      workspaceId: "5c480e9b-c7a7-4d09-af2e-b8993cc1db6d",
      documentId: "1f3afaf2-e8f0-43d0-85d8-c80d8d0d79f0",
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
        {
          auth: {
            getClaims: vi.fn().mockResolvedValue({
              data: null,
              error: {
                message: "invalid token",
              },
            }),
          },
        },
      ),
    ).rejects.toThrow("Unable to verify the Supabase access token.");
  });
});
