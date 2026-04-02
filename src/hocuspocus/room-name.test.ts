import { parseMemoraRoomName } from "@/src/hocuspocus/room-name";

describe("parseMemoraRoomName", () => {
  it("extracts workspace and document ids from a valid room name", () => {
    expect(
      parseMemoraRoomName(
        "workspace/5c480e9b-c7a7-4d09-af2e-b8993cc1db6d/document/1f3afaf2-e8f0-43d0-85d8-c80d8d0d79f0",
      ),
    ).toEqual({
      workspaceId: "5c480e9b-c7a7-4d09-af2e-b8993cc1db6d",
      documentId: "1f3afaf2-e8f0-43d0-85d8-c80d8d0d79f0",
    });
  });

  it("normalizes uppercase UUID input", () => {
    expect(
      parseMemoraRoomName(
        "workspace/5C480E9B-C7A7-4D09-AF2E-B8993CC1DB6D/document/1F3AFAF2-E8F0-43D0-85D8-C80D8D0D79F0",
      ),
    ).toEqual({
      workspaceId: "5c480e9b-c7a7-4d09-af2e-b8993cc1db6d",
      documentId: "1f3afaf2-e8f0-43d0-85d8-c80d8d0d79f0",
    });
  });

  it("rejects room names outside the Memora route contract", () => {
    expect(() => parseMemoraRoomName("document/123")).toThrow(
      "Room name must match workspace/{workspaceId}/document/{documentId}.",
    );
  });
});
