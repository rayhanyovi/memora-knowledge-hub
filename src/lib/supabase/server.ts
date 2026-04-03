import "server-only";

import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

import { getPublicEnv } from "@/src/lib/env";
import type { Database } from "@/src/types/database";

type MemoraSupabaseClient = SupabaseClient<
  Database,
  "public",
  "public",
  Database["public"]
>;

export async function createServerSupabaseClient(): Promise<MemoraSupabaseClient> {
  const cookieStore = await cookies();
  const env = getPublicEnv();

  return createServerClient<Database, "public">(
    env.supabaseUrl,
    env.supabaseAnonKey,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, options);
            });
          } catch {
            // Server Component reads cannot always mutate cookies. Server Actions
            // still handle session writes correctly.
          }
        },
      },
    },
  ) as MemoraSupabaseClient;
}
