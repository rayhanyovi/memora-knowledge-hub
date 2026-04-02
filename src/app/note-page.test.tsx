import { render, screen } from "@testing-library/react";
import { renderNotePage } from "@/app/app/[workspaceId]/notes/[documentId]/page";

describe("NotePage", () => {
  const requireUser = vi.fn();
  const getWorkspaceForUser = vi.fn();
  const listWorkspaceDocuments = vi.fn();
  const getDocumentInWorkspace = vi.fn();
  const listUserWorkspaces = vi.fn();
  const renderShell = vi.fn(
    ({
      workspace,
      activeDocument,
    }: {
      workspace: { name: string };
      activeDocument: { title: string };
    }) => (
      <div data-testid="workspace-shell">
        {workspace.name}:{activeDocument.title}
      </div>
    ),
  );
  const notFound = vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  });

  beforeEach(() => {
    vi.clearAllMocks();

    requireUser.mockResolvedValue({
      id: "user-1",
      email: "owner@memora.app",
      user_metadata: {
        display_name: "Memora Owner",
      },
    });
    getWorkspaceForUser.mockResolvedValue({
      id: "workspace-1",
      name: "Memora",
      type: "team",
    });
    listWorkspaceDocuments.mockResolvedValue([
      {
        id: "document-1",
        title: "Welcome",
        icon: null,
        cover_image_path: null,
        parent_id: null,
      },
    ]);
    getDocumentInWorkspace.mockResolvedValue({
      id: "document-1",
      title: "Welcome",
      icon: null,
      cover_image_path: null,
      parent_id: null,
    });
    listUserWorkspaces.mockResolvedValue([
      {
        id: "workspace-1",
        name: "Memora",
        type: "team",
        role: "owner",
      },
    ]);
  });

  it("loads workspace data and renders the workspace shell for the active note route", async () => {
    const ui = await renderNotePage(
      {
        workspaceId: "workspace-1",
        documentId: "document-1",
      },
      {
        requireUser,
        getWorkspaceForUser,
        listWorkspaceDocuments,
        getDocumentInWorkspace,
        listUserWorkspaces,
        notFound,
        renderShell,
      },
    );

    render(ui);

    expect(screen.getByTestId("workspace-shell").textContent).toBe(
      "Memora:Welcome",
    );
    expect(requireUser).toHaveBeenCalledTimes(1);
    expect(getWorkspaceForUser).toHaveBeenCalledWith("workspace-1");
    expect(listWorkspaceDocuments).toHaveBeenCalledWith("workspace-1");
    expect(getDocumentInWorkspace).toHaveBeenCalledWith(
      "workspace-1",
      "document-1",
    );
    expect(listUserWorkspaces).toHaveBeenCalledWith("user-1");
  });

  it("delegates to notFound when the workspace or document cannot be loaded", async () => {
    getDocumentInWorkspace.mockResolvedValue(null);

    await expect(
      renderNotePage(
        {
          workspaceId: "workspace-1",
          documentId: "missing-document",
        },
        {
          requireUser,
          getWorkspaceForUser,
          listWorkspaceDocuments,
          getDocumentInWorkspace,
          listUserWorkspaces,
          notFound,
          renderShell,
        },
      ),
    ).rejects.toThrow("NEXT_NOT_FOUND");

    expect(notFound).toHaveBeenCalledTimes(1);
  });
});
