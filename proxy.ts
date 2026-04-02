import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { getProxyRedirectPath } from "@/src/lib/auth-routing";
import { updateSession } from "@/src/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  const { response, isAuthenticated } = await updateSession(request);
  const redirectPath = getProxyRedirectPath({
    pathname: request.nextUrl.pathname,
    search: request.nextUrl.search,
    isAuthenticated,
    method: request.method,
  });

  if (!redirectPath) {
    return response;
  }

  const redirectResponse = NextResponse.redirect(new URL(redirectPath, request.url));

  response.cookies.getAll().forEach((cookie) => {
    redirectResponse.cookies.set(cookie);
  });

  return redirectResponse;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
