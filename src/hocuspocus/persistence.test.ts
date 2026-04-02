import * as Y from "yjs";

import { loadDocumentFromDatabase } from "@/src/hocuspocus/persistence";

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
});
