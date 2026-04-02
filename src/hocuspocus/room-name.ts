const uuidSegment =
  "[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}";
const roomNamePattern = new RegExp(
  `^workspace/(?<workspaceId>${uuidSegment})/document/(?<documentId>${uuidSegment})$`,
  "i",
);

export interface ParsedRoomName {
  workspaceId: string;
  documentId: string;
}

export function parseMemoraRoomName(roomName: string): ParsedRoomName {
  const match = roomNamePattern.exec(roomName);

  if (!match?.groups?.workspaceId || !match.groups.documentId) {
    throw new Error(
      "Room name must match workspace/{workspaceId}/document/{documentId}.",
    );
  }

  return {
    workspaceId: match.groups.workspaceId.toLowerCase(),
    documentId: match.groups.documentId.toLowerCase(),
  };
}
