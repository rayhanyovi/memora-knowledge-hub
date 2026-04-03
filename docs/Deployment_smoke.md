# Deployment Smoke Verification

This document turns the final v1 deployment checks into explicit operator steps.

These are the two remaining deployment-facing verifications for Memora v1:

1. Hosted SaaS smoke: web app on Vercel with external Hocuspocus
2. Self-host smoke: `docker compose up` for `web` + `hocuspocus` against external Supabase

## Preconditions

### Shared

- Supabase project exists and is reachable
- schema and storage setup have been applied
- Blocksmith sibling repo exists next to this repo
- all required env vars are set from the example files

### Hosted SaaS

- Vercel project created for this repo
- external Node host/container created for Hocuspocus
- production URLs are known
- Supabase redirect allow-list updated
- Google OAuth callback updated if Google auth is being verified

### Self-host

- Docker daemon is running
- `docker compose version` works
- external Supabase Postgres URL is available as `SUPABASE_DB_URL`

## Hosted SaaS Smoke

Use `.env.saas.example` as the source of truth for environment variable names.

### Required deployment shape

- Vercel hosts the Next.js web app
- Hocuspocus runs separately and exposes `wss://...`
- browser clients use `NEXT_PUBLIC_MEMORA_HOCUSPOCUS_URL`
- Hocuspocus `HOCUSPOCUS_ALLOWED_ORIGINS` includes the Vercel app origin

### Smoke checklist

1. Open the Vercel app root URL.
2. Confirm the public landing page renders.
3. Open `/login`, `/signup`, and `/magic-link`.
4. Verify password signup or password login succeeds.
5. Confirm first successful login lands on `/app/[workspaceId]/notes/[documentId]`.
6. Create a note and confirm the note route loads.
7. Upload an image or cover and confirm it renders after reload.
8. Open the same note in a second browser session as another authorized member.
9. Confirm realtime editing syncs through external Hocuspocus.
10. Confirm unauthorized access to another workspace or note is denied.
11. Confirm `/api/health` returns `200` on the deployed web app.

### Suggested hosted verification commands

Replace the placeholders with real values.

```bash
curl https://your-app-domain/api/health
```

Expected JSON shape:

```json
{
  "ok": true,
  "service": "web",
  "mode": "saas"
}
```

### Hosted pass criteria

Mark the hosted SaaS smoke complete only when all of these are true:

- landing, auth, note routes, upload, and collaboration all work on the live deployment
- realtime uses the external Hocuspocus endpoint successfully
- unauthorized workspace/note access is denied
- web health endpoint responds successfully in production

## Self-Host Smoke

Use `.env.self-host.example` as the source of truth for environment variable names.

### Start

From `memora-knowledge-hub/`:

```bash
docker compose up --build
```

### Smoke checklist

1. Confirm both `web` and `hocuspocus` containers start.
2. Confirm `web` becomes healthy.
3. Confirm `hocuspocus` accepts TCP connections on port `1234`.
4. Open `http://localhost:3000` and verify the landing page renders.
5. Verify auth pages load.
6. Verify login lands in a note route.
7. Confirm note route loads with the configured self-host env.
8. Confirm file or image upload works against external Supabase.
9. Confirm realtime editing works through the compose-hosted Hocuspocus.
10. Confirm unauthorized workspace access is denied.
11. Tear down the stack cleanly.

### Suggested self-host verification commands

```bash
curl http://localhost:3000/api/health
```

Expected JSON shape:

```json
{
  "ok": true,
  "service": "web",
  "mode": "self_host"
}
```

Basic Hocuspocus port check:

```bash
# any TCP connect check is fine
# PowerShell example:
Test-NetConnection -ComputerName 127.0.0.1 -Port 1234
```

Shutdown:

```bash
docker compose down
```

### Self-host pass criteria

Mark the self-host smoke complete only when all of these are true:

- `docker compose up --build` starts both services successfully
- web health endpoint responds successfully
- Hocuspocus port is reachable
- auth, note routes, uploads, and collaboration work through the compose stack
- unauthorized workspace/note access is denied

## Blocking conditions

These do **not** count as passing the deployment smoke tasks:

- local unit/e2e passing without a live hosted deployment
- Docker CLI installed but daemon not running
- Vercel env variables prepared but not deployed
- Hocuspocus code present but not reachable from the deployed app

## Current practical interpretation

If the environment is unavailable:
- record the exact blocker
- do not mark the deployment-smoke task complete yet
- keep docs and scripts aligned so the check is one command sequence away once the environment exists
