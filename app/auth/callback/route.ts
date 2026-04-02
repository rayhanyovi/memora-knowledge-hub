import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { normalizeNextPath } from "@/src/lib/auth-routing";
import { getPublicEnv } from "@/src/lib/env";
import {
  buildMockSessionCookieValue,
  provisionMockUser,
  MEMORA_E2E_SESSION_COOKIE,
} from "@/src/lib/e2e/mock-auth";
import { createServerSupabaseClient } from "@/src/lib/supabase/server";

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const next = normalizeNextPath(requestUrl.searchParams.get("next"));
  const mockEmail = requestUrl.searchParams.get("mock_email");
  const mockProvider = requestUrl.searchParams.get("mock_provider");
  const fallbackUrl = new URL("/login", requestUrl.origin);
  const env = getPublicEnv();

  if (env.isE2EAuthMockEnabled && mockEmail) {
    provisionMockUser(
      mockEmail,
      mockProvider === "google" ? "google" : "magic_link",
    );

    const response = NextResponse.redirect(new URL(next, requestUrl.origin));
    response.cookies.set(MEMORA_E2E_SESSION_COOKIE, buildMockSessionCookieValue(mockEmail), {
      // The Playwright-only realtime mock reads this cookie from the browser.
      httpOnly: false,
      sameSite: "lax",
      path: "/",
    });

    return response;
  }

  if (!env.isSupabaseConfigured) {
    fallbackUrl.searchParams.set("message", "auth-not-configured");
    return NextResponse.redirect(fallbackUrl);
  }

  if (!code) {
    return NextResponse.redirect(fallbackUrl);
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    return NextResponse.redirect(fallbackUrl);
  }

  return NextResponse.redirect(new URL(next, requestUrl.origin));
}
