# Memora Technical Plan

## 1. Technical Summary

Memora is a Next.js 16 fullstack application that wraps `@blocksmith/editor` into a multi-workspace note product.

The v1 architecture is intentionally split into two planes:

- **application plane**: accounts, workspaces, note metadata, roles, invites, storage, page shell, and HTTP mutations
- **document plane**: collaborative note body state powered by Yjs and synchronized through Hocuspocus

This keeps Memora aligned with the editor engine that already exists in `../blocksmith` while giving the product a clean ownership boundary.

## 2. Primary Architecture Decisions

### 2.1 App Stack

- **Framework:** Next.js `16.2.2` with App Router
- **UI runtime:** React `19.2.4`
- **UI system:** `shadcn/ui` as the application component foundation
- **UI styling:** Tailwind CSS underneath `shadcn/ui`
- **Mutations:** Server Actions for trusted product operations such as workspace creation, note CRUD, invites, and metadata updates
- **Database/Auth/Storage:** Supabase
- **Collaborative editing:** Hocuspocus + Yjs
- **Editor engine:** `@blocksmith/editor`
- **Deployment:** Vercel for web, separate Node deployment for Hocuspocus, Docker Compose for self-hosted web + realtime

### 2.2 Why Hocuspocus + Yjs Is The v1 Realtime Standard

Memora explicitly does **not** use Supabase Realtime as the primary editor sync transport in v1.

Reasoning:

- Blocksmith already exposes `createHocuspocusPersistenceAdapter(...)`
- Hocuspocus is built around hooks like `onAuthenticate`, `onLoadDocument`, and `onStoreDocument`
- Hocuspocus persistence guidance treats Yjs documents and update history as the real source of truth, not permanent JSON serialization
- Vercel documents that Vercel Functions do not act as WebSocket servers, so the realtime server must run separately from the Vercel-hosted Next.js app

References:

- Hocuspocus hooks: <https://tiptap.dev/docs/hocuspocus/server/hooks>
- Hocuspocus persistence: <https://tiptap.dev/docs/hocuspocus/guides/persistence>
- Vercel limits: <https://vercel.com/docs/limits/overview>

### 2.3 Blocksmith Integration Contract

Memora treats Blocksmith as an external package and uses only its public exports:

- `@blocksmith/editor`
- `@blocksmith/editor/addons`
- `@blocksmith/editor/styles.css`

Memora must not import from Blocksmith internal source paths. That keeps Blocksmith reusable and prevents Memora from coupling to non-public implementation details.

### 2.4 UI System Contract

Memora standardizes on `shadcn/ui` for product UI primitives and app-shell components.

Implications:

- app-level UI such as dialogs, dropdowns, forms, sheets, tables, tabs, and sidebar pieces should be built from `shadcn/ui`
- Tailwind remains the styling layer, but `shadcn/ui` defines the shared component baseline
- Memora should preserve a consistent visual system across auth screens, workspace management, settings, and note-shell UI
- where Blocksmith add-ons already use shadcn-style primitives internally, Memora should align with that approach rather than introducing a second component system

### 2.5 Theme Token Contract

Memora uses one shared semantic token system for both `shadcn/ui` components and custom product UI.

Rules:

- the token set below is the source of truth for Memora v1
- light mode is defined on `:root`
- dark mode is enabled through the `.dark` class
- Tailwind utility usage should resolve through semantic tokens such as `bg-background`, `text-foreground`, `border-border`, `bg-sidebar`, and `text-muted-foreground`
- components should avoid hardcoded color values when a semantic token already exists
- font usage should follow the declared token stack: sans for app UI, serif for long-form editorial accents, mono for code and technical content
- radius and shadow usage should follow the shared token scale instead of per-component custom values unless there is a strong product reason

Implementation expectation:

- define these tokens in the global stylesheet
- expose them through Tailwind v4 `@theme inline`
- keep `shadcn/ui` components aligned with these variables rather than a second token registry

Source-of-truth token set:

```css
:root {
  --background: hsl(0 0% 100%);
  --foreground: hsl(0 0% 20%);
  --card: hsl(0 0% 100%);
  --card-foreground: hsl(0 0% 20%);
  --popover: hsl(0 0% 100%);
  --popover-foreground: hsl(0 0% 20%);
  --primary: hsl(217 91% 59%);
  --primary-foreground: hsl(0 0% 100%);
  --secondary: hsl(0 0% 96%);
  --secondary-foreground: hsl(216 15% 35%);
  --muted: hsl(0 0% 97%);
  --muted-foreground: hsl(220 8% 46%);
  --accent: hsl(202 100% 93%);
  --accent-foreground: hsl(225 64% 33%);
  --destructive: hsl(0 86% 61%);
  --border: hsl(218 26% 92%);
  --input: hsl(218 26% 92%);
  --ring: hsl(217 91% 59%);
  --chart-1: hsl(217 91% 59%);
  --chart-2: hsl(221 86% 54%);
  --chart-3: hsl(224 77% 48%);
  --chart-4: hsl(226 71% 40%);
  --chart-5: hsl(225 64% 33%);
  --sidebar: hsl(0 0% 97%);
  --sidebar-foreground: hsl(0 0% 4%);
  --sidebar-primary: hsl(0 0% 9%);
  --sidebar-primary-foreground: hsl(0 0% 97%);
  --sidebar-accent: hsl(0 0% 96%);
  --sidebar-accent-foreground: hsl(0 0% 9%);
  --sidebar-border: hsl(0 0% 89%);
  --sidebar-ring: hsl(0 0% 63%);

  --font-sans: 'Geist', 'Geist Fallback', ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, 'Noto Sans', sans-serif, 'Apple Color Emoji', 'Segoe UI Emoji', 'Segoe UI Symbol', 'Noto Color Emoji';
  --font-serif: Source Serif 4, serif;
  --font-mono: JetBrains Mono, monospace;

  --radius: 0.375rem;

  --shadow-2xs: 0 1px 3px 0px hsl(0 0% 0% / 0.05);
  --shadow-xs: 0 1px 3px 0px hsl(0 0% 0% / 0.05);
  --shadow-sm: 0 1px 3px 0px hsl(0 0% 0% / 0.10), 0 1px 2px -1px hsl(0 0% 0% / 0.10);
  --shadow: 0 1px 3px 0px hsl(0 0% 0% / 0.10), 0 1px 2px -1px hsl(0 0% 0% / 0.10);
  --shadow-md: 0 1px 3px 0px hsl(0 0% 0% / 0.10), 0 2px 4px -1px hsl(0 0% 0% / 0.10);
  --shadow-lg: 0 1px 3px 0px hsl(0 0% 0% / 0.10), 0 4px 6px -1px hsl(0 0% 0% / 0.10);
  --shadow-xl: 0 1px 3px 0px hsl(0 0% 0% / 0.10), 0 8px 10px -1px hsl(0 0% 0% / 0.10);
  --shadow-2xl: 0 1px 3px 0px hsl(0 0% 0% / 0.25);
}

.dark {
  --background: hsl(0 0% 9%);
  --foreground: hsl(0 0% 89%);
  --card: hsl(0 0% 15%);
  --card-foreground: hsl(0 0% 89%);
  --popover: hsl(0 0% 15%);
  --popover-foreground: hsl(0 0% 89%);
  --primary: hsl(217 91% 59%);
  --primary-foreground: hsl(0 0% 100%);
  --secondary: hsl(0 0% 15%);
  --secondary-foreground: hsl(0 0% 89%);
  --muted: hsl(0 0% 15%);
  --muted-foreground: hsl(0 0% 64%);
  --accent: hsl(225 64% 33%);
  --accent-foreground: hsl(214 100% 87%);
  --destructive: hsl(0 86% 61%);
  --border: hsl(0 0% 25%);
  --input: hsl(0 0% 25%);
  --ring: hsl(217 91% 59%);
  --chart-1: hsl(213 90% 67%);
  --chart-2: hsl(217 91% 59%);
  --chart-3: hsl(221 86% 54%);
  --chart-4: hsl(224 77% 48%);
  --chart-5: hsl(226 71% 40%);
  --sidebar: hsl(240 9% 10%);
  --sidebar-foreground: hsl(0 0% 99%);
  --sidebar-primary: hsl(225 82% 49%);
  --sidebar-primary-foreground: hsl(0 0% 99%);
  --sidebar-accent: hsl(240 6% 16%);
  --sidebar-accent-foreground: hsl(0 0% 99%);
  --sidebar-border: hsl(0 0% 100% / 0.1);
  --sidebar-ring: hsl(240 5% 46%);

  --shadow-2xs: 0 1px 3px 0px hsl(0 0% 0% / 0.05);
  --shadow-xs: 0 1px 3px 0px hsl(0 0% 0% / 0.05);
  --shadow-sm: 0 1px 3px 0px hsl(0 0% 0% / 0.10), 0 1px 2px -1px hsl(0 0% 0% / 0.10);
  --shadow: 0 1px 3px 0px hsl(0 0% 0% / 0.10), 0 1px 2px -1px hsl(0 0% 0% / 0.10);
  --shadow-md: 0 1px 3px 0px hsl(0 0% 0% / 0.10), 0 2px 4px -1px hsl(0 0% 0% / 0.10);
  --shadow-lg: 0 1px 3px 0px hsl(0 0% 0% / 0.10), 0 4px 6px -1px hsl(0 0% 0% / 0.10);
  --shadow-xl: 0 1px 3px 0px hsl(0 0% 0% / 0.10), 0 8px 10px -1px hsl(0 0% 0% / 0.10);
  --shadow-2xl: 0 1px 3px 0px hsl(0 0% 0% / 0.25);
}

@theme inline {
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --color-card: var(--card);
  --color-card-foreground: var(--card-foreground);
  --color-popover: var(--popover);
  --color-popover-foreground: var(--popover-foreground);
  --color-primary: var(--primary);
  --color-primary-foreground: var(--primary-foreground);
  --color-secondary: var(--secondary);
  --color-secondary-foreground: var(--secondary-foreground);
  --color-muted: var(--muted);
  --color-muted-foreground: var(--muted-foreground);
  --color-accent: var(--accent);
  --color-accent-foreground: var(--accent-foreground);
  --color-destructive: var(--destructive);
  --color-border: var(--border);
  --color-input: var(--input);
  --color-ring: var(--ring);
  --color-chart-1: var(--chart-1);
  --color-chart-2: var(--chart-2);
  --color-chart-3: var(--chart-3);
  --color-chart-4: var(--chart-4);
  --color-chart-5: var(--chart-5);
  --color-sidebar: var(--sidebar);
  --color-sidebar-foreground: var(--sidebar-foreground);
  --color-sidebar-primary: var(--sidebar-primary);
  --color-sidebar-primary-foreground: var(--sidebar-primary-foreground);
  --color-sidebar-accent: var(--sidebar-accent);
  --color-sidebar-accent-foreground: var(--sidebar-accent-foreground);
  --color-sidebar-border: var(--sidebar-border);
  --color-sidebar-ring: var(--sidebar-ring);

  --font-sans: var(--font-sans);
  --font-mono: var(--font-mono);
  --font-serif: var(--font-serif);

  --radius-sm: calc(var(--radius) - 4px);
  --radius-md: calc(var(--radius) - 2px);
  --radius-lg: var(--radius);
  --radius-xl: calc(var(--radius) + 4px);

  --shadow-2xs: var(--shadow-2xs);
  --shadow-xs: var(--shadow-xs);
  --shadow-sm: var(--shadow-sm);
  --shadow: var(--shadow);
  --shadow-md: var(--shadow-md);
  --shadow-lg: var(--shadow-lg);
  --shadow-xl: var(--shadow-xl);
  --shadow-2xl: var(--shadow-2xl);
}
```

## 3. Runtime Modes

Memora runtime mode is controlled by:

```env
NEXT_PUBLIC_MEMORA_MODE=saas
```

Allowed values:

- `saas`
- `self_host`

### `saas`

- web app deployed on Vercel
- Supabase project is managed/hosted
- Hocuspocus runs as an external Node service
- production defaults assume public URLs and managed secrets

### `self_host`

- web app runs in Docker
- Hocuspocus runs in Docker
- Supabase is still external or already provisioned by the operator
- defaults assume local/private origins and operational control by the operator

Important: mode changes deployment assumptions and environment defaults. It does **not** change the data model or remove Supabase from the architecture.

## 4. Required Environment Variables

```env
NEXT_PUBLIC_MEMORA_MODE=saas
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
NEXT_PUBLIC_MEMORA_HOCUSPOCUS_URL=
HOCUSPOCUS_ALLOWED_ORIGINS=
```

Recommended additional server-only variables:

```env
SUPABASE_DB_URL=
HOCUSPOCUS_PORT=1234
HOCUSPOCUS_HOST=0.0.0.0
APP_URL=
```

Environment semantics:

- `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are required by the web app
- `SUPABASE_SERVICE_ROLE_KEY` is server-only and used for privileged backend operations
- `NEXT_PUBLIC_MEMORA_HOCUSPOCUS_URL` is the browser websocket endpoint
- `HOCUSPOCUS_ALLOWED_ORIGINS` is enforced by the realtime server

Fallback expectation:

- missing required env must not crash the entire app shell
- auth, bootstrap, editor, and asset routes should render explicit fallback states or return configuration errors when the required env set is incomplete
- route protection should degrade safely to unauthenticated behavior when auth config is unavailable

## 5. Route And UI Surface

### Canonical App Route

```text
/app/[workspaceId]/notes/[documentId]
```

Rules:

- URLs are ID-based in v1
- the sidebar owns the hierarchical note tree
- note titles are mutable and must not be used as canonical routing identifiers

### High-Level Screens

- auth entry
- workspace switcher
- workspace home / starter note redirect
- note route with sidebar + editor shell
- workspace settings and member management
- invite acceptance route

### Core Mutation Surface

Memora v1 should keep the product mutation surface small and explicit. The main Server Actions are:

- `bootstrapUser()` to create the profile, personal workspace, owner membership, and starter note
- `createWorkspace(name)` to create a team workspace
- `createWorkspaceInvite(workspaceId, email, role)` to issue invite links
- `acceptWorkspaceInvite(token)` to validate and consume an invite
- `createDocument(workspaceId, parentId?)` to create a note
- `renameDocument(documentId, title)` to update note title metadata
- `moveDocument(documentId, parentId?)` to reorder the note tree
- `archiveDocument(documentId)` to soft-delete a note
- `updateDocumentMeta(documentId, patch)` to update icon and cover metadata

Rule:

- all of these operations enforce role checks in the app layer before they reach the database

## 6. Data Model

## 6.1 Roles

Workspace roles:

- `owner`
- `admin`
- `editor`
- `viewer`

Permission baseline:

- `owner`: full control, including delete workspace and transfer ownership later if added
- `admin`: manage members and content, but not destroy ownership semantics
- `editor`: create and edit notes, cannot manage workspace membership
- `viewer`: read-only access

Suggested action matrix:

| Action | Owner | Admin | Editor | Viewer |
| --- | --- | --- | --- | --- |
| Read workspace and notes | Yes | Yes | Yes | Yes |
| Create notes | Yes | Yes | Yes | No |
| Edit note metadata | Yes | Yes | Yes | No |
| Edit note body | Yes | Yes | Yes | No |
| Archive notes | Yes | Yes | Yes | No |
| Invite members | Yes | Yes | No | No |
| Change member roles | Yes | Yes | No | No |
| Delete workspace | Yes | No | No | No |

## 6.2 Tables

### `profiles`

Purpose: public account profile data mirrored from `auth.users`.

Suggested columns:

- `id uuid primary key` references `auth.users.id`
- `email text not null`
- `display_name text null`
- `avatar_url text null`
- `created_at timestamptz not null default now()`
- `updated_at timestamptz not null default now()`

Notes:

- created by auth bootstrap trigger or first-login server action
- one row per user

### `workspaces`

Purpose: top-level tenancy boundary.

Suggested columns:

- `id uuid primary key`
- `type text not null check (type in ('personal','team'))`
- `name text not null`
- `slug text null`
- `created_by uuid not null`
- `created_at timestamptz not null default now()`
- `updated_at timestamptz not null default now()`

Rules:

- each user gets one personal workspace on first login
- team workspaces are created explicitly
- `slug` can exist for future use, but routing remains ID-based in v1

### `workspace_members`

Purpose: workspace access control.

Suggested columns:

- `id uuid primary key`
- `workspace_id uuid not null`
- `user_id uuid not null`
- `role text not null check (role in ('owner','admin','editor','viewer'))`
- `joined_at timestamptz not null default now()`

Constraints:

- unique `(workspace_id, user_id)`

Recommended indexes:

- `(user_id, workspace_id, role)` for workspace switcher lookups and shared-workspace profile checks

### `workspace_invites`

Purpose: invite-driven team access.

Suggested columns:

- `id uuid primary key`
- `workspace_id uuid not null`
- `email text not null`
- `role text not null check (role in ('admin','editor','viewer'))`
- `token_hash text not null`
- `invited_by uuid not null`
- `expires_at timestamptz not null`
- `accepted_at timestamptz null`
- `created_at timestamptz not null default now()`

Rules:

- invite links are one-time use
- raw tokens are never stored
- accepting an invite creates a `workspace_members` row

Recommended indexes:

- unique `(token_hash)`
- `(workspace_id, email)` where `accepted_at is null`
- `(workspace_id, created_at desc)` where `accepted_at is null`

### `documents`

Purpose: note metadata and tree structure.

Suggested columns:

- `id uuid primary key`
- `workspace_id uuid not null`
- `parent_id uuid null`
- `position double precision not null default 0`
- `title text not null default 'Untitled'`
- `icon text null`
- `cover_image_path text null`
- `created_by uuid not null`
- `updated_by uuid not null`
- `archived_at timestamptz null`
- `created_at timestamptz not null default now()`
- `updated_at timestamptz not null default now()`

Rules:

- no separate folder type in v1
- tree hierarchy is represented only by `parent_id`
- `parent_id` must reference a document in the same workspace
- sibling note ordering is stored in `position`
- the default tree query filters `archived_at is null` and orders by `position asc`, then `updated_at desc` as a stable fallback

Recommended indexes:

- `(workspace_id, archived_at, position asc, created_at asc, updated_at desc)` for full workspace tree hydration
- `(workspace_id, parent_id, archived_at, position asc, updated_at desc)`
- `(workspace_id, archived_at, updated_at desc)`

### `document_bodies`

Purpose: canonical collaborative note body persistence.

Suggested columns:

- `document_id uuid primary key`
- `workspace_id uuid not null`
- `yjs_state bytea not null`
- `updated_at timestamptz not null default now()`
- `updated_by uuid null`

Notes:

- this table stores the canonical Yjs binary state for the note body
- JSON snapshots are not the source of truth in v1
- if a JSON read model is added later for indexing or previews, it is derived data

## 6.3 Storage

Supabase Storage is used for uploaded assets.

Recommended bucket strategy:

- bucket: `workspace-assets` as a private bucket
- path pattern: `{workspaceId}/{documentId}/{uuid}-{filename}`

Storage access rules:

- reads are allowed only to workspace members whose workspace and document match the first two path segments
- writes are allowed only to `owner`, `admin`, and `editor` roles for assets inside a document they can access

The editor should store stable asset references, not raw files. In practice, the Memora upload adapter should return a durable reference backed by Supabase Storage, and the rendered editor resolves that reference consistently after reload.

## 7. Realtime And Persistence Design

## 7.1 Room Naming

Each collaborative note maps to one Hocuspocus room:

```text
workspace/{workspaceId}/document/{documentId}
```

This naming format gives the realtime layer enough context to:

- validate workspace membership
- separate documents cleanly
- support future room-level analytics or moderation

## 7.2 Client Connection Flow

1. User opens `/app/[workspaceId]/notes/[documentId]`.
2. Next.js loads note metadata from Supabase.
3. Client mounts Blocksmith with `createHocuspocusPersistenceAdapter(...)`.
4. Client passes the Supabase session token to Hocuspocus.
5. Hocuspocus `onAuthenticate` verifies:
   - the token is valid
   - the target workspace exists
   - the user is a member
   - the requested note belongs to that workspace
6. If valid, the user joins the room and awareness starts.

## 7.3 Server Persistence Flow

Hocuspocus server responsibilities:

- `onAuthenticate`: validate Supabase JWT and derive user context
- `onLoadDocument`: load Yjs binary state from `document_bodies`
- `onStoreDocument`: debounce and persist the current Yjs state back to `document_bodies`
- optional `onChange`: emit logs or metrics, but not as the primary persistence hook

Persistence rule:

- `document_bodies.yjs_state` is the canonical note body
- browser IndexedDB remains a local cache only
- restarting Hocuspocus must not lose data

## 7.4 IndexedDB Role

Blocksmith already supports IndexedDB caching on the client. In Memora:

- IndexedDB improves perceived startup and offline tolerance
- IndexedDB is not authoritative
- server state in Postgres wins if cache and server diverge

## 8. Feature Flows

## 8.1 First Login Bootstrap

1. User authenticates with Supabase Auth.
2. Server ensures `profiles` row exists.
3. Server checks whether the user already has a personal workspace.
4. If not, create:
   - personal workspace
   - owner membership
   - starter note in `documents`
   - starter `document_bodies` row with an empty Yjs doc
5. Redirect to the starter note route.

## 8.2 Workspace Creation

1. Authenticated user submits workspace name.
2. Server Action creates `workspaces` row with `type='team'`.
3. Server Action inserts `workspace_members` owner record.
4. UI switches active workspace and creates optional starter note.

## 8.3 Invite Acceptance

1. Existing member creates an invite for an email and target role.
2. App sends or displays a share link with the raw token.
3. Invite accept route validates token hash, expiry, and email match policy.
4. On success, create or update the member row and mark invite accepted.

## 8.4 Note Tree CRUD

Create:

1. User creates a note under a workspace or parent note.
2. Server inserts `documents` metadata row.
3. Server inserts empty `document_bodies` row.
4. Sidebar refreshes and navigates to the new route.

Rename:

1. Title edit triggers a Server Action.
2. Only metadata updates in `documents`.

Move:

1. User selects a new parent note.
2. Server validates same-workspace constraint and prevents invalid ancestry.
3. `parent_id` updates.

Delete or archive:

1. Prefer soft-delete via `archived_at` in v1 for safer recovery.
2. Hidden notes are excluded from the default tree.
3. Memora v1 currently ships an explicit no-restore policy in the product shell instead of a restore flow.

## 8.5 Title, Icon, And Cover

- title, icon, and cover are metadata concerns handled by Memora, not Yjs
- changes write to `documents`
- the note body remains unaffected
- cover images should use Supabase Storage paths, not embedded blobs

## 8.6 Blocksmith Mount

The note page composes:

- workspace shell
- note metadata header
- Blocksmith editor body
- collaborator status UI

Blocksmith receives:

- `documentId`
- note references for page mentions and internal links
- Memora file upload adapter
- Hocuspocus persistence adapter
- collaboration user metadata

## 8.7 Image Upload

1. User inserts an image block.
2. Memora upload adapter uploads the file to Supabase Storage.
3. Adapter returns a stable reference usable by Blocksmith.
4. The reference is stored in document content through the editor operation, not as base64 payload.

## 8.8 Access Control

### App Layer

- protected routes require a valid Supabase session
- workspace pages require workspace membership
- Server Actions enforce role checks before any mutation

### Database Layer

Use Supabase RLS on:

- `workspaces`
- `workspace_members`
- `workspace_invites`
- `documents`
- `document_bodies`

Minimum policy shape:

- members can read workspace-scoped content
- owners/admins can manage members and invites
- editors can mutate documents
- viewers are read-only

### Realtime Layer

Hocuspocus auth is not optional. The websocket server must repeat the membership check because DB RLS does not automatically protect a standalone websocket service.

## 9. Suggested Next.js Structure

Suggested product modules:

- `app/(auth)` for sign-in and auth callbacks
- `app/app/[workspaceId]/notes/[documentId]` for the main note experience
- `app/app/[workspaceId]/settings` for workspace settings
- `app/invite/[token]` for invite acceptance
- `src/lib/supabase` for clients and helpers
- `src/lib/authz` for role checks
- `src/lib/blocksmith` for integration adapters only
- `src/actions` for Server Actions
- `src/components` for shell and product UI

Suggested integration rule:

- product data fetch and mutation live in Memora
- editor rendering lives in Blocksmith
- adapters are the only bridge between them

## 10. Deployment Plan

## 10.1 SaaS Deployment

Web:

- deploy Next.js app to Vercel
- configure runtime env vars in Vercel

Realtime:

- deploy Hocuspocus as a separate Node service
- expose a websocket URL used by `NEXT_PUBLIC_MEMORA_HOCUSPOCUS_URL`

Backend:

- use hosted Supabase for auth, DB, and storage

## 10.2 Self-Hosted Deployment

`docker-compose.yml` v1 should run:

- `web` on port `3000`
- `hocuspocus` on port `1234`

v1 assumption:

- Supabase remains external or already provisioned by the operator

Rationale:

- this keeps self-hosting realistic without turning v1 into a full platform packaging effort
- a future milestone can add optional local Supabase orchestration

## 10.3 Docker Notes

Recommended files for the later implementation:

- `Dockerfile` for Next.js standalone output
- `docker-compose.yml` for `web` + `hocuspocus`
- `.env.example` documenting both modes

## 11. Test And Acceptance Plan

### Mode And Configuration

- verify app boots with `NEXT_PUBLIC_MEMORA_MODE=saas`
- verify app boots with `NEXT_PUBLIC_MEMORA_MODE=self_host`
- verify the app points to the expected Hocuspocus endpoint per environment

### Auth And Bootstrap

- first login creates `profiles`, personal workspace, membership, starter note, and starter body
- repeat login does not duplicate the personal workspace

### Workspace Security

- non-members cannot access workspace routes
- viewers cannot mutate notes
- editors cannot manage members
- owners/admins can invite users and manage membership according to policy

### Note Tree

- create nested notes under the same workspace
- rename notes
- move notes between parents in the same workspace
- prevent invalid cross-workspace or circular moves

### Collaboration

- two browsers on one note show live body sync
- awareness correctly reports active collaborators
- Hocuspocus rejects invalid or unauthorized connections

### Persistence

- note body survives Hocuspocus restart
- Yjs binary reloads correctly from Postgres
- local cache does not overwrite newer canonical server state

### Assets

- image upload returns a stable reference
- uploaded image still renders after reload
- unauthorized users cannot upload into another workspace’s namespace

### Self-Host

- `docker compose up` starts both services
- web app can reach Supabase and Hocuspocus from the compose environment

## 12. Explicit Non-Goals For v1

- comments and inline discussions
- native mobile apps
- billing and subscription control
- public publishing workflows
- AI features
- full local Supabase stack in Docker Compose
- derived JSON snapshots or search indexes as canonical note storage

## 13. Open-Source Contributor Guidance

Contributors should assume:

- Blocksmith is the editor dependency, not the product shell
- Yjs binary persistence is required, not optional
- Supabase RLS and Hocuspocus auth must stay aligned
- deployment mode differences must not fork the product model

If a proposed change breaks one of those assumptions, it should be treated as an architectural change, not a routine feature addition.
