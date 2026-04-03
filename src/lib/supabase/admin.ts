import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { getServerEnv } from "@/src/lib/env";
import type { Database } from "@/src/types/database";

type MemoraSupabaseClient = SupabaseClient<
  Database,
  "public",
  "public",
  Database["public"]
>;

let adminClient: MemoraSupabaseClient | undefined;

export function createAdminSupabaseClient() {
  if (adminClient) {
    return adminClient;
  }

  const env = getServerEnv();

  adminClient = createClient<Database, "public">(
    env.supabaseUrl,
    env.supabaseServiceRoleKey,
    {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
    },
  ) as MemoraSupabaseClient;

  return adminClient;
}
