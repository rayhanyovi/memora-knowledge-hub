import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { createServerSupabaseClient } from "@/src/lib/supabase/server";

function getSafeRedirectPath(candidate: string | null) {
  if (!candidate) {
    return "/app";
  }

  if (!candidate.startsWith("/") || candidate.startsWith("//")) {
    return "/app";
  }

  return candidate;
}

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const next = getSafeRedirectPath(requestUrl.searchParams.get("next"));
  const fallbackUrl = new URL("/login", requestUrl.origin);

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
