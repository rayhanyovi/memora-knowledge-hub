# Deployment Notes

## SaaS

- The Next.js web app is intended to run on Vercel.
- Hocuspocus must run as a separate Node service because Vercel does not host the websocket server for this architecture.
- Supabase remains the source of truth for auth, relational data, storage, and Yjs persistence.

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
