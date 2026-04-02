import {
  createCollaborationUser,
  getCollaborationColor,
  getCollaborationDisplayName,
} from "@/src/lib/collaboration";

describe("collaboration helpers", () => {
  it("prefers display name over email", () => {
    expect(
      getCollaborationDisplayName({
        id: "user-1",
        displayName: "Rayhan",
        email: "rayhan@memora.app",
      }),
    ).toBe("Rayhan");
  });

  it("falls back to the email prefix when display name is missing", () => {
    expect(
      getCollaborationDisplayName({
        id: "user-1",
        displayName: null,
        email: "rayhan@memora.app",
      }),
    ).toBe("rayhan");
  });

  it("derives a stable color from the user id", () => {
    expect(getCollaborationColor("user-1")).toBe(
      getCollaborationColor("user-1"),
    );
  });

  it("creates a Blocksmith collaboration user payload", () => {
    expect(
      createCollaborationUser({
        id: "user-1",
        displayName: "Rayhan",
        email: "rayhan@memora.app",
      }),
    ).toEqual({
      name: "Rayhan",
      color: getCollaborationColor("user-1"),
    });
  });
});
