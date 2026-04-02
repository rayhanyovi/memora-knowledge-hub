alter table public.documents
add column if not exists position double precision not null default 0;

create index if not exists documents_workspace_parent_position_idx
  on public.documents (
    workspace_id,
    parent_id,
    archived_at,
    position asc,
    updated_at desc
  );

create index if not exists documents_workspace_archived_updated_idx
  on public.documents (
    workspace_id,
    archived_at,
    updated_at desc
  );
