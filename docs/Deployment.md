# Deployment Notes

## SaaS

- The Next.js web app is intended to run on Vercel.
- Hocuspocus must run as a separate Node service because Vercel does not host the websocket server for this architecture.
- Supabase remains the source of truth for auth, relational data, storage, and Yjs persistence.

### Vercel environment

For an explicit step-by-step production verification checklist, see `docs/Deployment_smoke.md`.

Use `.env.saas.example` as the source for Vercel project variables:

- `NEXT_PUBLIC_MEMORA_MODE=saas`
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `SUPABASE_DB_URL`
- `APP_URL`
- `NEXT_PUBLIC_MEMORA_HOCUSPOCUS_URL`
- `HOCUSPOCUS_ALLOWED_ORIGINS`
- `HOCUSPOCUS_HOST`
- `HOCUSPOCUS_PORT`

`APP_URL` must be the public HTTPS URL served by Vercel, for example `https://app.memora.example`.

### Production URLs and callbacks

Memora currently derives its public URLs from `APP_URL` and the websocket URL from `NEXT_PUBLIC_MEMORA_HOCUSPOCUS_URL`.

- Password reset emails send users to `https://your-app-domain/reset-password`.
- Google OAuth redirects must allow `https://your-app-domain/auth/callback`.
- Magic-link email confirmation also returns through `https://your-app-domain/auth/callback`.
- Workspace invite links are issued as `https://your-app-domain/invite/<token>`.
- Browser collaboration sessions connect to `wss://your-realtime-domain`.

For Supabase Auth configuration, add the production app URL and callback paths to the redirect allow list. For Google OAuth, register the same `/auth/callback` URL with the provider and in Supabase.

### Operational boundary

- Vercel hosts the Next.js web app only.
- Hocuspocus must run on a separate Node host or container platform and expose the websocket endpoint used by `NEXT_PUBLIC_MEMORA_HOCUSPOCUS_URL`.
- `HOCUSPOCUS_ALLOWED_ORIGINS` should contain the Vercel app origin, or a comma-separated list if multiple production origins are allowed.

## Self Host

Memora v1 self-host mode assumes:

- Supabase is already provisioned outside Docker.
- `blocksmith` lives next to this repo on disk, because Memora currently consumes `@blocksmith/editor` through `file:../blocksmith/packages/editor`.

### Required layout

```text
Projects/
  blocksmith/
  memora-knowledge-hub/
```

### Environment

- Copy `.env.self-host.example` into a real env file before running Docker.
- `SUPABASE_DB_URL` must point to the Postgres database behind your Supabase project so Hocuspocus can read and store `document_bodies.yjs_state`.

### Compose

For an explicit self-host smoke checklist and pass/fail criteria, see `docs/Deployment_smoke.md`.

- `docker-compose.yml` builds both services from the parent directory as the Docker context.
- `web` exposes port `3000`.
- `hocuspocus` exposes port `1234`.
- `web` is considered healthy when `GET /api/health` returns `200`.
- `hocuspocus` is considered healthy when the websocket TCP port accepts local connections.

Run:

```bash
docker compose up --build
```

### Why the parent build context is required

The current package strategy keeps Blocksmith as a sibling repo. Docker therefore needs access to both:

- `memora-knowledge-hub`
- `blocksmith/packages/editor`

That is why the compose file uses `context: ..` and points the Dockerfiles back into `memora-knowledge-hub/`.
