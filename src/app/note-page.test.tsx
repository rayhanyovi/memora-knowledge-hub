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

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-key";
    process.env.NEXT_PUBLIC_MEMORA_HOCUSPOCUS_URL = "ws://127.0.0.1:1234";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-key";
    process.env.APP_URL = "http://localhost:3000";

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

  it("renders a fallback state when the workspace has no active notes to open", async () => {
    getDocumentInWorkspace.mockResolvedValue(null);
    listWorkspaceDocuments.mockResolvedValue([]);

    const ui = await renderNotePage(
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
        renderShell,
      },
    );

    render(ui);

    expect(screen.getByText("No active note to open").textContent).toBe(
      "No active note to open",
    );
  });

  it("renders a fallback state when the workspace cannot be loaded", async () => {
    getWorkspaceForUser.mockResolvedValue(null);

    const ui = await renderNotePage(
      {
        workspaceId: "missing-workspace",
        documentId: "document-1",
      },
      {
        requireUser,
        getWorkspaceForUser,
        listWorkspaceDocuments,
        getDocumentInWorkspace,
        listUserWorkspaces,
        renderShell,
      },
    );

    render(ui);

    expect(screen.getByText("Workspace not found").textContent).toBe(
      "Workspace not found",
    );
  });
});
