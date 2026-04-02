import { Server } from "@hocuspocus/server";

import { getHocuspocusServerEnv } from "@/src/hocuspocus/env";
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
    extensions: [],
  });
}
