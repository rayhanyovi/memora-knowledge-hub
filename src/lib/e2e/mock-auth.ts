import "server-only";

import { createHash, randomUUID } from "node:crypto";

import type { User } from "@supabase/supabase-js";

import type {
  DocumentRow,
  WorkspaceInviteRole,
  WorkspaceInviteRow,
  WorkspaceMemberRow,
  WorkspaceRole,
  WorkspaceRow,
} from "@/src/types/database";
import {
  canArchiveDocumentSubtree,
  collectDocumentSubtreeIds,
  placeDocumentInSiblingOrder,
  reorderSiblingDocumentPositions,
  validateDocumentMove,
} from "@/src/lib/document-tree";

export const MEMORA_E2E_SESSION_COOKIE = "memora-e2e-session";

interface MockAccount {
  user: User;
  password: string | null;
  provider: "email" | "google" | "magic_link";
}

interface MockWorkspaceInvite extends WorkspaceInviteRow {
  rawToken: string;
}

interface MockAuthState {
  accountsByEmail: Map<string, MockAccount>;
  accountsById: Map<string, MockAccount>;
  workspacesById: Map<string, WorkspaceRow>;
  personalWorkspaceIdByUserId: Map<string, string>;
  membershipsByWorkspaceId: Map<string, WorkspaceMemberRow[]>;
  documentsByWorkspaceId: Map<string, DocumentRow[]>;
  invitesById: Map<string, MockWorkspaceInvite>;
  inviteIdsByTokenHash: Map<string, string>;
}

function getMockAuthState(): MockAuthState {
  const globalScope = globalThis as typeof globalThis & {
    __memoraE2EAuthState?: MockAuthState;
  };

  if (!globalScope.__memoraE2EAuthState) {
    globalScope.__memoraE2EAuthState = {
      accountsByEmail: new Map(),
      accountsById: new Map(),
      workspacesById: new Map(),
      personalWorkspaceIdByUserId: new Map(),
      membershipsByWorkspaceId: new Map(),
      documentsByWorkspaceId: new Map(),
      invitesById: new Map(),
      inviteIdsByTokenHash: new Map(),
    };
  }

  return globalScope.__memoraE2EAuthState;
}

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function hashToUuid(input: string) {
  const hash = createHash("sha256").update(input).digest("hex");

  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-${hash.slice(
    12,
    16,
  )}-${hash.slice(16, 20)}-${hash.slice(20, 32)}`;
}

function hashInviteToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function titleCase(segment: string) {
  if (!segment.length) {
    return "Memora User";
  }

  return segment
    .split(/[^a-z0-9]+/i)
    .filter(Boolean)
    .map((part) => part[0]!.toUpperCase() + part.slice(1))
    .join(" ");
}

function getDisplayName(email: string) {
  return titleCase(normalizeEmail(email).split("@")[0] ?? "memora user");
}

function buildMockUser(
  email: string,
  provider: MockAccount["provider"],
): User {
  const normalizedEmail = normalizeEmail(email);
  const now = new Date().toISOString();
  const displayName = getDisplayName(normalizedEmail);

  return {
    id: hashToUuid(`user:${normalizedEmail}`),
    aud: "authenticated",
    role: "authenticated",
    email: normalizedEmail,
    email_confirmed_at: now,
    phone: "",
    confirmed_at: now,
    last_sign_in_at: now,
    app_metadata: {
      provider,
      providers: [provider],
    },
    user_metadata: {
      display_name: displayName,
      full_name: displayName,
    },
    identities: [],
    factors: [],
    created_at: now,
    updated_at: now,
    is_anonymous: false,
  } as User;
}

function getWorkspaceMembershipFromState(
  state: MockAuthState,
  workspaceId: string,
  userId: string,
) {
  const memberships = state.membershipsByWorkspaceId.get(workspaceId) ?? [];

  return memberships.find((membership) => membership.user_id === userId) ?? null;
}

function getWorkspaceDocumentsFromState(state: MockAuthState, workspaceId: string) {
  return state.documentsByWorkspaceId.get(workspaceId) ?? [];
}

function findMockDocumentLocation(documentId: string) {
  const state = getMockAuthState();

  for (const [workspaceId, documents] of state.documentsByWorkspaceId.entries()) {
    const index = documents.findIndex((document) => document.id === documentId);

    if (index >= 0) {
      return {
        workspaceId,
        index,
        document: documents[index]!,
      };
    }
  }

  return null;
}

function sortDocuments(documents: DocumentRow[]) {
  return [...documents].sort((left, right) => {
    if (left.position !== right.position) {
      return left.position - right.position;
    }

    if (left.created_at !== right.created_at) {
      return left.created_at.localeCompare(right.created_at);
    }

    return left.updated_at.localeCompare(right.updated_at);
  });
}

function createMockDocument(
  workspaceId: string,
  createdBy: string,
  title: string,
  parentId: string | null = null,
  position = 0,
): DocumentRow {
  const now = new Date().toISOString();

  return {
    id: randomUUID(),
    workspace_id: workspaceId,
    parent_id: parentId,
    position,
    title,
    icon: null,
    cover_image_path: null,
    created_by: createdBy,
    updated_by: createdBy,
    archived_at: null,
    created_at: now,
    updated_at: now,
  };
}

function normalizeSiblingPositions(
  state: MockAuthState,
  workspaceId: string,
  parentId: string | null,
) {
  const documents = getWorkspaceDocumentsFromState(state, workspaceId);
  const siblings = sortDocuments(
    documents.filter(
      (document) => !document.archived_at && document.parent_id === parentId,
    ),
  );

  siblings.forEach((sibling, index) => {
    const location = documents.findIndex((document) => document.id === sibling.id);

    if (location < 0) {
      return;
    }

    documents[location] = {
      ...documents[location]!,
      position: index,
    };
  });

  state.documentsByWorkspaceId.set(workspaceId, documents);
}

function createMockWorkspaceRecord(
  user: User,
  type: "personal" | "team",
  name: string,
) {
  const now = new Date().toISOString();

  return {
    id: randomUUID(),
    type,
    name,
    slug: null,
    created_by: user.id,
    created_at: now,
    updated_at: now,
  } satisfies WorkspaceRow;
}

function insertWorkspaceMembership(
  state: MockAuthState,
  workspaceId: string,
  userId: string,
  role: WorkspaceRole,
) {
  const memberships = state.membershipsByWorkspaceId.get(workspaceId) ?? [];
  const existingIndex = memberships.findIndex(
    (membership) => membership.user_id === userId,
  );
  const membership: WorkspaceMemberRow = {
    id: existingIndex >= 0 ? memberships[existingIndex]!.id : randomUUID(),
    workspace_id: workspaceId,
    user_id: userId,
    role,
    joined_at:
      existingIndex >= 0
        ? memberships[existingIndex]!.joined_at
        : new Date().toISOString(),
  };

  if (existingIndex >= 0) {
    memberships[existingIndex] = membership;
  } else {
    memberships.push(membership);
  }

  state.membershipsByWorkspaceId.set(workspaceId, memberships);

  return membership;
}

function createWorkspaceWithStarterDocument(
  user: User,
  type: "personal" | "team",
  name: string,
  starterTitle: string,
) {
  const state = getMockAuthState();
  const workspace = createMockWorkspaceRecord(user, type, name);
  const membership = insertWorkspaceMembership(state, workspace.id, user.id, "owner");
  const starterDocument = createMockDocument(workspace.id, user.id, starterTitle);

  state.workspacesById.set(workspace.id, workspace);
  state.documentsByWorkspaceId.set(workspace.id, [starterDocument]);

  if (type === "personal") {
    state.personalWorkspaceIdByUserId.set(user.id, workspace.id);
  }

  return {
    workspace,
    membership,
    starterDocument,
  };
}

function getInviteByTokenHash(tokenHash: string) {
  const state = getMockAuthState();
  const inviteId = state.inviteIdsByTokenHash.get(tokenHash);

  if (!inviteId) {
    return null;
  }

  return state.invitesById.get(inviteId) ?? null;
}

function buildInviteDetails(invite: MockWorkspaceInvite) {
  const workspace = getMockAuthState().workspacesById.get(invite.workspace_id);

  if (!workspace) {
    return null;
  }

  return {
    id: invite.id,
    workspaceId: invite.workspace_id,
    workspaceName: workspace.name,
    workspaceType: workspace.type,
    email: invite.email,
    role: invite.role,
    expiresAt: invite.expires_at,
    acceptedAt: invite.accepted_at,
  };
}

export function buildMockSessionCookieValue(email: string) {
  return encodeURIComponent(normalizeEmail(email));
}

export function readMockSessionCookieValue(value: string | undefined | null) {
  if (!value) {
    return null;
  }

  try {
    return normalizeEmail(decodeURIComponent(value));
  } catch {
    return null;
  }
}

export function getMockUserByEmail(email: string) {
  return getMockAuthState().accountsByEmail.get(normalizeEmail(email))?.user ?? null;
}

export function getMockUserById(userId: string) {
  return getMockAuthState().accountsById.get(userId)?.user ?? null;
}

export function provisionMockUser(
  email: string,
  provider: MockAccount["provider"],
): User {
  const normalizedEmail = normalizeEmail(email);
  const state = getMockAuthState();
  const existing = state.accountsByEmail.get(normalizedEmail);

  if (existing) {
    return existing.user;
  }

  const user = buildMockUser(normalizedEmail, provider);
  const account: MockAccount = {
    user,
    password: null,
    provider,
  };

  state.accountsByEmail.set(normalizedEmail, account);
  state.accountsById.set(user.id, account);

  return user;
}

export function registerMockEmailUser(email: string, password: string) {
  const normalizedEmail = normalizeEmail(email);
  const state = getMockAuthState();
  const existing = state.accountsByEmail.get(normalizedEmail);

  if (existing?.password) {
    return {
      error: "A Memora account with this email already exists.",
      user: null,
    };
  }

  const user = existing?.user ?? buildMockUser(normalizedEmail, "email");
  const account: MockAccount = {
    user,
    password,
    provider: "email",
  };

  state.accountsByEmail.set(normalizedEmail, account);
  state.accountsById.set(user.id, account);

  return {
    error: null,
    user,
  };
}

export function authenticateMockEmailUser(email: string, password: string) {
  const normalizedEmail = normalizeEmail(email);
  const account = getMockAuthState().accountsByEmail.get(normalizedEmail);

  if (!account?.password || account.password !== password) {
    return {
      error: "Invalid login credentials.",
      user: null,
    };
  }

  return {
    error: null,
    user: account.user,
  };
}

export function ensureMockUserBootstrap(user: User) {
  const state = getMockAuthState();
  const existingWorkspaceId = state.personalWorkspaceIdByUserId.get(user.id);

  if (existingWorkspaceId) {
    const landingDocumentId = listMockWorkspaceDocuments(
      user.id,
      existingWorkspaceId,
    ).find((document) => document.parent_id === null)?.id;

    if (landingDocumentId) {
      return {
        workspaceId: existingWorkspaceId,
        documentId: landingDocumentId,
      };
    }
  }

  const { workspace, starterDocument } = createWorkspaceWithStarterDocument(
    user,
    "personal",
    "Personal Workspace",
    `${getDisplayName(user.email ?? "there@memora.app")}'s First Note`,
  );

  return {
    workspaceId: workspace.id,
    documentId: starterDocument.id,
  };
}

export function createMockTeamWorkspace(user: User, name: string) {
  const { workspace, starterDocument } = createWorkspaceWithStarterDocument(
    user,
    "team",
    name.trim(),
    `${name.trim()} Home`,
  );

  return {
    workspaceId: workspace.id,
    documentId: starterDocument.id,
  };
}

export function createMockWorkspaceDocument(
  workspaceId: string,
  userId: string,
  parentId: string | null,
) {
  const state = getMockAuthState();
  const documents = getWorkspaceDocumentsFromState(state, workspaceId);
  const nextPosition = documents.filter(
    (document) =>
      !document.archived_at && document.parent_id === parentId,
  ).length;
  const document = createMockDocument(
    workspaceId,
    userId,
    "Untitled",
    parentId,
    nextPosition,
  );

  documents.push(document);
  state.documentsByWorkspaceId.set(workspaceId, documents);

  return document;
}

export function renameMockWorkspaceDocument(
  documentId: string,
  userId: string,
  title: string,
) {
  const location = findMockDocumentLocation(documentId);

  if (!location) {
    return null;
  }

  const state = getMockAuthState();
  const documents = getWorkspaceDocumentsFromState(state, location.workspaceId);
  documents[location.index] = {
    ...location.document,
    title,
    updated_by: userId,
    updated_at: new Date().toISOString(),
  };
  state.documentsByWorkspaceId.set(location.workspaceId, documents);

  return documents[location.index]!;
}

export function updateMockWorkspaceDocumentIcon(
  documentId: string,
  userId: string,
  icon: string | null,
) {
  const location = findMockDocumentLocation(documentId);

  if (!location) {
    return null;
  }

  const state = getMockAuthState();
  const documents = getWorkspaceDocumentsFromState(state, location.workspaceId);
  documents[location.index] = {
    ...location.document,
    icon,
    updated_by: userId,
    updated_at: new Date().toISOString(),
  };
  state.documentsByWorkspaceId.set(location.workspaceId, documents);

  return documents[location.index]!;
}

export function updateMockWorkspaceDocumentCover(
  documentId: string,
  userId: string,
  coverImagePath: string | null,
) {
  const location = findMockDocumentLocation(documentId);

  if (!location) {
    return null;
  }

  const state = getMockAuthState();
  const documents = getWorkspaceDocumentsFromState(state, location.workspaceId);
  documents[location.index] = {
    ...location.document,
    cover_image_path: coverImagePath,
    updated_by: userId,
    updated_at: new Date().toISOString(),
  };
  state.documentsByWorkspaceId.set(location.workspaceId, documents);

  return documents[location.index]!;
}

export function reorderMockWorkspaceDocument(
  documentId: string,
  direction: "up" | "down",
  userId: string,
) {
  const location = findMockDocumentLocation(documentId);

  if (!location || location.document.archived_at) {
    return null;
  }

  const state = getMockAuthState();
  const documents = getWorkspaceDocumentsFromState(state, location.workspaceId);
  const siblings = sortDocuments(
    documents.filter(
      (document) =>
        !document.archived_at &&
        document.parent_id === location.document.parent_id,
    ),
  );
  const reordered = reorderSiblingDocumentPositions(
    siblings.map((sibling) => ({
      id: sibling.id,
      parent_id: sibling.parent_id,
      position: sibling.position,
      created_at: sibling.created_at,
      updated_at: sibling.updated_at,
    })),
    documentId,
    direction,
  );
  const now = new Date().toISOString();

  for (const sibling of reordered) {
    const siblingIndex = documents.findIndex((document) => document.id === sibling.id);

    if (siblingIndex < 0) {
      continue;
    }

    documents[siblingIndex] = {
      ...documents[siblingIndex]!,
      position: sibling.position,
      updated_by: userId,
      updated_at: now,
    };
  }

  state.documentsByWorkspaceId.set(location.workspaceId, documents);

  return location.workspaceId;
}

export function moveMockWorkspaceDocument(
  documentId: string,
  userId: string,
  nextParentId: string | null,
) {
  const location = findMockDocumentLocation(documentId);

  if (!location || location.document.archived_at) {
    return {
      error: "Document not found.",
    };
  }

  if (nextParentId === documentId) {
    return {
      error: "A note cannot become its own parent.",
    };
  }

  if (location.document.parent_id === nextParentId) {
    return {
      error: null,
      workspaceId: location.workspaceId,
    };
  }

  const state = getMockAuthState();
  const documents = getWorkspaceDocumentsFromState(state, location.workspaceId);
  const activeDocuments = documents.filter((document) => !document.archived_at);
  const moveValidationError = validateDocumentMove(
    activeDocuments.map((document) => ({
      id: document.id,
      parent_id: document.parent_id,
    })),
    documentId,
    nextParentId,
  );

  if (moveValidationError) {
    return {
      error: moveValidationError,
    };
  }

  const nextPosition = activeDocuments.filter(
    (document) =>
      document.id !== documentId && document.parent_id === nextParentId,
  ).length;
  const now = new Date().toISOString();
  documents[location.index] = {
    ...location.document,
    parent_id: nextParentId,
    position: nextPosition,
    updated_by: userId,
    updated_at: now,
  };
  state.documentsByWorkspaceId.set(location.workspaceId, documents);
  normalizeSiblingPositions(state, location.workspaceId, location.document.parent_id);
  normalizeSiblingPositions(state, location.workspaceId, nextParentId);

  return {
    error: null,
    workspaceId: location.workspaceId,
  };
}

export function placeMockWorkspaceDocument(
  documentId: string,
  userId: string,
  targetParentId: string | null,
  targetIndex: number,
) {
  const location = findMockDocumentLocation(documentId);

  if (!location || location.document.archived_at) {
    return {
      error: "Document not found.",
    };
  }

  const state = getMockAuthState();
  const documents = getWorkspaceDocumentsFromState(state, location.workspaceId);
  const activeDocuments = documents.filter((document) => !document.archived_at);
  const moveValidationError = validateDocumentMove(
    activeDocuments.map((document) => ({
      id: document.id,
      parent_id: document.parent_id,
    })),
    documentId,
    targetParentId,
  );

  if (moveValidationError) {
    return {
      error: moveValidationError,
    };
  }

  const sourceParentId = location.document.parent_id;
  const now = new Date().toISOString();
  documents[location.index] = {
    ...location.document,
    parent_id: targetParentId,
    updated_by: userId,
    updated_at: now,
  };

  const targetSiblings = sortDocuments(
    documents.filter(
      (document) =>
        !document.archived_at && document.parent_id === targetParentId,
    ),
  );
  const reordered = placeDocumentInSiblingOrder(
    targetSiblings.map((sibling) => ({
      id: sibling.id,
      parent_id: sibling.parent_id,
      position: sibling.position,
      created_at: sibling.created_at,
      updated_at: sibling.updated_at,
    })),
    documentId,
    targetIndex,
  );

  for (const sibling of reordered) {
    const siblingIndex = documents.findIndex((document) => document.id === sibling.id);

    if (siblingIndex < 0) {
      continue;
    }

    documents[siblingIndex] = {
      ...documents[siblingIndex]!,
      position: sibling.position,
      parent_id: sibling.parent_id,
      updated_by: userId,
      updated_at: now,
    };
  }

  state.documentsByWorkspaceId.set(location.workspaceId, documents);
  normalizeSiblingPositions(state, location.workspaceId, sourceParentId);
  normalizeSiblingPositions(state, location.workspaceId, targetParentId);

  return {
    error: null,
    workspaceId: location.workspaceId,
  };
}

export function archiveMockWorkspaceDocument(documentId: string, userId: string) {
  const location = findMockDocumentLocation(documentId);

  if (!location || location.document.archived_at) {
    return {
      error: "Document not found.",
    };
  }

  const state = getMockAuthState();
  const documents = getWorkspaceDocumentsFromState(state, location.workspaceId);
  const activeDocuments = documents.filter((document) => !document.archived_at);
  const idsToArchive = collectDocumentSubtreeIds(
    activeDocuments.map((document) => ({
      id: document.id,
      parent_id: document.parent_id,
    })),
    documentId,
  );

  if (!canArchiveDocumentSubtree(activeDocuments.length, idsToArchive.size)) {
    return {
      error:
        "Archive is blocked because the workspace must keep at least one active note.",
    };
  }

  const archivedAt = new Date().toISOString();

  for (let index = 0; index < documents.length; index += 1) {
    if (!idsToArchive.has(documents[index]!.id)) {
      continue;
    }

    documents[index] = {
      ...documents[index]!,
      archived_at: archivedAt,
      updated_by: userId,
      updated_at: archivedAt,
    };
  }

  state.documentsByWorkspaceId.set(location.workspaceId, documents);
  normalizeSiblingPositions(state, location.workspaceId, location.document.parent_id);

  const redirectDocumentId = getMockWorkspaceLandingDocumentId(
    userId,
    location.workspaceId,
  );

  if (!redirectDocumentId) {
    return {
      error: "Unable to resolve the next active note after archiving.",
    };
  }

  return {
    error: null,
    redirectTo: `/app/${location.workspaceId}/notes/${redirectDocumentId}`,
    workspaceId: location.workspaceId,
  };
}

export function getMockWorkspaceMembership(workspaceId: string, userId: string) {
  return getWorkspaceMembershipFromState(getMockAuthState(), workspaceId, userId);
}

export function addMockWorkspaceMembership(
  workspaceId: string,
  userId: string,
  role: WorkspaceRole,
) {
  return insertWorkspaceMembership(getMockAuthState(), workspaceId, userId, role);
}

export function getMockWorkspaceForUser(userId: string, workspaceId: string) {
  const state = getMockAuthState();

  if (!getWorkspaceMembershipFromState(state, workspaceId, userId)) {
    return null;
  }

  return state.workspacesById.get(workspaceId) ?? null;
}

export function getMockPersonalWorkspaceForUser(userId: string) {
  const workspaceId = getMockAuthState().personalWorkspaceIdByUserId.get(userId);

  if (!workspaceId) {
    return null;
  }

  return getMockAuthState().workspacesById.get(workspaceId) ?? null;
}

export function listMockUserWorkspaces(userId: string) {
  const state = getMockAuthState();
  const items = [...state.membershipsByWorkspaceId.entries()]
    .map(([workspaceId, memberships]) => {
      const membership = memberships.find((entry) => entry.user_id === userId);
      const workspace = state.workspacesById.get(workspaceId);

      if (!membership || !workspace) {
        return null;
      }

      return {
        id: workspace.id,
        name: workspace.name,
        type: workspace.type,
        role: membership.role,
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  return items.sort((left, right) => {
    if (left.type !== right.type) {
      return left.type === "personal" ? -1 : 1;
    }

    return left.name.localeCompare(right.name);
  });
}

export function listMockWorkspaceDocuments(userId: string, workspaceId: string) {
  const state = getMockAuthState();

  if (!getWorkspaceMembershipFromState(state, workspaceId, userId)) {
    return [];
  }

  return sortDocuments(
    getWorkspaceDocumentsFromState(state, workspaceId).filter(
      (document) => !document.archived_at,
    ),
  );
}

export function getMockWorkspaceLandingDocumentId(
  userId: string,
  workspaceId: string,
) {
  const documents = listMockWorkspaceDocuments(userId, workspaceId);
  const rootDocument = documents.find((document) => document.parent_id === null);

  return rootDocument?.id ?? documents[0]?.id ?? null;
}

export function getMockDocumentInWorkspace(
  userId: string,
  workspaceId: string,
  documentId: string,
) {
  return (
    listMockWorkspaceDocuments(userId, workspaceId).find(
      (document) => document.id === documentId,
    ) ?? null
  );
}

export function getMockDocumentForUser(userId: string, documentId: string) {
  const workspaces = listMockUserWorkspaces(userId);

  for (const workspace of workspaces) {
    const document = getMockDocumentInWorkspace(userId, workspace.id, documentId);

    if (document) {
      return document;
    }
  }

  return null;
}

export function listMockWorkspaceMembers(workspaceId: string) {
  const state = getMockAuthState();
  const memberships = state.membershipsByWorkspaceId.get(workspaceId) ?? [];
  const roleOrder: Record<WorkspaceRole, number> = {
    owner: 0,
    admin: 1,
    editor: 2,
    viewer: 3,
  };

  return memberships
    .map((membership) => {
      const user = state.accountsById.get(membership.user_id)?.user;

      if (!user?.email) {
        return null;
      }

      return {
        userId: membership.user_id,
        email: user.email,
        displayName:
          user.user_metadata?.display_name ?? user.user_metadata?.full_name ?? null,
        avatarUrl: null,
        role: membership.role,
        joinedAt: membership.joined_at,
      };
    })
    .filter((member): member is NonNullable<typeof member> => member !== null)
    .sort((left, right) => {
      if (left.role !== right.role) {
        return roleOrder[left.role] - roleOrder[right.role];
      }

      return left.email.localeCompare(right.email);
    });
}

export function listMockWorkspaceInvites(workspaceId: string) {
  return [...getMockAuthState().invitesById.values()]
    .filter(
      (invite) =>
        invite.workspace_id === workspaceId &&
        !invite.accepted_at &&
        invite.expires_at > new Date().toISOString(),
    )
    .sort((left, right) => right.created_at.localeCompare(left.created_at))
    .map((invite) => ({
      id: invite.id,
      email: invite.email,
      role: invite.role,
      expiresAt: invite.expires_at,
      createdAt: invite.created_at,
    }));
}

export function createMockWorkspaceInvite(input: {
  workspaceId: string;
  invitedBy: string;
  email: string;
  role: WorkspaceInviteRole;
  appUrl: string;
}) {
  const state = getMockAuthState();
  const normalizedEmail = normalizeEmail(input.email);
  const now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  const pendingInvite = [...state.invitesById.values()].find(
    (invite) =>
      invite.workspace_id === input.workspaceId &&
      invite.email === normalizedEmail &&
      !invite.accepted_at,
  );
  const rawToken = randomUUID().replace(/-/g, "");
  const tokenHash = hashInviteToken(rawToken);
  const invite: MockWorkspaceInvite = {
    id: pendingInvite?.id ?? randomUUID(),
    workspace_id: input.workspaceId,
    email: normalizedEmail,
    role: input.role,
    token_hash: tokenHash,
    invited_by: input.invitedBy,
    expires_at: expiresAt,
    accepted_at: null,
    created_at: pendingInvite?.created_at ?? now,
    rawToken,
  };

  if (pendingInvite) {
    state.inviteIdsByTokenHash.delete(pendingInvite.token_hash);
  }

  state.invitesById.set(invite.id, invite);
  state.inviteIdsByTokenHash.set(invite.token_hash, invite.id);

  return {
    inviteUrl: new URL(`/invite/${rawToken}`, input.appUrl).toString(),
  };
}

export function getMockWorkspaceInviteByToken(token: string) {
  const invite = getInviteByTokenHash(hashInviteToken(token));

  if (!invite) {
    return null;
  }

  return buildInviteDetails(invite);
}

export function consumeMockWorkspaceInvite(inviteId: string) {
  const state = getMockAuthState();
  const invite = state.invitesById.get(inviteId);

  if (!invite || invite.accepted_at) {
    return null;
  }

  const consumedInvite: MockWorkspaceInvite = {
    ...invite,
    accepted_at: new Date().toISOString(),
  };

  state.invitesById.set(inviteId, consumedInvite);

  return consumedInvite;
}
