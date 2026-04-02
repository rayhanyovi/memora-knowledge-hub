insert into storage.buckets (id, name, public)
values ('workspace-assets', 'workspace-assets', false)
on conflict (id) do update
set public = excluded.public;

create or replace function public.can_read_workspace_asset(object_name text)
returns boolean
language sql
stable
as $$
  select exists (
    select 1
    from public.documents
    join public.workspace_members
      on workspace_members.workspace_id = documents.workspace_id
    where workspace_members.user_id = auth.uid()
      and documents.workspace_id::text = (storage.foldername(object_name))[1]
      and documents.id::text = (storage.foldername(object_name))[2]
  );
$$;

create or replace function public.can_write_workspace_asset(object_name text)
returns boolean
language sql
stable
as $$
  select exists (
    select 1
    from public.documents
    join public.workspace_members
      on workspace_members.workspace_id = documents.workspace_id
    where workspace_members.user_id = auth.uid()
      and workspace_members.role in ('owner', 'admin', 'editor')
      and documents.workspace_id::text = (storage.foldername(object_name))[1]
      and documents.id::text = (storage.foldername(object_name))[2]
  );
$$;

create policy "workspace_assets_select_member"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'workspace-assets'
    and public.can_read_workspace_asset(name)
  );

create policy "workspace_assets_insert_editor"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'workspace-assets'
    and public.can_write_workspace_asset(name)
  );

create policy "workspace_assets_update_editor"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'workspace-assets'
    and public.can_write_workspace_asset(name)
  )
  with check (
    bucket_id = 'workspace-assets'
    and public.can_write_workspace_asset(name)
  );

create policy "workspace_assets_delete_editor"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'workspace-assets'
    and public.can_write_workspace_asset(name)
  );
