# Testing Conventions

## Shared Test Environment

Memora test automation should use one consistent local test baseline unless a test explicitly overrides it.

Default local values:

```env
NEXT_PUBLIC_MEMORA_MODE=saas
NEXT_PUBLIC_SUPABASE_URL=https://example.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=test-anon-key
SUPABASE_SERVICE_ROLE_KEY=test-service-role-key
NEXT_PUBLIC_MEMORA_HOCUSPOCUS_URL=ws://127.0.0.1:1234
HOCUSPOCUS_ALLOWED_ORIGINS=http://127.0.0.1:3000
APP_URL=http://127.0.0.1:3000
HOCUSPOCUS_HOST=127.0.0.1
HOCUSPOCUS_PORT=1234
```

Rules:

- use dummy Supabase keys for smoke tests that do not hit a real backend
- use a real Supabase project only for integration flows that need auth, RLS, storage, or realtime verification
- use `APP_URL` as the base for all browser callback paths
- derive auth return paths from `APP_URL`, not from hardcoded domains
- use `NEXT_PUBLIC_MEMORA_HOCUSPOCUS_URL` for browser websocket tests and `HOCUSPOCUS_HOST` plus `HOCUSPOCUS_PORT` for server boot configuration

## Callback URL Convention

Unless a specific test requires a different host, use:

- Google OAuth callback: `${APP_URL}/auth/callback`
- magic-link return path: `${APP_URL}/auth/callback`
- password reset return path: `${APP_URL}/auth/callback`
- invite acceptance path: `${APP_URL}/invite/[token]`

## Unit Test Convention

Vitest tests should:

- stub environment values inside the test or setup context when the code reads `process.env`
- avoid calling real Supabase or Hocuspocus services unless the test is explicitly an integration test
- validate pure logic, authz helpers, payload validation, tree rules, and utility functions first

## E2E Test Convention

Playwright tests should:

- boot the app through a deterministic local `APP_URL`
- inject the shared dummy env defaults when the scenario does not require a real backend
- switch to real secrets only for flows that intentionally verify Supabase Auth, storage, or realtime behavior
- keep callback-driven tests aligned with `/auth/callback`
