-- ADR-0035: the admins' review list. A shared lesson that nobody declined, the oldest first, with the author's name,
-- which `members` shows to no one else. Refuses a caller who is not an admin now (ON022, server/sqlstates.ts).

create function public.lessons_to_review() returns table (id uuid, title text, shared_at timestamptz, author_name text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (select private.is_admin()) then
    raise exception using errcode = 'ON022', message = 'the caller is not an admin';
  end if;
  return query
    select l.id, l.title, l.shared_at, coalesce(nullif(btrim(m.display_name), ''), nullif(btrim(m.nickname), ''), '')
    from public.lessons l
    left join public.members m on m.id = l.created_by
    where l.status = 'shared' and l.declined_at is null and not l.is_deleted
    order by l.shared_at, l.id;
end $$;

revoke all on function public.lessons_to_review() from public, anon, service_role;
grant execute on function public.lessons_to_review() to authenticated;
