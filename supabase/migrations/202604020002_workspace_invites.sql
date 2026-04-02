create table if not exists public.workspace_invites (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  email text not null,
  role text not null check (role in ('admin', 'editor', 'viewer')),
  token_hash text not null,
  invited_by uuid not null references public.profiles (id) on delete cascade,
  expires_at timestamptz not null,
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);

create unique index if not exists workspace_invites_token_hash_unique
  on public.workspace_invites (token_hash);

create index if not exists workspace_invites_workspace_created_idx
  on public.workspace_invites (workspace_id, created_at desc);

create index if not exists workspace_invites_workspace_email_idx
  on public.workspace_invites (workspace_id, email);

alter table public.workspace_invites enable row level security;

create policy "workspace_invites_select_owner_admin"
  on public.workspace_invites
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.workspace_members
      where workspace_members.workspace_id = workspace_invites.workspace_id
        and workspace_members.user_id = auth.uid()
        and workspace_members.role in ('owner', 'admin')
    )
  );

create policy "workspace_invites_insert_owner_admin"
  on public.workspace_invites
  for insert
  to authenticated
  with check (
    invited_by = auth.uid()
    and exists (
      select 1
      from public.workspace_members
      where workspace_members.workspace_id = workspace_invites.workspace_id
        and workspace_members.user_id = auth.uid()
        and workspace_members.role in ('owner', 'admin')
    )
  );

create policy "workspace_invites_update_owner_admin"
  on public.workspace_invites
  for update
  to authenticated
  using (
    exists (
      select 1
      from public.workspace_members
      where workspace_members.workspace_id = workspace_invites.workspace_id
        and workspace_members.user_id = auth.uid()
        and workspace_members.role in ('owner', 'admin')
    )
  )
  with check (
    exists (
      select 1
      from public.workspace_members
      where workspace_members.workspace_id = workspace_invites.workspace_id
        and workspace_members.user_id = auth.uid()
        and workspace_members.role in ('owner', 'admin')
    )
  );

create policy "workspace_invites_delete_owner_admin"
  on public.workspace_invites
  for delete
  to authenticated
  using (
    exists (
      select 1
      from public.workspace_members
      where workspace_members.workspace_id = workspace_invites.workspace_id
        and workspace_members.user_id = auth.uid()
        and workspace_members.role in ('owner', 'admin')
    )
  );
