import { Server } from "@hocuspocus/server";

import { authenticateRealtimeConnection } from "@/src/hocuspocus/auth";
import { getHocuspocusServerEnv } from "@/src/hocuspocus/env";
import { logHocuspocusEvent } from "@/src/hocuspocus/logger";
import { assertAllowedHocuspocusOrigin } from "@/src/hocuspocus/origin";
import {
  loadDocumentFromDatabase,
  storeDocumentInDatabase,
} from "@/src/hocuspocus/persistence";
import { parseMemoraRoomName } from "@/src/hocuspocus/room-name";

type MemoraHocuspocusServerDependencies = {
  assertAllowedOrigin?: typeof assertAllowedHocuspocusOrigin;
  authenticate?: typeof authenticateRealtimeConnection;
  env?: ReturnType<typeof getHocuspocusServerEnv>;
  loadDocument?: typeof loadDocumentFromDatabase;
  logEvent?: typeof logHocuspocusEvent;
  storeDocument?: typeof storeDocumentInDatabase;
};

export function createMemoraHocuspocusServer(
  dependencies: MemoraHocuspocusServerDependencies = {},
) {
  const env = dependencies.env ?? getHocuspocusServerEnv();
  const assertAllowedOrigin =
    dependencies.assertAllowedOrigin ?? assertAllowedHocuspocusOrigin;
  const authenticate =
    dependencies.authenticate ?? authenticateRealtimeConnection;
  const loadDocument = dependencies.loadDocument ?? loadDocumentFromDatabase;
  const storeDocument = dependencies.storeDocument ?? storeDocumentInDatabase;
  const logEvent = dependencies.logEvent ?? logHocuspocusEvent;

  return new Server({
    name: "memora",
    address: env.host,
    port: env.port,
    debounce: 750,
    maxDebounce: 5_000,
    quiet: process.env.NODE_ENV === "test",
    async onUpgrade({ request }) {
      assertAllowedOrigin(request.headers.origin, env.allowedOrigins);
    },
    async onListen() {
      logEvent("info", "server.listen", {
        host: env.host,
        port: env.port,
        allowedOrigins: env.allowedOrigins,
      });
    },
    async onConnect({ documentName }) {
      parseMemoraRoomName(documentName);
    },
    async onAuthenticate({ documentName, token }) {
      const authContext = await authenticate(token, documentName);

      logEvent("info", "document.authenticate", {
        documentName,
        userId: authContext.userId,
        workspaceId: authContext.workspaceId,
        documentId: authContext.documentId,
        role: authContext.role,
      });

      return authContext;
    },
    async onLoadDocument({ documentName }) {
      const document = await loadDocument(documentName);

      logEvent("info", "document.load", {
        documentName,
      });

      return document;
    },
    async onStoreDocument({ context, document, documentName }) {
      const userId =
        context && typeof context.userId === "string" ? context.userId : null;

      await storeDocument(documentName, document, userId);

      logEvent("info", "document.store", {
        documentName,
        userId,
      });
    },
    extensions: [],
  });
}
