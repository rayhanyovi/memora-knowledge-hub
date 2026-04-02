import { Server } from "@hocuspocus/server";

import { authenticateRealtimeConnection } from "@/src/hocuspocus/auth";
import { getHocuspocusServerEnv } from "@/src/hocuspocus/env";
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
    async onConnect({ documentName }) {
      parseMemoraRoomName(documentName);
    },
    async onAuthenticate({ documentName, token }) {
      return authenticateRealtimeConnection(token, documentName);
    },
    async onLoadDocument({ documentName }) {
      return loadDocumentFromDatabase(documentName);
    },
    async onStoreDocument({ context, document, documentName }) {
      const userId =
        context && typeof context.userId === "string" ? context.userId : null;

      await storeDocumentInDatabase(documentName, document, userId);
    },
    extensions: [],
  });
}
