// @vitest-environment node

import { createServer } from "node:net";

import { HocuspocusProvider } from "@hocuspocus/provider";
import WebSocket from "ws";
import * as Y from "yjs";

const ROOM_NAME =
  "workspace/5c480e9b-c7a7-4d09-af2e-b8993cc1db6d/document/1f3afaf2-e8f0-43d0-85d8-c80d8d0d79f0";

import { createMemoraHocuspocusServer } from "@/src/hocuspocus/server";

type ActiveServer = ReturnType<typeof createMemoraHocuspocusServer>;

class OriginAwareWebSocket extends WebSocket {
  constructor(address: ConstructorParameters<typeof WebSocket>[0]) {
    super(address, {
      headers: {
        origin: "http://127.0.0.1:3000",
      },
    });
  }
}

function createProviderConnection(url: string, token: string) {
  return new Promise<HocuspocusProvider>((resolve, reject) => {
    let provider: HocuspocusProvider | null = null;
    const timeout = setTimeout(() => {
      try {
        provider?.destroy();
      } catch {}

      reject(new Error("Timed out waiting for websocket authentication."));
    }, 5_000);

    const settle = (handler: () => void) => {
      clearTimeout(timeout);
      handler();
    };

    provider = new HocuspocusProvider({
      url,
      name: ROOM_NAME,
      token,
      document: new Y.Doc(),
      WebSocketPolyfill: OriginAwareWebSocket,
      maxAttempts: 1,
      delay: 0,
      minDelay: 0,
      initialDelay: 0,
      factor: 1,
      jitter: false,
      onAuthenticated: () => {
        settle(() => resolve(provider!));
      },
      onAuthenticationFailed: ({ reason }) => {
        settle(() => {
          provider?.destroy();
          reject(new Error(reason));
        });
      },
      onClose: () => {
        if (provider?.isAuthenticated) {
          return;
        }

        settle(() => reject(new Error("Websocket closed before authentication.")));
      },
    });
  });
}

function reservePort() {
  return new Promise<number>((resolve, reject) => {
    const probe = createServer();

    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const address = probe.address();

      if (!address || typeof address === "string") {
        probe.close(() => reject(new Error("Unable to reserve a TCP port.")));
        return;
      }

      const { port } = address;

      probe.close((error) => {
        if (error) {
          reject(error);
          return;
        }

        resolve(port);
      });
    });
  });
}

describe("createMemoraHocuspocusServer", () => {
  let server: ActiveServer | null = null;
  const authenticateRealtimeConnection = vi.fn();
  const loadDocumentFromDatabase = vi.fn();
  const storeDocumentInDatabase = vi.fn();
  const assertAllowedHocuspocusOrigin = vi.fn();
  const logHocuspocusEvent = vi.fn();

  beforeEach(async () => {
    vi.clearAllMocks();

    process.env.APP_URL = "http://127.0.0.1:3000";
    process.env.SUPABASE_DB_URL =
      "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
    process.env.HOCUSPOCUS_ALLOWED_ORIGINS = "http://127.0.0.1:3000";
    process.env.HOCUSPOCUS_HOST = "127.0.0.1";
    process.env.HOCUSPOCUS_PORT = String(await reservePort());

    loadDocumentFromDatabase.mockResolvedValue(new Y.Doc());
    storeDocumentInDatabase.mockResolvedValue(undefined);
    assertAllowedHocuspocusOrigin.mockReturnValue(undefined);
    logHocuspocusEvent.mockReturnValue(undefined);
  });

  afterEach(async () => {
    if (server) {
      await server.destroy();
      server = null;
    }
  });

  function createTestServer() {
    return createMemoraHocuspocusServer({
      authenticate: authenticateRealtimeConnection,
      assertAllowedOrigin: assertAllowedHocuspocusOrigin,
      env: {
        appUrl: process.env.APP_URL!,
        databaseUrl: process.env.SUPABASE_DB_URL!,
        host: process.env.HOCUSPOCUS_HOST!,
        port: Number(process.env.HOCUSPOCUS_PORT),
        allowedOrigins: [process.env.HOCUSPOCUS_ALLOWED_ORIGINS!],
      },
      loadDocument: loadDocumentFromDatabase,
      logEvent: logHocuspocusEvent,
      storeDocument: storeDocumentInDatabase,
    });
  }

  it("accepts websocket connections with a valid token", async () => {
    authenticateRealtimeConnection.mockResolvedValue({
      userId: "user-1",
      workspaceId: "5c480e9b-c7a7-4d09-af2e-b8993cc1db6d",
      documentId: "1f3afaf2-e8f0-43d0-85d8-c80d8d0d79f0",
      role: "editor",
    });

    server = createTestServer();
    await server.listen();

    const provider = await createProviderConnection(server.webSocketURL, "valid-token");

    expect(provider.isAuthenticated).toBe(true);
    expect(authenticateRealtimeConnection).toHaveBeenCalledWith(
      "valid-token",
      ROOM_NAME,
    );

    provider.destroy();
  });

  it("rejects websocket connections with an invalid token", async () => {
    authenticateRealtimeConnection.mockRejectedValue(
      new Error("Unable to verify the Supabase access token."),
    );

    server = createTestServer();
    await server.listen();

    await expect(
      createProviderConnection(server.webSocketURL, "broken-token"),
    ).rejects.toThrow("permission-denied");
  });
});
