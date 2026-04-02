function readRequired(name: string) {
  const value = process.env[name];

  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }

  return value;
}

function parsePort(rawPort: string) {
  const port = Number.parseInt(rawPort, 10);

  if (!Number.isInteger(port) || port <= 0) {
    throw new Error("HOCUSPOCUS_PORT must be a positive integer.");
  }

  return port;
}

export function getHocuspocusServerEnv() {
  return {
    appUrl: readRequired("APP_URL"),
    databaseUrl: readRequired("SUPABASE_DB_URL"),
    host: process.env.HOCUSPOCUS_HOST ?? "0.0.0.0",
    port: parsePort(process.env.HOCUSPOCUS_PORT ?? "1234"),
    allowedOrigins: readRequired("HOCUSPOCUS_ALLOWED_ORIGINS")
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean),
  };
}
