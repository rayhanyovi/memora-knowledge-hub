import * as Y from "yjs";

import {
  type HocuspocusQueryClient,
  getHocuspocusDatabaseClient,
} from "@/src/hocuspocus/database";
import { parseMemoraRoomName } from "@/src/hocuspocus/room-name";

interface DocumentBodyRow {
  yjs_state: Buffer | Uint8Array | null;
}

function toUint8Array(value: Buffer | Uint8Array) {
  if (value instanceof Uint8Array) {
    return value;
  }

  return new Uint8Array(value);
}

export async function loadDocumentFromDatabase(
  documentName: string,
  client: HocuspocusQueryClient = getHocuspocusDatabaseClient(),
) {
  const { workspaceId, documentId } = parseMemoraRoomName(documentName);
  const response = await client.query<DocumentBodyRow>(
    `
      select yjs_state
      from public.document_bodies
      where document_id = $1
        and workspace_id = $2
      limit 1
    `,
    [documentId, workspaceId],
  );
  const document = new Y.Doc();
  const persistedState = response.rows[0]?.yjs_state;

  if (persistedState) {
    Y.applyUpdate(document, toUint8Array(persistedState));
  }

  return document;
}

export async function storeDocumentInDatabase(
  documentName: string,
  document: Y.Doc,
  userId: string | null,
  client: HocuspocusQueryClient = getHocuspocusDatabaseClient(),
) {
  const { workspaceId, documentId } = parseMemoraRoomName(documentName);

  await client.query(
    `
      insert into public.document_bodies (
        document_id,
        workspace_id,
        yjs_state,
        updated_by
      )
      values ($1, $2, $3, $4)
      on conflict (document_id)
      do update
      set workspace_id = excluded.workspace_id,
          yjs_state = excluded.yjs_state,
          updated_by = excluded.updated_by,
          updated_at = now()
    `,
    [
      documentId,
      workspaceId,
      Buffer.from(Y.encodeStateAsUpdate(document)),
      userId,
    ],
  );
}
