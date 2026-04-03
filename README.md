# Memora

Memora is a knowledge hub for personal notes and collaborative documentation.

It sits between Obsidian and Notion:
- fast and note-centric for personal knowledge work
- structured enough for shared workspaces and live collaboration

Memora does **not** build a block editor from scratch. It wraps `@blocksmith/editor` and owns the product layer around it:
- authentication
- personal and team workspaces
- memberships and invites
- note metadata and hierarchy
- storage and uploads
- deployment/runtime behavior
- realtime access control around collaborative note bodies

## Stack

- Next.js 16 App Router
- React 19
- `shadcn/ui`
- Supabase Auth / Postgres / Storage
- Hocuspocus + Yjs for realtime collaborative note bodies
- Blocksmith as the editor engine

## Repository layout

Expected local layout:

```text
Projects/
  blocksmith/
  memora-knowledge-hub/
```

Memora currently depends on the sibling Blocksmith package via:

- `@blocksmith/editor`: `file:../blocksmith/packages/editor`

## Docs

Project docs live in `/docs` and are the source of truth:

- `docs/Overview.md`
- `docs/Techplan.md`
- `docs/Development.md`
- `docs/Testing.md`
- `docs/Deployment.md`
- `docs/To_dos.md`

## Environment

### Shared required env

```env
NEXT_PUBLIC_MEMORA_MODE=
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
SUPABASE_DB_URL=
APP_URL=
NEXT_PUBLIC_MEMORA_HOCUSPOCUS_URL=
HOCUSPOCUS_ALLOWED_ORIGINS=
HOCUSPOCUS_HOST=
HOCUSPOCUS_PORT=
```

### Example files

- SaaS example: `.env.saas.example`
- Self-host example: `.env.self-host.example`

## Local development

Install dependencies in both sibling repos:

```bash
cd ../blocksmith
npm install

cd ../memora-knowledge-hub
npm install
```

If you are editing Blocksmith itself, run its editor watcher:

```bash
cd ../blocksmith
npm run dev:editor
```

Then run Memora:

```bash
cd ../memora-knowledge-hub
npm run dev
```

## Scripts

```bash
npm run dev
npm run build
npm run start
npm run lint
npm run test:unit
npm run test:e2e
npm run hocuspocus:dev
npm run hocuspocus:start
```

## Testing

Current automated verification:

- `npm run lint`
- `npm run test:unit`
- `npm run test:e2e`

The e2e suite uses a deterministic local app bootstrap and mocked auth flows where appropriate.

## Deployment

### SaaS

- deploy the Next.js app to Vercel
- run Hocuspocus as a separate Node service
- keep Supabase as the source of truth for auth, relational data, storage, and Yjs persistence

See `docs/Deployment.md` for callback URLs, allowed origins, and environment details.

### Self-host

- `docker-compose.yml` runs `web` and `hocuspocus`
- Supabase is still external in v1
- compose uses the parent build context because Blocksmith is a sibling repo

Run:

```bash
docker compose up --build
```

## Current status

Most v1 backlog items are complete.

At the time this README was updated, the remaining backlog items were deployment-smoke verification tasks:
- hosted SaaS smoke flows on a real Vercel + external Hocuspocus deployment
- self-host `docker compose up` smoke verification against an external Supabase project

## Notes

- Vercel hosts the web app, not the websocket server
- Hocuspocus must remain separately deployed in the SaaS architecture
- note body persistence is canonical in `document_bodies.yjs_state`
- IndexedDB is cache-only, not the source of truth
