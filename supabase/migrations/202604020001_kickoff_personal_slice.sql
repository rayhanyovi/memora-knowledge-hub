create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  display_name text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('personal', 'team')),
  name text not null,
  slug text,
  created_by uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists workspaces_personal_unique_per_user
  on public.workspaces (created_by)
  where type = 'personal';

create table if not exists public.workspace_members (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null check (role in ('owner', 'admin', 'editor', 'viewer')),
  joined_at timestamptz not null default now(),
  unique (workspace_id, user_id)
);

create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  parent_id uuid references public.documents (id) on delete set null,
  title text not null default 'Untitled',
  icon text,
  cover_image_path text,
  created_by uuid not null references public.profiles (id) on delete cascade,
  updated_by uuid not null references public.profiles (id) on delete cascade,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists documents_workspace_parent_updated_idx
  on public.documents (workspace_id, parent_id, updated_at desc);

create index if not exists documents_workspace_updated_idx
  on public.documents (workspace_id, updated_at desc);

create table if not exists public.document_bodies (
  document_id uuid primary key references public.documents (id) on delete cascade,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  yjs_state bytea not null default '\x',
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles (id) on delete set null
);

drop trigger if exists set_profiles_updated_at on public.profiles;
create trigger set_profiles_updated_at
before update on public.profiles
for each row execute procedure public.set_updated_at();

drop trigger if exists set_workspaces_updated_at on public.workspaces;
create trigger set_workspaces_updated_at
before update on public.workspaces
for each row execute procedure public.set_updated_at();

drop trigger if exists set_documents_updated_at on public.documents;
create trigger set_documents_updated_at
before update on public.documents
for each row execute procedure public.set_updated_at();

drop trigger if exists set_document_bodies_updated_at on public.document_bodies;
create trigger set_document_bodies_updated_at
before update on public.document_bodies
for each row execute procedure public.set_updated_at();

alter table public.profiles enable row level security;
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.documents enable row level security;
alter table public.document_bodies enable row level security;

create policy "profiles_select_own"
  on public.profiles
  for select
  to authenticated
  using (auth.uid() = id);

create policy "profiles_update_own"
  on public.profiles
  for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

create policy "workspaces_select_member"
  on public.workspaces
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.workspace_members
      where workspace_members.workspace_id = workspaces.id
        and workspace_members.user_id = auth.uid()
    )
  );

create policy "workspace_members_select_member"
  on public.workspace_members
  for select
  to authenticated
  using (
    user_id = auth.uid()
    or exists (
      select 1
      from public.workspace_members as current_member
      where current_member.workspace_id = workspace_members.workspace_id
        and current_member.user_id = auth.uid()
    )
  );

create policy "documents_select_member"
  on public.documents
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.workspace_members
      where workspace_members.workspace_id = documents.workspace_id
        and workspace_members.user_id = auth.uid()
    )
  );

create policy "documents_insert_editor"
  on public.documents
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.workspace_members
      where workspace_members.workspace_id = documents.workspace_id
        and workspace_members.user_id = auth.uid()
        and workspace_members.role in ('owner', 'admin', 'editor')
    )
    and created_by = auth.uid()
    and updated_by = auth.uid()
  );

create policy "documents_update_editor"
  on public.documents
  for update
  to authenticated
  using (
    exists (
      select 1
      from public.workspace_members
      where workspace_members.workspace_id = documents.workspace_id
        and workspace_members.user_id = auth.uid()
        and workspace_members.role in ('owner', 'admin', 'editor')
    )
  )
  with check (
    exists (
      select 1
      from public.workspace_members
      where workspace_members.workspace_id = documents.workspace_id
        and workspace_members.user_id = auth.uid()
        and workspace_members.role in ('owner', 'admin', 'editor')
    )
  );

create policy "document_bodies_select_member"
  on public.document_bodies
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.workspace_members
      where workspace_members.workspace_id = document_bodies.workspace_id
        and workspace_members.user_id = auth.uid()
    )
  );

create policy "document_bodies_insert_editor"
  on public.document_bodies
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.workspace_members
      where workspace_members.workspace_id = document_bodies.workspace_id
        and workspace_members.user_id = auth.uid()
        and workspace_members.role in ('owner', 'admin', 'editor')
    )
  );

create policy "document_bodies_update_editor"
  on public.document_bodies
  for update
  to authenticated
  using (
    exists (
      select 1
      from public.workspace_members
      where workspace_members.workspace_id = document_bodies.workspace_id
        and workspace_members.user_id = auth.uid()
        and workspace_members.role in ('owner', 'admin', 'editor')
    )
  )
  with check (
    exists (
      select 1
      from public.workspace_members
      where workspace_members.workspace_id = document_bodies.workspace_id
        and workspace_members.user_id = auth.uid()
        and workspace_members.role in ('owner', 'admin', 'editor')
    )
  );
