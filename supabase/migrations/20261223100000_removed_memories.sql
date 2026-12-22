-- The select policy hides a removed memory from its member, so a run and the tidy-up cannot read what the learner removed.
-- This function returns the caller's own removed memories since an instant, newest first: the text and the time, nothing else.
create function public.companion_removed_memories(p_since timestamptz, p_limit integer)
returns table (body text, deleted_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select m.body, m.deleted_at
  from public.companion_memories m
  where m.member_id = (select auth.uid()) and (select private.is_active_member())
    and m.is_deleted and m.deleted_at >= p_since
  order by m.deleted_at desc, m.id
  limit least(greatest(p_limit, 0), 500)
$$;

revoke all on function public.companion_removed_memories(timestamptz, integer) from public, anon, service_role;
grant execute on function public.companion_removed_memories(timestamptz, integer) to authenticated;
