type Mode = "saas" | "self_host";

export const PUBLIC_SUPABASE_ENV_KEYS = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
] as const;

export const PUBLIC_REALTIME_ENV_KEYS = [
  "NEXT_PUBLIC_MEMORA_HOCUSPOCUS_URL",
] as const;

export const SERVER_ADMIN_ENV_KEYS = [
  "SUPABASE_SERVICE_ROLE_KEY",
  "APP_URL",
] as const;

function sanitizeMode(rawMode: string | undefined): Mode {
  return rawMode === "self_host" ? "self_host" : "saas";
}

function isTruthyFlag(rawValue: string | undefined) {
  return rawValue === "1" || rawValue === "true";
}

function readEnvValue(name: string) {
  return process.env[name]?.trim() ?? "";
}

function resolveEnvValue(name: string, fallback: string) {
  const value = readEnvValue(name);

  return {
    value: value || fallback,
    missing: value.length === 0,
  };
}

function collectMissingKeys(entries: Array<{ key: string; missing: boolean }>) {
  return entries.filter((entry) => entry.missing).map((entry) => entry.key);
}

export function formatMissingEnvMessage(scope: string, missingKeys: string[]) {
  if (!missingKeys.length) {
    return `${scope} is configured.`;
  }

  return `${scope} is not configured yet. Add ${missingKeys.join(", ")} and reload the app.`;
}

export function getPublicEnv() {
  const mode = sanitizeMode(process.env.NEXT_PUBLIC_MEMORA_MODE);
  const isE2EAuthMockEnabled = isTruthyFlag(
    process.env.NEXT_PUBLIC_MEMORA_E2E_AUTH_MOCK,
  );
  const supabaseUrl = resolveEnvValue(
    "NEXT_PUBLIC_SUPABASE_URL",
    "https://example.supabase.co",
  );
  const supabaseAnonKey = resolveEnvValue(
    "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    "missing-supabase-anon-key",
  );
  const hocuspocusUrl = resolveEnvValue(
    "NEXT_PUBLIC_MEMORA_HOCUSPOCUS_URL",
    "ws://localhost:1234",
  );
  const missingKeys = collectMissingKeys([
    {
      key: "NEXT_PUBLIC_SUPABASE_URL",
      missing: supabaseUrl.missing,
    },
    {
      key: "NEXT_PUBLIC_SUPABASE_ANON_KEY",
      missing: supabaseAnonKey.missing,
    },
    {
      key: "NEXT_PUBLIC_MEMORA_HOCUSPOCUS_URL",
      missing: hocuspocusUrl.missing,
    },
  ]);

  return {
    mode,
    isE2EAuthMockEnabled,
    supabaseUrl: supabaseUrl.value,
    supabaseAnonKey: supabaseAnonKey.value,
    hocuspocusUrl: hocuspocusUrl.value,
    isSupabaseConfigured:
      !supabaseUrl.missing && !supabaseAnonKey.missing,
    isRealtimeConfigured: !hocuspocusUrl.missing,
    missingKeys,
  };
}

export function getServerEnv() {
  const publicEnv = getPublicEnv();
  const supabaseServiceRoleKey = resolveEnvValue(
    "SUPABASE_SERVICE_ROLE_KEY",
    "missing-supabase-service-role-key",
  );
  const appUrl = resolveEnvValue("APP_URL", "http://localhost:3000");
  const missingKeys = [
    ...publicEnv.missingKeys,
    ...collectMissingKeys([
      {
        key: "SUPABASE_SERVICE_ROLE_KEY",
        missing: supabaseServiceRoleKey.missing,
      },
      {
        key: "APP_URL",
        missing: appUrl.missing,
      },
    ]),
  ];

  return {
    ...publicEnv,
    supabaseServiceRoleKey: supabaseServiceRoleKey.value,
    appUrl: appUrl.value,
    isAdminConfigured:
      publicEnv.isSupabaseConfigured && !supabaseServiceRoleKey.missing,
    isAppUrlConfigured: !appUrl.missing,
    missingKeys,
  };
}
