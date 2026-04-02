import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";

import { getPublicEnv } from "@/src/lib/env";
import {
  getMockUserByEmail,
  readMockSessionCookieValue,
  MEMORA_E2E_SESSION_COOKIE,
} from "@/src/lib/e2e/mock-auth";
import { createServerSupabaseClient } from "@/src/lib/supabase/server";

export const getCurrentUser = cache(async () => {
  const env = getPublicEnv();

  if (env.isE2EAuthMockEnabled) {
    const cookieStore = await cookies();
    const sessionEmail = readMockSessionCookieValue(
      cookieStore.get(MEMORA_E2E_SESSION_COOKIE)?.value,
    );

    return sessionEmail ? getMockUserByEmail(sessionEmail) : null;
  }

  if (!env.isSupabaseConfigured) {
    return null;
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return user;
});

export async function requireUser() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  return user;
}
