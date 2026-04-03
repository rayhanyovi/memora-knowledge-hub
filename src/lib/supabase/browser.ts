"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

import { getPublicEnv } from "@/src/lib/env";
import type { Database } from "@/src/types/database";

type MemoraSupabaseClient = SupabaseClient<
  Database,
  "public",
  "public",
  Database["public"]
>;

let browserClient: MemoraSupabaseClient | undefined;

export function createBrowserSupabaseClient() {
  if (browserClient) {
    return browserClient;
  }

  const env = getPublicEnv();

  browserClient = createBrowserClient<Database, "public">(
    env.supabaseUrl,
    env.supabaseAnonKey,
  ) as MemoraSupabaseClient;

  return browserClient;
}
