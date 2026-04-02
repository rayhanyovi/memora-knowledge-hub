create policy "workspace_members_update_owner_admin"
  on public.workspace_members
  for update
  to authenticated
  using (
    workspace_members.role <> 'owner'
    and workspace_members.user_id <> auth.uid()
    and exists (
      select 1
      from public.workspace_members as current_member
      where current_member.workspace_id = workspace_members.workspace_id
        and current_member.user_id = auth.uid()
        and current_member.role in ('owner', 'admin')
    )
  )
  with check (
    role in ('admin', 'editor', 'viewer')
    and user_id <> auth.uid()
    and exists (
      select 1
      from public.workspace_members as current_member
      where current_member.workspace_id = workspace_members.workspace_id
        and current_member.user_id = auth.uid()
        and current_member.role in ('owner', 'admin')
    )
  );
