import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";

import { getPublicEnv } from "@/src/lib/env";
import { createServerSupabaseClient } from "@/src/lib/supabase/server";

export const getCurrentUser = cache(async () => {
  const env = getPublicEnv();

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
