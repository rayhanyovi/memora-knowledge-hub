import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { normalizeNextPath } from "@/src/lib/auth-routing";
import { getPublicEnv } from "@/src/lib/env";
import { createServerSupabaseClient } from "@/src/lib/supabase/server";

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const next = normalizeNextPath(requestUrl.searchParams.get("next"));
  const fallbackUrl = new URL("/login", requestUrl.origin);
  const env = getPublicEnv();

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
