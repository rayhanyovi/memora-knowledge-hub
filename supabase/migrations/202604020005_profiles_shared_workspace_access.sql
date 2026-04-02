drop policy if exists "profiles_select_own" on public.profiles;

create policy "profiles_select_self_or_shared_member"
  on public.profiles
  for select
  to authenticated
  using (
    auth.uid() = id
    or exists (
      select 1
      from public.workspace_members as subject_membership
      join public.workspace_members as current_membership
        on current_membership.workspace_id = subject_membership.workspace_id
      where subject_membership.user_id = profiles.id
        and current_membership.user_id = auth.uid()
    )
  );
