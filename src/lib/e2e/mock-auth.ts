import "server-only";

import { createHash } from "node:crypto";

import type { User } from "@supabase/supabase-js";

import type {
  DocumentRow,
  WorkspaceMemberRow,
  WorkspaceRow,
} from "@/src/types/database";

export const MEMORA_E2E_SESSION_COOKIE = "memora-e2e-session";

interface MockAccount {
  user: User;
  password: string | null;
  provider: "email" | "google" | "magic_link";
}

interface MockBootstrapState {
  workspace: WorkspaceRow;
  membership: WorkspaceMemberRow;
  documents: DocumentRow[];
}

interface MockAuthState {
  accountsByEmail: Map<string, MockAccount>;
  accountsById: Map<string, MockAccount>;
  bootstrapByUserId: Map<string, MockBootstrapState>;
}

function getMockAuthState(): MockAuthState {
  const globalScope = globalThis as typeof globalThis & {
    __memoraE2EAuthState?: MockAuthState;
  };

  if (!globalScope.__memoraE2EAuthState) {
    globalScope.__memoraE2EAuthState = {
      accountsByEmail: new Map(),
      accountsById: new Map(),
      bootstrapByUserId: new Map(),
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

function buildMockBootstrapState(user: User): MockBootstrapState {
  const now = new Date().toISOString();
  const workspaceId = hashToUuid(`workspace:${user.id}`);
  const documentId = hashToUuid(`document:${user.id}:starter`);
  const workspace: WorkspaceRow = {
    id: workspaceId,
    type: "personal",
    name: "Personal Workspace",
    slug: null,
    created_by: user.id,
    created_at: now,
    updated_at: now,
  };
  const membership: WorkspaceMemberRow = {
    id: hashToUuid(`membership:${workspaceId}:${user.id}`),
    workspace_id: workspaceId,
    user_id: user.id,
    role: "owner",
    joined_at: now,
  };
  const documents: DocumentRow[] = [
    {
      id: documentId,
      workspace_id: workspaceId,
      parent_id: null,
      position: 0,
      title: `${getDisplayName(user.email ?? "there@memora.app")}'s First Note`,
      icon: null,
      cover_image_path: null,
      created_by: user.id,
      updated_by: user.id,
      archived_at: null,
      created_at: now,
      updated_at: now,
    },
  ];

  return {
    workspace,
    membership,
    documents,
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
  const existing = state.bootstrapByUserId.get(user.id);

  if (existing) {
    return {
      workspaceId: existing.workspace.id,
      documentId: existing.documents[0]!.id,
    };
  }

  const bootstrap = buildMockBootstrapState(user);
  state.bootstrapByUserId.set(user.id, bootstrap);

  return {
    workspaceId: bootstrap.workspace.id,
    documentId: bootstrap.documents[0]!.id,
  };
}

export function getMockWorkspaceForUser(userId: string, workspaceId: string) {
  const bootstrap = getMockAuthState().bootstrapByUserId.get(userId);

  if (!bootstrap || bootstrap.workspace.id !== workspaceId) {
    return null;
  }

  return bootstrap.workspace;
}

export function getMockPersonalWorkspaceForUser(userId: string) {
  return getMockAuthState().bootstrapByUserId.get(userId)?.workspace ?? null;
}

export function getMockWorkspaceLandingDocumentId(
  userId: string,
  workspaceId: string,
) {
  const bootstrap = getMockAuthState().bootstrapByUserId.get(userId);

  if (!bootstrap || bootstrap.workspace.id !== workspaceId) {
    return null;
  }

  return bootstrap.documents.find((document) => !document.parent_id)?.id ?? null;
}

export function listMockUserWorkspaces(userId: string) {
  const bootstrap = getMockAuthState().bootstrapByUserId.get(userId);

  if (!bootstrap) {
    return [];
  }

  return [
    {
      id: bootstrap.workspace.id,
      name: bootstrap.workspace.name,
      type: bootstrap.workspace.type,
      role: bootstrap.membership.role,
    },
  ];
}

export function listMockWorkspaceDocuments(userId: string, workspaceId: string) {
  const bootstrap = getMockAuthState().bootstrapByUserId.get(userId);

  if (!bootstrap || bootstrap.workspace.id !== workspaceId) {
    return [];
  }

  return bootstrap.documents.filter((document) => !document.archived_at);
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
