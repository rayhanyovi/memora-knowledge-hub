import { createHocuspocusPersistenceAdapter } from "@blocksmith/editor";

import { getPublicEnv } from "@/src/lib/env";
import { createBrowserSupabaseClient } from "@/src/lib/supabase/browser";

export function createMemoraRealtimePersistenceAdapter(workspaceId: string) {
  const env = getPublicEnv();
  const supabase = createBrowserSupabaseClient();

  return createHocuspocusPersistenceAdapter({
    url: env.hocuspocusUrl,
    keyPrefix: `memora-${workspaceId}-document`,
    documentNamePrefix: `workspace/${workspaceId}/document/`,
    token: async () => {
      const { data } = await supabase.auth.getSession();
      return data.session?.access_token ?? "";
    },
  });
}
