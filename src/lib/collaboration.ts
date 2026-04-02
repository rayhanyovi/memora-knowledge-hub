import type { CollaborationUser } from "@blocksmith/editor";

interface CollaborationIdentity {
  id: string;
  email: string | null;
  displayName: string | null;
}

const collaborationPalette = [
  "#2563eb",
  "#0f766e",
  "#7c3aed",
  "#db2777",
  "#ea580c",
  "#0891b2",
  "#65a30d",
  "#c026d3",
];

export function getCollaborationDisplayName(identity: CollaborationIdentity) {
  return (
    identity.displayName?.trim() ||
    identity.email?.split("@")[0]?.trim() ||
    "Memora user"
  );
}

export function getCollaborationColor(userId: string) {
  let hash = 0;

  for (const character of userId) {
    hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  }

  return collaborationPalette[hash % collaborationPalette.length];
}

export function createCollaborationUser(
  identity: CollaborationIdentity,
): CollaborationUser {
  return {
    name: getCollaborationDisplayName(identity),
    color: getCollaborationColor(identity.id),
  };
}
