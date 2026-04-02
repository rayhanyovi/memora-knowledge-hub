import { createMemoraRealtimePersistenceAdapter } from "@/src/lib/blocksmith/persistence";

describe("createMemoraRealtimePersistenceAdapter", () => {
  const createPersistenceAdapter = vi.fn();
  const getSession = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();

    createPersistenceAdapter.mockReturnValue({
      kind: "mock-hocuspocus-adapter",
    });
    getSession.mockResolvedValue({
      data: {
        session: {
          access_token: "session-token",
        },
      },
    });
  });

  it("binds Blocksmith to the Hocuspocus adapter with workspace-scoped room naming", async () => {
    const adapter = createMemoraRealtimePersistenceAdapter("workspace-123", {
      createPersistenceAdapter,
      createSupabaseClient: () => ({
        auth: {
          getSession,
        },
      }),
      env: {
        mode: "saas",
        supabaseUrl: "https://example.supabase.co",
        supabaseAnonKey: "anon-key",
        hocuspocusUrl: "ws://127.0.0.1:1234",
      },
    });

    expect(adapter).toEqual({
      kind: "mock-hocuspocus-adapter",
    });
    expect(createPersistenceAdapter).toHaveBeenCalledTimes(1);

    const configuration = createPersistenceAdapter.mock.calls[0]?.[0];

    expect(configuration?.url).toBe("ws://127.0.0.1:1234");
    expect(configuration?.keyPrefix).toBe("memora-workspace-123-document");
    expect(configuration?.documentNamePrefix).toBe(
      "workspace/workspace-123/document/",
    );
    await expect(configuration?.token()).resolves.toBe("session-token");
    expect(getSession).toHaveBeenCalledTimes(1);
  });
});
