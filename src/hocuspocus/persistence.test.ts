import * as Y from "yjs";

import {
  loadDocumentFromDatabase,
  storeDocumentInDatabase,
} from "@/src/hocuspocus/persistence";

describe("loadDocumentFromDatabase", () => {
  it("hydrates a Y.Doc from the persisted document_bodies state", async () => {
    const sourceDocument = new Y.Doc();
    sourceDocument.getText("content").insert(0, "Memora realtime");

    const loadedDocument = await loadDocumentFromDatabase(
      "workspace/5c480e9b-c7a7-4d09-af2e-b8993cc1db6d/document/1f3afaf2-e8f0-43d0-85d8-c80d8d0d79f0",
      {
        query: vi.fn().mockResolvedValue({
          rows: [
            {
              yjs_state: Buffer.from(Y.encodeStateAsUpdate(sourceDocument)),
            },
          ],
        }),
      },
    );

    expect(loadedDocument.getText("content").toString()).toBe("Memora realtime");
  });

  it("returns an empty Y.Doc when the document has no persisted state yet", async () => {
    const loadedDocument = await loadDocumentFromDatabase(
      "workspace/5c480e9b-c7a7-4d09-af2e-b8993cc1db6d/document/1f3afaf2-e8f0-43d0-85d8-c80d8d0d79f0",
      {
        query: vi.fn().mockResolvedValue({
          rows: [],
        }),
      },
    );

    expect(loadedDocument.getText("content").toString()).toBe("");
  });

  it("upserts encoded Yjs state back into document_bodies", async () => {
    const document = new Y.Doc();
    document.getText("content").insert(0, "Persist me");
    const query = vi.fn().mockResolvedValue({ rows: [] });

    await storeDocumentInDatabase(
      "workspace/5c480e9b-c7a7-4d09-af2e-b8993cc1db6d/document/1f3afaf2-e8f0-43d0-85d8-c80d8d0d79f0",
      document,
      "user-1",
      {
        query,
      },
    );

    expect(query).toHaveBeenCalledTimes(1);
    expect(query.mock.calls[0]?.[1]?.[0]).toBe(
      "1f3afaf2-e8f0-43d0-85d8-c80d8d0d79f0",
    );
    expect(query.mock.calls[0]?.[1]?.[1]).toBe(
      "5c480e9b-c7a7-4d09-af2e-b8993cc1db6d",
    );
    expect(query.mock.calls[0]?.[1]?.[2]).toBeInstanceOf(Buffer);
    expect(query.mock.calls[0]?.[1]?.[3]).toBe("user-1");
  });
});
