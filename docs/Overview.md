# Memora Overview

## What Memora Is

Memora is an open-source knowledge hub for personal notes and collaborative documentation. Product-wise, it sits between Obsidian and Notion:

- like Obsidian, it should feel fast, note-centric, and useful for personal knowledge work
- like Notion, it should support teams, shared workspaces, and live collaboration

Memora does not build a rich-text editor from scratch. It wraps **Blocksmith** as its editor engine, then adds the application layer that Blocksmith intentionally does not own: accounts, workspaces, permissions, document trees, invites, storage, deployment modes, and operational tooling.

## The Problem Memora Solves

Most note tools force a tradeoff:

- local-first apps are great for personal thinking but weak for structured multi-user collaboration
- managed SaaS tools are strong on collaboration but lock teams into one hosting model and one product boundary
- editor engines are reusable, but they do not solve the product concerns around multi-note organization, identity, and governance

Memora is meant to solve that gap by combining:

- a block-based editing experience powered by Blocksmith
- personal and team workspaces in one product model
- real-time collaborative note editing
- a dual deployment model: managed SaaS and self-hosted

## Product Boundary

### Blocksmith Owns

- the block-based editor UI and editing behavior
- block extensions, slash commands, page mentions, and toolbar behavior
- collaboration-aware editor integration through Yjs + Hocuspocus adapters

### Memora Owns

- authentication and account bootstrap
- personal and team workspace lifecycle
- workspace membership and roles
- note metadata and hierarchical organization
- invite and sharing flows
- file and image storage
- deployment modes and environment behavior
- access control across app routes, DB reads/writes, and realtime connections

This separation matters. Memora should consume Blocksmith only through its public APIs and should not depend on Blocksmith internals.

## Core Product Model

### Accounts

Every user has one account backed by Supabase Auth. After first login, Memora creates the user profile and a default personal workspace.

### Workspaces

Memora v1 supports two workspace types:

- `personal`: private-by-default workspace created automatically for each account
- `team`: collaborative workspace created explicitly and shared with invited members

Users can belong to multiple workspaces. The active workspace determines which notes are visible in the sidebar and which permissions apply.

### Notes

Each note is a document with:

- metadata stored by Memora in Postgres
- body content edited through Blocksmith
- hierarchical placement using `parent_id`

There is no separate folder model in v1. A “folder-like” structure is achieved by nesting documents under other documents.

## Primary User Flows

### 1. Sign In And Bootstrap

1. The user signs in with Supabase Auth through password, Google OAuth, or magic link.
2. Memora creates or syncs the user profile.
3. If this is the user’s first login, Memora creates:
   - a personal workspace
   - membership with `owner` role
   - one starter note
4. The user lands inside their personal workspace.

### 2. Create Or Join A Workspace

1. The user creates a new team workspace, or receives an invite link.
2. Accepting the invite creates a membership record.
3. The workspace becomes selectable in the app shell.

### 3. Create And Organize Notes

1. Inside a workspace, the user creates a new note.
2. The note appears in the sidebar tree.
3. The user can rename it, move it under another note, set an icon, and add a cover.

### 4. Edit A Note

1. The note route loads the note metadata from Memora.
2. Memora mounts Blocksmith for the note body.
3. Blocksmith connects to the collaboration backend for the live document state.
4. File and image blocks upload through Memora’s storage adapter.

### 5. Collaborate Live

1. Two or more members open the same note.
2. Their clients join the same Hocuspocus room.
3. Yjs merges changes in real time.
4. Awareness data powers collaborator presence and active user indicators.

## Why The Architecture Looks This Way

Memora v1 standardizes on:

- **Next.js 16 fullstack** for the product shell, routes, and server-side mutations
- **Supabase** for auth, relational data, and storage
- **Hocuspocus + Yjs** for collaborative note bodies
- **Vercel** for SaaS web deployment
- **Docker Compose** for self-hosted development and operations

This is not an arbitrary split. Blocksmith already exposes Hocuspocus/Yjs persistence adapters, so the lowest-risk way to ship collaborative editing is to keep that model intact and wrap it with Memora-specific auth, workspace rules, and storage policy.

## Deployment Modes

Memora supports one codebase with two runtime modes:

- `saas`: Memora web app deployed on Vercel, connected to hosted Supabase, with Hocuspocus running as a separate Node service
- `self_host`: Memora web app and Hocuspocus run through Docker Compose, while Supabase is still treated as an external dependency in v1

Important: `self_host` in v1 does **not** mean “ship a full local Supabase stack in the same compose file.” That is a later roadmap item.

## What Is In Scope For V1

- account sign-in through password, Google, and magic link, plus profile bootstrap
- personal and team workspaces
- invite-based workspace membership
- hierarchical notes
- note title, icon, and cover metadata
- Blocksmith-based note editing
- real-time collaboration for note bodies
- Supabase-backed asset uploads
- SaaS and self-host deployment documentation

## What Is Explicitly Out Of Scope For V1

- comments and inline discussions
- billing and subscriptions
- advanced publishing or public docs sites
- full offline sync strategy beyond client cache
- local Supabase bundled in Docker Compose
- search indexing and AI retrieval pipelines
- JSON snapshots as the source of truth for note bodies

## Success Criteria

Memora v1 is successful when:

- a first-time user can sign in and immediately get a working personal workspace
- a team can share one workspace and co-edit the same note live
- note metadata stays governed by Memora while note bodies stay governed by Yjs
- the same architecture can run as a hosted product or a self-hosted deployment
- new contributors can understand the product boundary and implementation direction quickly
