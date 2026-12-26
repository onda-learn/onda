-- Course members: what the owner of a course reads to choose who is on its list. A member reads no other member's row,
-- so the two reads run as their owner and give only these columns.
-- Refusals: ON030 the course is not there for this caller.

create function public.course_candidates(p_course uuid, p_search text)
returns table (id uuid, name text, email text, added boolean)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_search text := btrim(coalesce(p_search, ''));
  v_folded text := private.fold_text(btrim(coalesce(p_search, '')));
begin
  if not (select private.owns_course(p_course)) then
    raise exception using errcode = 'ON030', message = 'no course of the caller has this id';
  end if;
  -- Folding can empty a search of bare accents, and an empty one is inside every name.
  if char_length(normalize(v_search, nfc)) < 2 or char_length(v_folded) < 2 then
    return;
  end if;
  return query
    select m.id, n.shown,
      left(split_part(u.email, '@', 1), least(2, char_length(split_part(u.email, '@', 1)) - 1))
        || '…@' || split_part(u.email, '@', 2),
      exists (
        select 1 from public.course_members cm
        where cm.course_id = p_course and cm.member_id = m.id and not cm.is_deleted
      )
    from public.members m
    join auth.users u on u.id = m.id
    cross join lateral (select coalesce(nullif(btrim(m.display_name), ''), nullif(btrim(m.nickname), ''), '') as shown) n
    where m.status = 'active' and not m.is_deleted
      -- strpos, so that % and _ are plain characters.
      and (
        strpos(private.fold_text(n.shown), v_folded) > 0
        or lower(u.email) = lower(v_search)
      )
    order by 2, 1
    -- One past what the service shows, so that it can say there are more.
    limit 21;
end $$;

-- `id` is the member's. The cursor is the last row of the page before; both null starts at the top.
create function public.course_member_names(p_course uuid, p_after_at timestamptz, p_after_id uuid, p_limit integer)
returns table (id uuid, name text, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (select private.owns_course(p_course)) then
    raise exception using errcode = 'ON030', message = 'no course of the caller has this id';
  end if;
  return query
    select m.id, coalesce(nullif(btrim(m.display_name), ''), nullif(btrim(m.nickname), ''), ''), cm.created_at
    from public.course_members cm
    join public.members m on m.id = cm.member_id and not m.is_deleted
    where cm.course_id = p_course and not cm.is_deleted
      and (p_after_at is null or cm.created_at < p_after_at or (cm.created_at = p_after_at and m.id > p_after_id))
    order by cm.created_at desc, m.id
    limit least(p_limit, 1000);
end $$;

create or replace function public.join_course(p_course uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not (select private.is_active_member()) then
    raise exception using errcode = 'ON022', message = 'the caller is not an active member';
  end if;
  perform 1 from public.courses c where c.id = p_course and c.status = 'published' and not c.is_deleted;
  if not found then
    raise exception using errcode = 'ON030', message = 'no published course has this id';
  end if;
  -- Waits out a removal that is not committed yet, so that the check below sees it.
  perform 1 from public.course_members cm
  where cm.course_id = p_course and cm.member_id = (select auth.uid()) and not cm.is_deleted
  for share;
  -- A removed row with no live one means the owner removed the caller, who does not come back on their own.
  if exists (
    select 1 from public.course_members cm where cm.course_id = p_course and cm.member_id = (select auth.uid())
    having bool_and(cm.is_deleted)
  ) then
    raise exception using errcode = 'ON030', message = 'the course is not open to this caller';
  end if;
  insert into public.course_members (course_id, member_id) values (p_course, (select auth.uid()))
  on conflict (course_id, member_id) where not is_deleted do nothing;
end $$;

revoke all on function public.course_candidates(uuid, text),
  public.course_member_names(uuid, timestamptz, uuid, integer) from public, anon, service_role;
grant execute on function public.course_candidates(uuid, text),
  public.course_member_names(uuid, timestamptz, uuid, integer) to authenticated;
