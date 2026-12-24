-- Learning counts: an author or owner sees how many members started and finished, never who.
-- Under 5 starters, or for an invited course, a count would point at single members, so it is withheld from an admin too.
-- Refusals: ON020 the lesson is not there, ON030 the course is not there, ON022 the caller has no right.

-- The finishing rule of `complete_activity`: the lesson has activities and none is left.
create function private.finished_lesson(p_member uuid, p_lesson uuid)
returns boolean language sql stable set search_path = '' as $$
  select exists (select 1 from public.lesson_activities a where a.lesson_id = p_lesson)
    and not exists (
      select 1 from public.lesson_activities a
      where a.lesson_id = p_lesson
        and not exists (select 1 from public.activity_progress p where p.member_id = p_member and p.activity_id = a.id)
    )
$$;

-- The stops of the course map.
create function private.course_stops(p_course uuid)
returns setof uuid language sql stable set search_path = '' as $$
  select ll.lesson_id from public.lecture_lessons ll
  join public.lessons l on l.id = ll.lesson_id and l.status = 'published' and not l.is_deleted
  where ll.course_id = p_course
$$;

-- Every member who started the course. A caller must never choose who is counted: two counts would differ by one member.
create function private.course_starters(p_course uuid)
returns setof uuid language sql stable set search_path = '' as $$
  select distinct ap.member_id from public.activity_progress ap
  where ap.lesson_id in (select private.course_stops(p_course))
$$;

create function public.lesson_learning_counts(p_lesson uuid)
returns table (started integer, finished integer, hidden boolean)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_author uuid;
  v_started integer;
  v_finished integer;
begin
  if not (select private.is_active_member()) then
    raise exception using errcode = 'ON022', message = 'the caller is not an active member';
  end if;
  select l.created_by into v_author from public.lessons l where l.id = p_lesson and not l.is_deleted;
  if not found then
    raise exception using errcode = 'ON020', message = 'no lesson has this id';
  end if;
  if v_author is distinct from (select auth.uid()) and not (select private.is_admin()) then
    raise exception using errcode = 'ON022', message = 'the caller is not the author or an admin';
  end if;
  select count(*), count(*) filter (where private.finished_lesson(s.member_id, p_lesson))
  into v_started, v_finished
  from (select distinct ap.member_id from public.activity_progress ap where ap.lesson_id = p_lesson) s;
  if v_started < 5 then
    return query select null::integer, null::integer, true;
  else
    return query select v_started, v_finished, false;
  end if;
end $$;

create function public.course_learning_counts(p_course uuid)
returns table (members integer, started integer, finished integer, hidden boolean)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_audience text;
  v_members integer;
  v_started integer;
  v_finished integer;
begin
  if not (select private.is_active_member()) then
    raise exception using errcode = 'ON022', message = 'the caller is not an active member';
  end if;
  select c.audience into v_audience from public.courses c where c.id = p_course and not c.is_deleted;
  if not found then
    raise exception using errcode = 'ON030', message = 'no course has this id';
  end if;
  if not (select private.owns_course(p_course)) and not (select private.is_admin()) then
    raise exception using errcode = 'ON022', message = 'the caller is not the owner or an admin';
  end if;
  -- The owner picks an invited list, so any count over it could single out the member they add or remove.
  if v_audience = 'invited' then
    select count(*) into v_members from public.course_members cm where cm.course_id = p_course and not cm.is_deleted;
    return query select v_members, null::integer, null::integer, true;
    return;
  end if;
  select count(*), count(*) filter (
    where not exists (
      select 1 from private.course_stops(p_course) stop(lesson_id)
      where not private.finished_lesson(s.member_id, stop.lesson_id)
    )
  )
  into v_started, v_finished
  from private.course_starters(p_course) s(member_id);
  if v_started < 5 then
    return query select null::integer, null::integer, null::integer, true;
  else
    return query select null::integer, v_started, v_finished, false;
  end if;
end $$;

create function public.course_lesson_counts(p_course uuid)
returns table (lesson_id uuid, finished integer, hidden boolean)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_hidden boolean;
begin
  -- Refuses the same callers and hides in the same cases as the course numbers.
  select c.hidden into v_hidden from public.course_learning_counts(p_course) c;
  return query
    select stop.id,
      case when not v_hidden then (
        select count(*)::integer from private.course_starters(p_course) s(member_id)
        where private.finished_lesson(s.member_id, stop.id)
      ) end,
      v_hidden
    from private.course_stops(p_course) stop(id);
end $$;

revoke all on function private.finished_lesson(uuid, uuid), private.course_stops(uuid), private.course_starters(uuid)
  from public, anon, authenticated, service_role;
revoke all on function public.lesson_learning_counts(uuid), public.course_learning_counts(uuid),
  public.course_lesson_counts(uuid) from public, anon, service_role;
grant execute on function public.lesson_learning_counts(uuid), public.course_learning_counts(uuid),
  public.course_lesson_counts(uuid) to authenticated;
