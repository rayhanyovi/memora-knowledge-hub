import { createHocuspocusPersistenceAdapter } from "@blocksmith/editor";

import { getPublicEnv } from "@/src/lib/env";
import { createBrowserSupabaseClient } from "@/src/lib/supabase/browser";

type MemoraRealtimePersistenceDependencies = {
  createPersistenceAdapter?: typeof createHocuspocusPersistenceAdapter;
  createSupabaseClient?: typeof createBrowserSupabaseClient;
  env?: ReturnType<typeof getPublicEnv>;
};

export function createMemoraRealtimePersistenceAdapter(
  workspaceId: string,
  dependencies: MemoraRealtimePersistenceDependencies = {},
) {
  const env = dependencies.env ?? getPublicEnv();
  const supabase =
    dependencies.createSupabaseClient?.() ?? createBrowserSupabaseClient();
  const createPersistenceAdapter =
    dependencies.createPersistenceAdapter ?? createHocuspocusPersistenceAdapter;
  const getE2EMockSessionToken = () => {
    if (typeof document === "undefined") {
      return "";
    }

    const cookieEntry = document.cookie
      .split(";")
      .map((entry) => entry.trim())
      .find((entry) => entry.startsWith("memora-e2e-session="));

    return cookieEntry?.slice("memora-e2e-session=".length) ?? "";
  };

  return createPersistenceAdapter({
    url: env.hocuspocusUrl,
    keyPrefix: `memora-${workspaceId}-document`,
    documentNamePrefix: `workspace/${workspaceId}/document/`,
    token: async () => {
      if (env.isE2EAuthMockEnabled) {
        return getE2EMockSessionToken();
      }

      const { data } = await supabase.auth.getSession();
      return data.session?.access_token ?? "";
    },
  });
}
