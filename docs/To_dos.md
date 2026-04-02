# Memora Backlog v1

This backlog is implementation-complete for shipping Memora v1. It is ordered by dependency, not by desirability.

Status legend:

- `[x]` done in repo
- `[ ]` remaining for v1
- `Out of scope` listed at the bottom and intentionally not tracked as delivery work

## Phase 0: Foundation And DX

- [x] Keep `/docs` as the source of truth for product and architecture decisions.
- [x] Define project conventions for `src/`, `app/`, `actions/`, `lib/`, and integration adapters.
- [x] Standardize on `shadcn/ui` for app-level components and keep the ownership boundary versus Blocksmith explicit.
- [x] Install the shared Memora theme tokens in the global stylesheet and expose them through Tailwind v4 `@theme inline`.
- [x] Add runtime config helpers for `NEXT_PUBLIC_MEMORA_MODE`.
- [x] Decide the local dependency strategy for Blocksmith through public package output only.
- [x] Expand `.env.example` to cover `NEXT_PUBLIC_MEMORA_MODE`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_MEMORA_HOCUSPOCUS_URL`, `HOCUSPOCUS_ALLOWED_ORIGINS`, `APP_URL`, `HOCUSPOCUS_HOST`, and `HOCUSPOCUS_PORT`.
- [x] Document the local Blocksmith rebuild and watch workflow for linked-package development.
- [x] Add Vitest to the repo and create the `test:unit` script.
- [x] Add Playwright to the repo and create the `test:e2e` script.
- [x] Add CI to run `lint`, `build`, `test:unit`, and `test:e2e`.
- [x] Add shared test env conventions for Supabase, Hocuspocus, and auth callback URLs.

## Phase 1: Auth And Session Infrastructure

- [x] Build password signup and login entry pages.
- [x] Build signout flow for the authenticated shell.
- [ ] Add password reset request flow.
- [ ] Add password reset confirmation and password update flow.
- [ ] Add Google OAuth start flow from the auth UI.
- [ ] Add `/auth/callback` to complete Google OAuth sign-in.
- [ ] Add magic-link request flow from the auth UI.
- [ ] Add magic-link return and confirm handling through `/auth/callback`.
- [ ] Add root-level `proxy.ts` for Supabase SSR session refresh using Next.js 16 `proxy` conventions.
- [ ] Refresh auth cookies in `proxy.ts` and pass the refreshed session through app routes safely.
- [ ] Harden route protection for `/login`, `/signup`, `/auth/callback`, `/app`, and `/invite/[token]`.
- [ ] Add claims-validated protected-route checks where v1 auth decisions depend on verified identity.
- [ ] Add Vitest coverage for auth helpers and redirect logic.
- [ ] Add Playwright coverage for password signup, password login, Google callback, magic-link callback, and signout.

## Phase 2: Database And Storage Foundation

- [x] Add Supabase client helpers for browser, server, and privileged server usage.
- [x] Create kickoff schema for `profiles`, `workspaces`, `workspace_members`, `documents`, and `document_bodies`.
- [x] Add kickoff indexes and unique constraints for personal workspace ownership, workspace membership, and document hierarchy queries.
- [x] Add kickoff RLS for the currently implemented workspace-scoped tables.
- [ ] Add `workspace_invites` to the schema.
- [ ] Add `documents.position` to the schema for manual sidebar ordering.
- [ ] Add any supporting indexes needed for manual ordering and archived-note queries.
- [ ] Expand RLS to cover `workspace_invites`.
- [ ] Add Supabase Storage bucket setup for `workspace-assets`.
- [ ] Add storage policies for workspace-scoped asset reads and writes.
- [ ] Verify the final schema still matches `docs/Techplan.md`, including route contracts and role assumptions.

## Phase 3: Workspaces And Membership

- [x] Create or sync the `profiles` row on first authenticated access.
- [x] Automatically create the personal workspace on first login.
- [x] Automatically create the owner membership for the personal workspace.
- [x] Create a starter note and starter `document_bodies` row on first login.
- [x] Redirect first-login users to `/app/[workspaceId]/notes/[documentId]`.
- [ ] Add Vitest coverage to prove bootstrap is idempotent.
- [ ] Build the workspace switcher UI.
- [ ] Implement team workspace creation flow.
- [ ] Add the workspace settings route and shell.
- [ ] Add workspace member listing with role display.
- [ ] Add role update actions for owner and admin users.
- [ ] Implement invite creation flow for owner and admin users.
- [ ] Add `/invite/[token]` invite acceptance route.
- [ ] Enforce invite expiry, one-time consumption, and duplicate-membership handling.
- [ ] Extract shared authz helpers for `owner`, `admin`, `editor`, and `viewer` checks across Server Actions and realtime.
- [ ] Add Vitest coverage for role restrictions, invite validation, and membership edge cases.
- [ ] Add Playwright coverage for team workspace creation, workspace switching, invite acceptance, and non-member redirects.

## Phase 4: Documents And Tree

- [x] Build the initial workspace-scoped sidebar layout.
- [x] Build the initial app shell with `shadcn/ui` primitives.
- [x] Apply semantic token usage across app shell surfaces.
- [x] Implement root-level document listing by `workspace_id` and `parent_id`.
- [x] Implement root-level note creation for the kickoff personal workspace shell.
- [x] Implement rename flow for note titles.
- [ ] Generalize note creation so it works for any workspace, not only the kickoff personal flow.
- [ ] Implement child-note creation under another note.
- [ ] Read and write `documents.position` in all document listing and mutation paths.
- [ ] Add deterministic fallback ordering for rows that do not yet have a position value.
- [ ] Implement reorder Server Actions for sibling notes.
- [ ] Implement drag-and-drop reorder UI in the sidebar.
- [ ] Implement move flow across parents with circular ancestry protection.
- [ ] Implement archive flow with `archived_at`.
- [ ] Implement restore flow or explicitly document a no-restore archived-note policy in the UI and actions.
- [ ] Implement note icon updates.
- [ ] Implement note cover metadata updates.
- [ ] Add empty, loading, and error states for tree and metadata mutations.
- [ ] Add Vitest coverage for move validation, reorder validation, and archive rules.
- [ ] Add Playwright coverage for nested note creation, rename, reorder, move, archive, and authorization boundaries.

## Phase 5: Blocksmith And Realtime Cutover

- [x] Consume Blocksmith from public package exports only.
- [x] Mount Blocksmith inside the Memora product shell.
- [x] Map Memora note references into Blocksmith page references.
- [x] Keep title, icon, and cover in Memora metadata instead of Yjs content.
- [x] Keep the temporary IndexedDB-only persistence path behind a Memora adapter boundary.
- [ ] Add a standalone Hocuspocus service to the Memora repo.
- [ ] Replace the temporary IndexedDB-only path with Hocuspocus plus IndexedDB cache behavior.
- [ ] Pass collaboration user metadata from Memora into Blocksmith.
- [ ] Parse and validate realtime room names in the format `workspace/{workspaceId}/document/{documentId}`.
- [ ] Authenticate websocket connections with the Supabase session token.
- [ ] Enforce workspace membership and document access checks inside the realtime server.
- [ ] Implement `onLoadDocument` from `document_bodies`.
- [ ] Implement debounced `onStoreDocument` back into `document_bodies`.
- [ ] Add Hocuspocus origin allowlist, host and port config, and structured logs.
- [ ] Verify `document_bodies` remains canonical and IndexedDB remains cache-only after the cutover.
- [ ] Add integration coverage for note route load and editor mount.
- [ ] Add websocket tests for authorized and unauthorized connections.
- [ ] Add Playwright multi-browser collaboration smoke coverage.
- [ ] Verify note body survives Hocuspocus restart and reloads from Postgres.

## Phase 6: Assets

- [ ] Create the `workspace-assets` bucket and lock the path pattern to `{workspaceId}/{documentId}/{uuid}-{filename}`.
- [ ] Implement the Memora upload adapter contract for Blocksmith file and image blocks.
- [ ] Add server-side MIME type validation.
- [ ] Add server-side file-size validation.
- [ ] Return stable asset references that survive reload and note sharing.
- [ ] Enforce workspace boundary checks on asset upload, read, and deletion paths.
- [ ] Ensure uploaded assets render correctly after page reload.
- [ ] Add Vitest coverage for validation and workspace-boundary rules.
- [ ] Add Playwright coverage for file upload, image render after reload, and unauthorized upload attempts.

## Phase 7: Deployment And Operations

- [ ] Prepare Vercel environment configuration for the Next.js app.
- [ ] Add SaaS deployment documentation for the external Hocuspocus service.
- [ ] Configure production URLs for password reset, Google OAuth callbacks, magic-link callbacks, invites, and websocket connections.
- [ ] Create a production-ready `Dockerfile` for the Next.js app.
- [ ] Create `docker-compose.yml` for `web` and `hocuspocus`.
- [ ] Add health checks for the web app and Hocuspocus service.
- [ ] Add self-host environment examples and operator notes for external Supabase.
- [ ] Verify hosted SaaS smoke flows for auth, note routes, uploads, and collaboration.
- [ ] Verify `docker compose up` boots `web` and `hocuspocus` cleanly against an external Supabase project.
- [ ] Document the operational boundary that Vercel hosts the web app, not the websocket server.

## Phase 8: Hardening And Release Readiness

- [ ] Add structured logging around auth, workspace mutations, uploads, and Hocuspocus persistence.
- [ ] Audit `shadcn/ui` usage so the product does not drift into mixed component patterns.
- [ ] Audit dark mode behavior across auth screens, app shell, and the editor wrapper.
- [ ] Review schema and indexes against realistic workspace and note counts.
- [ ] Review `docs/Overview.md`, `docs/Techplan.md`, and `docs/To_dos.md` so all three remain aligned with shipped behavior.
- [ ] Run the full release checklist: `lint`, `build`, `test:unit`, and `test:e2e`.

## Definition Of Done For V1

- [ ] A new user can sign up or sign in through password, Google, or magic link and receive a personal workspace automatically.
  Verification: Playwright auth flows plus Vitest bootstrap-idempotency coverage.
- [ ] A team workspace can be created and shared through invite links.
  Verification: Playwright invite acceptance flow plus Vitest invite-token validation and authz coverage.
- [ ] Notes can be created, nested, reordered, moved, renamed, and archived within one workspace.
  Verification: Playwright tree CRUD flows plus Vitest move and reorder validation.
- [ ] Blocksmith is mounted through public APIs only and uses the Memora adapter boundary.
  Verification: build success plus integration coverage for note route load and editor mount.
- [ ] Two users can co-edit the same note body in real time.
  Verification: websocket authorization tests plus Playwright multi-browser collaboration smoke.
- [ ] Yjs body state is persisted in Postgres and survives realtime server restarts.
  Verification: Hocuspocus persistence tests plus restart smoke verification.
- [ ] Image uploads work through Supabase Storage with stable references.
  Verification: Playwright upload and reload coverage plus Vitest validation and boundary tests.
- [ ] The web app runs on Vercel for SaaS with external Hocuspocus.
  Verification: hosted smoke checklist for auth, notes, uploads, and collaboration.
- [ ] `docker compose up` runs `web` and `hocuspocus` for self-host mode against external Supabase.
  Verification: self-host smoke checklist and documented operator steps.

## Out Of Scope For V1

- comments and inline discussions
- billing and subscriptions
- public publishing workflows
- native mobile apps
- AI features
- full local Supabase orchestration inside `docker-compose.yml`
- JSON snapshots or search indexes as canonical note storage
