import { render, screen } from "@testing-library/react";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";

const noteEditorMocks = vi.hoisted(() => ({
  routerPush: vi.fn(),
  routerRefresh: vi.fn(),
  createHocuspocusPersistenceAdapter: vi.fn(() => ({
    kind: "persistence-adapter",
  })),
  blockEditor: vi.fn(
    ({
      documentId,
      pageReferences,
    }: {
      documentId: string;
      pageReferences: Array<{ id: string; title: string }>;
    }) => (
      <div data-testid="block-editor">
        {documentId}:{pageReferences.length}
      </div>
    ),
  ),
}));

vi.mock("@blocksmith/editor", () => ({
  BlockEditor: noteEditorMocks.blockEditor,
  createHocuspocusPersistenceAdapter:
    noteEditorMocks.createHocuspocusPersistenceAdapter,
}));

vi.mock("@/src/actions/documents", () => ({
  archiveDocument: vi.fn(),
  moveDocument: vi.fn(),
  renameDocument: vi.fn(),
  updateDocumentCover: vi.fn(),
  updateDocumentIcon: vi.fn(),
}));

import { NoteEditor } from "@/src/components/workspace/note-editor";

describe("NoteEditor", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    process.env.NEXT_PUBLIC_MEMORA_MODE = "saas";
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-key";
    process.env.NEXT_PUBLIC_MEMORA_HOCUSPOCUS_URL = "ws://127.0.0.1:1234";
  });

  it("mounts BlockEditor with the active document, page references, and Memora adapters", () => {
    render(
      <AppRouterContext.Provider
        value={{
          back: vi.fn(),
          forward: vi.fn(),
          refresh: noteEditorMocks.routerRefresh,
          push: noteEditorMocks.routerPush,
          replace: vi.fn(),
          prefetch: vi.fn(),
        }}
      >
        <NoteEditor
          workspaceName="Memora"
          workspaceType="team"
          workspaceId="workspace-1"
          documentId="document-1"
          title="Welcome"
          icon={null}
          coverImagePath={null}
          parentId={null}
          documents={[
            {
              id: "document-1",
              title: "Welcome",
              parent_id: null,
            },
            {
              id: "document-2",
              title: "Roadmap",
              parent_id: null,
            },
          ]}
          pageReferences={[
            {
              id: "document-1",
              title: "Welcome",
            },
            {
              id: "document-2",
              title: "Roadmap",
            },
          ]}
          collaborationUser={{
            id: "user-1",
            name: "Memora Owner",
            color: "#2563eb",
          }}
        />
      </AppRouterContext.Provider>,
    );

    expect(screen.getByTestId("block-editor").textContent).toBe("document-1:2");
    expect(
      noteEditorMocks.createHocuspocusPersistenceAdapter,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        url: "ws://127.0.0.1:1234",
        keyPrefix: "memora-workspace-1-document",
        documentNamePrefix: "workspace/workspace-1/document/",
      }),
    );
    expect(noteEditorMocks.blockEditor).toHaveBeenCalledTimes(1);
  });
});
