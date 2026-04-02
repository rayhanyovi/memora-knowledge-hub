create index if not exists workspace_members_user_workspace_role_idx
  on public.workspace_members (user_id, workspace_id, role);

create index if not exists workspace_invites_workspace_pending_created_idx
  on public.workspace_invites (workspace_id, created_at desc)
  where accepted_at is null;

create index if not exists documents_workspace_active_order_idx
  on public.documents (
    workspace_id,
    archived_at,
    position asc,
    created_at asc,
    updated_at desc
  );
