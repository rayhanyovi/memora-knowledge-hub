create unique index if not exists workspace_invites_workspace_email_pending_unique
  on public.workspace_invites (workspace_id, email)
  where accepted_at is null;
