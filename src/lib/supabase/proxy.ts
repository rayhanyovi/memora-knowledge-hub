import "server-only";

import { createServerClient } from "@supabase/ssr";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { getPublicEnv } from "@/src/lib/env";
import type { Database } from "@/src/types/database";

export async function updateSession(request: NextRequest) {
  const env = getPublicEnv();
  let response = NextResponse.next();

  const supabase = createServerClient<Database, "public">(
    env.supabaseUrl,
    env.supabaseAnonKey,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) => {
            request.cookies.set({ name, value });
          });

          response = NextResponse.next();

          cookiesToSet.forEach(({ name, value, options }) => {
            response.cookies.set({ name, value, ...options });
          });

          Object.entries(headers).forEach(([key, value]) => {
            response.headers.set(key, value);
          });
        },
      },
    },
  );

  await supabase.auth.getClaims();

  return response;
}
