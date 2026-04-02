function readEnvValue(name: string) {
  return process.env[name]?.trim() ?? "";
}

function parsePort(rawPort: string | undefined) {
  const port = Number.parseInt(rawPort ?? "", 10);

  if (!Number.isInteger(port) || port <= 0) {
    return 1234;
  }

  return port;
}

export function getHocuspocusServerEnv() {
  const appUrl = readEnvValue("APP_URL") || "http://127.0.0.1:3000";
  const databaseUrl =
    readEnvValue("SUPABASE_DB_URL") ||
    "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
  const allowedOriginsRaw = readEnvValue("HOCUSPOCUS_ALLOWED_ORIGINS");
  const allowedOrigins = (allowedOriginsRaw || appUrl)
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  const missingKeys = [
    ...(readEnvValue("APP_URL") ? [] : ["APP_URL"]),
    ...(readEnvValue("SUPABASE_DB_URL") ? [] : ["SUPABASE_DB_URL"]),
    ...(allowedOriginsRaw ? [] : ["HOCUSPOCUS_ALLOWED_ORIGINS"]),
  ];

  return {
    appUrl,
    databaseUrl,
    host: process.env.HOCUSPOCUS_HOST ?? "0.0.0.0",
    port: parsePort(process.env.HOCUSPOCUS_PORT),
    allowedOrigins,
    isDatabaseConfigured: readEnvValue("SUPABASE_DB_URL").length > 0,
    missingKeys,
  };
}
