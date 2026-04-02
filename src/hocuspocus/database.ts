import { Pool } from "pg";

import { getHocuspocusServerEnv } from "@/src/hocuspocus/env";

export interface HocuspocusQueryClient {
  query<TResult = unknown>(
    text: string,
    values?: unknown[],
  ): Promise<{
    rows: TResult[];
  }>;
}

let databasePool: Pool | undefined;
const noopQueryClient: HocuspocusQueryClient = {
  async query() {
    return {
      rows: [],
    };
  },
};

export function getHocuspocusDatabaseClient(): HocuspocusQueryClient {
  if (databasePool) {
    return databasePool;
  }

  const env = getHocuspocusServerEnv();

  if (!env.isDatabaseConfigured) {
    return noopQueryClient;
  }

  databasePool = new Pool({
    connectionString: env.databaseUrl,
  });

  return databasePool;
}
