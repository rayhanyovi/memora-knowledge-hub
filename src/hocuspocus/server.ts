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

export function createMemoraHocuspocusServer() {
  const env = getHocuspocusServerEnv();

  return new Server({
    name: "memora",
    address: env.host,
    port: env.port,
    debounce: 750,
    maxDebounce: 5_000,
    quiet: process.env.NODE_ENV === "test",
    async onUpgrade({ request }) {
      assertAllowedHocuspocusOrigin(request.headers.origin, env.allowedOrigins);
    },
    async onListen() {
      logHocuspocusEvent("info", "server.listen", {
        host: env.host,
        port: env.port,
        allowedOrigins: env.allowedOrigins,
      });
    },
    async onConnect({ documentName }) {
      parseMemoraRoomName(documentName);
    },
    async onAuthenticate({ documentName, token }) {
      const authContext = await authenticateRealtimeConnection(token, documentName);

      logHocuspocusEvent("info", "document.authenticate", {
        documentName,
        userId: authContext.userId,
        workspaceId: authContext.workspaceId,
        documentId: authContext.documentId,
        role: authContext.role,
      });

      return authContext;
    },
    async onLoadDocument({ documentName }) {
      const document = await loadDocumentFromDatabase(documentName);

      logHocuspocusEvent("info", "document.load", {
        documentName,
      });

      return document;
    },
    async onStoreDocument({ context, document, documentName }) {
      const userId =
        context && typeof context.userId === "string" ? context.userId : null;

      await storeDocumentInDatabase(documentName, document, userId);

      logHocuspocusEvent("info", "document.store", {
        documentName,
        userId,
      });
    },
    extensions: [],
  });
}
