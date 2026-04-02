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

  return createPersistenceAdapter({
    url: env.hocuspocusUrl,
    keyPrefix: `memora-${workspaceId}-document`,
    documentNamePrefix: `workspace/${workspaceId}/document/`,
    token: async () => {
      const { data } = await supabase.auth.getSession();
      return data.session?.access_token ?? "";
    },
  });
}
