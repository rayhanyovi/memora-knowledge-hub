import "server-only";

import { createServerClient } from "@supabase/ssr";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { getPublicEnv } from "@/src/lib/env";
import {
  readMockSessionCookieValue,
  MEMORA_E2E_SESSION_COOKIE,
} from "@/src/lib/e2e/mock-auth";
import type { Database } from "@/src/types/database";

export interface SessionUpdateResult {
  response: NextResponse;
  isAuthenticated: boolean;
}

export async function updateSession(request: NextRequest) {
  const env = getPublicEnv();
  let response = NextResponse.next();

  if (env.isE2EAuthMockEnabled) {
    return {
      response,
      isAuthenticated: !!readMockSessionCookieValue(
        request.cookies.get(MEMORA_E2E_SESSION_COOKIE)?.value,
      ),
    } satisfies SessionUpdateResult;
  }

  if (!env.isSupabaseConfigured) {
    return {
      response,
      isAuthenticated: false,
    } satisfies SessionUpdateResult;
  }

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

  const { data, error } = await supabase.auth.getClaims();

  return {
    response,
    isAuthenticated: !error && !!data?.claims?.sub,
  } satisfies SessionUpdateResult;
}
