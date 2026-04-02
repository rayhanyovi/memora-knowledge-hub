import { parseMemoraRoomName } from "@/src/hocuspocus/room-name";
import { createAdminSupabaseClient } from "@/src/lib/supabase/admin";

export interface RealtimeAuthContext {
  userId: string;
  workspaceId: string;
  documentId: string;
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
}

export async function authenticateRealtimeConnection(
  token: string,
  documentName: string,
  supabase: RealtimeAuthClient = createAdminSupabaseClient(),
): Promise<RealtimeAuthContext> {
  if (!token.trim()) {
    throw new Error("A Supabase access token is required.");
  }

  const { workspaceId, documentId } = parseMemoraRoomName(documentName);
  const claimsResponse = await supabase.auth.getClaims(token);

  if (claimsResponse.error) {
    throw new Error("Unable to verify the Supabase access token.");
  }

  const userId = claimsResponse.data?.claims?.sub;

  if (typeof userId !== "string" || !userId.length) {
    throw new Error("Supabase access token is missing a subject claim.");
  }

  return {
    userId,
    workspaceId,
    documentId,
  };
}
