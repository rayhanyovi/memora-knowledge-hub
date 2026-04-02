import { parseMemoraRoomName } from "@/src/hocuspocus/room-name";
import { createAdminSupabaseClient } from "@/src/lib/supabase/admin";
import type { WorkspaceRole } from "@/src/types/database";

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
  const adminClient =
    supabase ?? (createAdminSupabaseClient() as unknown as RealtimeAuthClient);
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
