import { parseMemoraRoomName } from "@/src/hocuspocus/room-name";
import { getPublicEnv } from "@/src/lib/env";
import type { WorkspaceRole } from "@/src/types/database";
import { createHocuspocusAdminSupabaseClient } from "@/src/hocuspocus/supabase-admin";

export interface RealtimeAuthContext {
  userId: string;
  workspaceId: string;
  documentId: string;
  role: WorkspaceRole;
}

interface RealtimeQueryResult<TData> {
  data: TData | null;
  error: {
    message: string;
  } | null;
}

interface RealtimeQueryBuilder<TData> {
  eq(column: string, value: unknown): RealtimeQueryBuilder<TData>;
  is(column: string, value: unknown): RealtimeQueryBuilder<TData>;
  maybeSingle(): Promise<RealtimeQueryResult<TData>>;
}

interface RealtimeAuthClient {
  auth: {
    getClaims(token: string): Promise<{
      data: {
        claims?: {
          sub?: string;
        };
      } | null;
      error: {
        message: string;
      } | null;
    }>;
  };
  from(table: "workspace_members" | "documents"): {
    select(columns: string): RealtimeQueryBuilder<{
      id?: string;
      workspace_id?: string;
      role?: WorkspaceRole;
    }>;
  };
}

export async function authenticateRealtimeConnection(
  token: string,
  documentName: string,
  supabase?: RealtimeAuthClient,
): Promise<RealtimeAuthContext> {
  if (!token.trim()) {
    throw new Error("A Supabase access token is required.");
  }

  const { workspaceId, documentId } = parseMemoraRoomName(documentName);

  if (getPublicEnv().isE2EAuthMockEnabled) {
    let sessionEmail = "";

    try {
      sessionEmail = decodeURIComponent(token).trim().toLowerCase();
    } catch {
      sessionEmail = "";
    }

    if (!sessionEmail) {
      throw new Error("Unable to resolve the mock user session.");
    }

    return {
      userId: sessionEmail,
      workspaceId,
      documentId,
      role: "editor",
    };
  }

  const adminClient =
    supabase ??
    (createHocuspocusAdminSupabaseClient() as unknown as RealtimeAuthClient);
  const claimsResponse = await adminClient.auth.getClaims(token);

  if (claimsResponse.error) {
    throw new Error("Unable to verify the Supabase access token.");
  }

  const userId = claimsResponse.data?.claims?.sub;

  if (typeof userId !== "string" || !userId.length) {
    throw new Error("Supabase access token is missing a subject claim.");
  }

  const membershipResponse = await adminClient
    .from("workspace_members")
    .select("role")
    .eq("workspace_id", workspaceId)
    .eq("user_id", userId)
    .maybeSingle();

  if (membershipResponse.error) {
    throw new Error("Unable to verify workspace membership.");
  }

  if (!membershipResponse.data?.role) {
    throw new Error("You do not have access to this workspace.");
  }

  const documentResponse = await adminClient
    .from("documents")
    .select("id, workspace_id")
    .eq("id", documentId)
    .eq("workspace_id", workspaceId)
    .is("archived_at", null)
    .maybeSingle();

  if (documentResponse.error) {
    throw new Error("Unable to verify document access.");
  }

  if (!documentResponse.data?.id) {
    throw new Error("Document not found in this workspace.");
  }

  return {
    userId,
    workspaceId,
    documentId,
    role: membershipResponse.data.role,
  };
}
