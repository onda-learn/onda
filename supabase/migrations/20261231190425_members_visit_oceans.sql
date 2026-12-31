-- Every member may see every other member's treasures. Functions give only those fields, so the tables stay owner-only.

-- The number of treasures orders the list and never leaves the database.
create function public.member_list()
returns table (place bigint, id uuid, name text, avatar text, items integer[])
language sql stable security definer set search_path = '' as $$
  with named as (
    select m.id, coalesce(nullif(btrim(m.nickname), ''), nullif(btrim(m.display_name), '')) as name, m.avatar
    from public.members m
    where private.is_active_member() and m.status = 'active' and not m.is_deleted
  ), opened as (
    select t.member_id, count(*) as total, (array_agg(t.item order by t.opened_at desc, t.id))[1:16] as items
    from public.course_treasures t where t.opened_at is not null group by t.member_id
  )
  select row_number() over (order by coalesce(o.total, 0) desc, lower(n.name), n.id),
    n.id, n.name, n.avatar, coalesce(o.items, '{}')
  from named n left join opened o on o.member_id = n.id
  where n.name is not null
$$;

create function public.member_ocean(p_member uuid)
returns table (name text, avatar text, pieces integer, items integer[])
language sql stable security definer set search_path = '' as $$
  select n.name, m.avatar,
    (select count(*)::integer
      from (select distinct ap.lesson_id from public.activity_progress ap where ap.member_id = m.id) l
      where private.finished_lesson(m.id, l.lesson_id)),
    array(select t.item from public.course_treasures t
      where t.member_id = m.id and t.opened_at is not null order by t.opened_at, t.id)
  from public.members m
  cross join lateral (select coalesce(nullif(btrim(m.nickname), ''), nullif(btrim(m.display_name), '')) as name) n
  where private.is_active_member() and m.id = p_member and m.status = 'active' and not m.is_deleted
    and n.name is not null
$$;

revoke all on function public.member_list(), public.member_ocean(uuid) from public, anon;
grant execute on function public.member_list(), public.member_ocean(uuid) to authenticated;
