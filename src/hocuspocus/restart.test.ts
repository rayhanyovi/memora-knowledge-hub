// @vitest-environment node

import { createServer } from "node:net";

import { HocuspocusProvider } from "@hocuspocus/provider";
import WebSocket from "ws";
import * as Y from "yjs";

import { createMemoraHocuspocusServer } from "@/src/hocuspocus/server";

const ROOM_NAME =
  "workspace/5c480e9b-c7a7-4d09-af2e-b8993cc1db6d/document/1f3afaf2-e8f0-43d0-85d8-c80d8d0d79f0";

class OriginAwareWebSocket extends WebSocket {
  constructor(address: ConstructorParameters<typeof WebSocket>[0]) {
    super(address, {
      headers: {
        origin: "http://127.0.0.1:3000",
      },
    });
  }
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

function waitForCondition(
  predicate: () => boolean,
  timeoutMs = 5_000,
  intervalMs = 25,
) {
  return new Promise<void>((resolve, reject) => {
    const startedAt = Date.now();
    const timer = setInterval(() => {
      if (predicate()) {
        clearInterval(timer);
        resolve();
        return;
      }

      if (Date.now() - startedAt >= timeoutMs) {
        clearInterval(timer);
        reject(new Error("Timed out waiting for the realtime condition."));
      }
    }, intervalMs);
  });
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

describe("Memora realtime restart smoke", () => {
  let firstServer: ReturnType<typeof createMemoraHocuspocusServer> | null = null;
  let secondServer: ReturnType<typeof createMemoraHocuspocusServer> | null = null;

  afterEach(async () => {
    if (firstServer) {
      await firstServer.destroy();
      firstServer = null;
    }

    if (secondServer) {
      await secondServer.destroy();
      secondServer = null;
    }
  });

  it(
    "reloads persisted note body state after the realtime server restarts",
    async () => {
      const persistedStates = new Map<string, Uint8Array>();
      const authenticate = vi.fn().mockResolvedValue({
        userId: "user-1",
        workspaceId: "5c480e9b-c7a7-4d09-af2e-b8993cc1db6d",
        documentId: "1f3afaf2-e8f0-43d0-85d8-c80d8d0d79f0",
        role: "editor",
      });
      const loadDocument = vi.fn(async (documentName: string) => {
        const document = new Y.Doc();
        const persistedState = persistedStates.get(documentName);

        if (persistedState) {
          Y.applyUpdate(document, persistedState);
        }

        return document;
      });
      const storeDocument = vi.fn(
        async (documentName: string, document: Y.Doc) => {
          persistedStates.set(documentName, Y.encodeStateAsUpdate(document));
        },
      );
      const env = {
        appUrl: "http://127.0.0.1:3000",
        databaseUrl: "postgresql://postgres:postgres@127.0.0.1:54322/postgres",
        host: "127.0.0.1",
        port: await reservePort(),
        allowedOrigins: ["http://127.0.0.1:3000"],
      };

      firstServer = createMemoraHocuspocusServer({
        authenticate,
        assertAllowedOrigin: vi.fn(),
        env,
        loadDocument,
        logEvent: vi.fn(),
        storeDocument,
      });
      await firstServer.listen();

      const firstProvider = await createProviderConnection(
        firstServer.webSocketURL,
        "valid-token",
      );

      firstProvider.document.getText("content").insert(0, "Memora restart proof");

      await waitForCondition(() => persistedStates.has(ROOM_NAME));

      firstProvider.destroy();
      await firstServer.destroy();
      firstServer = null;

      secondServer = createMemoraHocuspocusServer({
        authenticate,
        assertAllowedOrigin: vi.fn(),
        env,
        loadDocument,
        logEvent: vi.fn(),
        storeDocument,
      });
      await secondServer.listen();

      const secondProvider = await createProviderConnection(
        secondServer.webSocketURL,
        "valid-token",
      );

      await waitForCondition(
        () =>
          secondProvider.document.getText("content").toString() ===
          "Memora restart proof",
      );

      expect(secondProvider.document.getText("content").toString()).toBe(
        "Memora restart proof",
      );
      expect(loadDocument).toHaveBeenCalled();
      expect(storeDocument).toHaveBeenCalled();

      secondProvider.destroy();
    },
    15_000,
  );
});
