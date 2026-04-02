import {
  formatMissingEnvMessage,
  getPublicEnv,
  getServerEnv,
} from "@/src/lib/env";
import { getHocuspocusServerEnv } from "@/src/hocuspocus/env";

const ENV_KEYS = [
  "NEXT_PUBLIC_MEMORA_MODE",
  "NEXT_PUBLIC_MEMORA_E2E_AUTH_MOCK",
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "NEXT_PUBLIC_MEMORA_HOCUSPOCUS_URL",
  "SUPABASE_SERVICE_ROLE_KEY",
  "APP_URL",
  "SUPABASE_DB_URL",
  "HOCUSPOCUS_ALLOWED_ORIGINS",
  "HOCUSPOCUS_HOST",
  "HOCUSPOCUS_PORT",
] as const;

const previousEnv = Object.fromEntries(
  ENV_KEYS.map((key) => [key, process.env[key]]),
) as Record<(typeof ENV_KEYS)[number], string | undefined>;

describe("env fallback helpers", () => {
  beforeEach(() => {
    for (const key of ENV_KEYS) {
      delete process.env[key];
    }
  });

  afterAll(() => {
    for (const key of ENV_KEYS) {
      const value = previousEnv[key];

      if (value === undefined) {
        delete process.env[key];
        continue;
      }

      process.env[key] = value;
    }
  });

  it("returns safe public fallbacks when client env is missing", () => {
    expect(getPublicEnv()).toMatchObject({
      mode: "saas",
      supabaseUrl: "https://example.supabase.co",
      supabaseAnonKey: "missing-supabase-anon-key",
      hocuspocusUrl: "ws://localhost:1234",
      isSupabaseConfigured: false,
      isRealtimeConfigured: false,
    });
    expect(getPublicEnv().missingKeys).toEqual(
      expect.arrayContaining([
        "NEXT_PUBLIC_SUPABASE_URL",
        "NEXT_PUBLIC_SUPABASE_ANON_KEY",
        "NEXT_PUBLIC_MEMORA_HOCUSPOCUS_URL",
      ]),
    );
  });

  it("marks server env as configured when required values are present", () => {
    process.env.NEXT_PUBLIC_MEMORA_MODE = "self_host";
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://memora.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-key";
    process.env.NEXT_PUBLIC_MEMORA_HOCUSPOCUS_URL = "ws://127.0.0.1:1234";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-key";
    process.env.APP_URL = "http://localhost:3000";

    expect(getServerEnv()).toMatchObject({
      mode: "self_host",
      isSupabaseConfigured: true,
      isRealtimeConfigured: true,
      isAdminConfigured: true,
      isAppUrlConfigured: true,
      missingKeys: [],
    });
  });

  it("marks public env as configured when Next public values are present", () => {
    process.env.NEXT_PUBLIC_MEMORA_MODE = "self_host";
    process.env.NEXT_PUBLIC_MEMORA_E2E_AUTH_MOCK = "1";
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://memora.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-key";
    process.env.NEXT_PUBLIC_MEMORA_HOCUSPOCUS_URL = "ws://127.0.0.1:1234";

    expect(getPublicEnv()).toMatchObject({
      mode: "self_host",
      isE2EAuthMockEnabled: true,
      isSupabaseConfigured: true,
      isRealtimeConfigured: true,
      missingKeys: [],
    });
  });

  it("returns Hocuspocus fallbacks without throwing when server env is missing", () => {
    expect(getHocuspocusServerEnv()).toMatchObject({
      appUrl: "http://127.0.0.1:3000",
      databaseUrl: "postgresql://postgres:postgres@127.0.0.1:54322/postgres",
      host: "0.0.0.0",
      port: 1234,
      allowedOrigins: ["http://127.0.0.1:3000"],
      isDatabaseConfigured: false,
    });
  });

  it("formats a human-readable missing-env message", () => {
    expect(
      formatMissingEnvMessage("Memora authentication", [
        "NEXT_PUBLIC_SUPABASE_URL",
        "NEXT_PUBLIC_SUPABASE_ANON_KEY",
      ]),
    ).toBe(
      "Memora authentication is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY and reload the app.",
    );
  });
});
