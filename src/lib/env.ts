type Mode = "saas" | "self_host";

function readRequired(name: string) {
  const value = process.env[name];

  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }

  return value;
}

export function getPublicEnv() {
  const mode = (process.env.NEXT_PUBLIC_MEMORA_MODE ?? "saas") as Mode;

  if (mode !== "saas" && mode !== "self_host") {
    throw new Error(
      "NEXT_PUBLIC_MEMORA_MODE must be either \"saas\" or \"self_host\".",
    );
  }

  return {
    mode,
    supabaseUrl: readRequired("NEXT_PUBLIC_SUPABASE_URL"),
    supabaseAnonKey: readRequired("NEXT_PUBLIC_SUPABASE_ANON_KEY"),
    hocuspocusUrl: readRequired("NEXT_PUBLIC_MEMORA_HOCUSPOCUS_URL"),
  };
}

export function getServerEnv() {
  const publicEnv = getPublicEnv();

  return {
    ...publicEnv,
    supabaseServiceRoleKey: readRequired("SUPABASE_SERVICE_ROLE_KEY"),
    appUrl: readRequired("APP_URL"),
  };
}
