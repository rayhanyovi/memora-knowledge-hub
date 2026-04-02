import { defineConfig, devices } from "@playwright/test";

const playwrightHost = process.env.PLAYWRIGHT_HOST ?? "localhost";
const playwrightPort = process.env.PLAYWRIGHT_PORT ?? "3100";
const appUrl = `http://${playwrightHost}:${playwrightPort}`;
const hocuspocusUrl =
  process.env.PLAYWRIGHT_HOCUSPOCUS_URL ?? "ws://localhost:1234";
const useExistingServer = process.env.PLAYWRIGHT_USE_EXISTING_SERVER === "1";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  retries: process.env.CI ? 2 : 0,
  reporter: "list",
  use: {
    baseURL: appUrl,
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: useExistingServer
      ? undefined
    : [
        {
          command: "node scripts/start-playwright-app.mjs",
          url: appUrl,
          reuseExistingServer: false,
          timeout: 120_000,
          env: {
            HOSTNAME: playwrightHost,
            PORT: playwrightPort,
            NEXT_PUBLIC_MEMORA_MODE: "saas",
            NEXT_PUBLIC_MEMORA_E2E_AUTH_MOCK: "1",
            NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
            NEXT_PUBLIC_SUPABASE_ANON_KEY: "test-anon-key",
            SUPABASE_SERVICE_ROLE_KEY: "test-service-role-key",
            NEXT_PUBLIC_MEMORA_HOCUSPOCUS_URL: hocuspocusUrl,
            HOCUSPOCUS_ALLOWED_ORIGINS: appUrl,
            APP_URL: appUrl,
            HOCUSPOCUS_HOST: "localhost",
            HOCUSPOCUS_PORT: "1234",
          },
        },
        {
          command: "npm run hocuspocus:start",
          port: 1234,
          reuseExistingServer: false,
          timeout: 120_000,
          env: {
            NEXT_PUBLIC_MEMORA_MODE: "saas",
            NEXT_PUBLIC_MEMORA_E2E_AUTH_MOCK: "1",
            NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
            NEXT_PUBLIC_SUPABASE_ANON_KEY: "test-anon-key",
            SUPABASE_SERVICE_ROLE_KEY: "test-service-role-key",
            NEXT_PUBLIC_MEMORA_HOCUSPOCUS_URL: hocuspocusUrl,
            HOCUSPOCUS_ALLOWED_ORIGINS: appUrl,
            APP_URL: appUrl,
            HOCUSPOCUS_HOST: "localhost",
            HOCUSPOCUS_PORT: "1234",
          },
        },
      ],
});
