-- An admin does everything that the owner of a course does, on any course. The owner stays the owner.
-- Refusals: ON022 the caller has no right, ON030 the course is not there for this caller, ON031 the file may not be
-- used, ON032 the lesson may not be placed, named in DETAIL.

create function private.manages_course(p_course uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select (select private.is_active_member()) and exists (
    select 1 from public.courses c
    where c.id = p_course and not c.is_deleted and (c.created_by = (select auth.uid()) or (select private.is_admin()))
  )
$$;
revoke all on function private.manages_course(uuid) from public;
grant execute on function private.manages_course(uuid) to authenticated;

-- courses_update lets in the owner and an admin only. What is left to guard is the mark.
drop trigger owner_writes on public.courses;
drop function private.course_owner_writes();
create function private.course_feature_mark() returns trigger
language plpgsql set search_path = '' as $$
begin
  -- A statement of its own: the service role may not run is_admin(), and one condition would check that right too.
  if current_user <> 'authenticated' then
    return new;
  end if;
  if not private.is_admin() then
    raise insufficient_privilege using message = 'only an admin features a course';
  end if;
  return new;
end $$;
revoke all on function private.course_feature_mark() from public;
create trigger feature_mark before update on public.courses for each row
  when (old.is_featured is distinct from new.is_featured) execute function private.course_feature_mark();

alter policy lectures_insert on public.lectures
  with check ((select private.is_active_member()) and (select private.manages_course(course_id)));
alter policy lectures_update on public.lectures
  using ((select private.is_active_member()) and (select private.manages_course(course_id)))
  with check ((select private.is_active_member()) and (select private.manages_course(course_id)));
alter policy lectures_delete on public.lectures
  using ((select private.is_active_member()) and (select private.manages_course(course_id)));

-- A shared lesson is the course owner's, whoever places it: an admin's arrangement keeps the owner's lessons.
alter policy lecture_lessons_insert on public.lecture_lessons
  with check (
    (select private.is_active_member())
    and (select private.manages_course(course_id))
    and exists (
      select 1 from public.lessons l
      where l.id = lecture_lessons.lesson_id and not l.is_deleted and (
        l.status = 'published'
        or (l.status = 'shared' and l.created_by = (
          select c.created_by from public.courses c where c.id = lecture_lessons.course_id
        ))
      )
    )
  );
alter policy lecture_lessons_update on public.lecture_lessons
  using ((select private.is_active_member()) and (select private.manages_course(course_id)))
  with check ((select private.is_active_member()) and (select private.manages_course(course_id)));
alter policy lecture_lessons_delete on public.lecture_lessons
  using ((select private.is_active_member()) and (select private.manages_course(course_id)));

-- The last branch only lets the statement that soft-deletes a row see it.
alter policy course_members_select on public.course_members
  using (
    (select private.is_active_member()) and (
      (not is_deleted and ((select private.is_admin()) or member_id = (select auth.uid()) or (select private.manages_course(course_id))))
      or ((select private.manages_course(course_id)) and deleted_at = now())
    )
  );
alter policy course_members_insert on public.course_members
  with check (
    (select private.is_active_member()) and (select private.manages_course(course_id))
    and (select private.member_is_active(member_id)) and not is_deleted
  );
alter policy course_members_update on public.course_members
  using ((select private.is_active_member()) and (select private.manages_course(course_id)) and not is_deleted)
  with check ((select private.is_active_member()) and (select private.manages_course(course_id)));

create or replace function public.publish_course(p_course uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not (select private.is_active_member()) then
    raise exception using errcode = 'ON022', message = 'the caller is not an active member';
  end if;
  update public.courses set status = 'published'
  where id = p_course and (select private.manages_course(p_course)) and status in ('draft', 'unpublished') and not is_deleted;
  if not found then
    raise exception using errcode = 'ON030', message = 'no course to publish that the caller manages has this id';
  end if;
end $$;

create or replace function public.unpublish_course(p_course uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not (select private.is_active_member()) then
    raise exception using errcode = 'ON022', message = 'the caller is not an active member';
  end if;
  update public.courses set status = 'unpublished'
  where id = p_course and (select private.manages_course(p_course)) and status = 'published' and not is_deleted;
  if not found then
    raise exception using errcode = 'ON030', message = 'no published course that the caller manages has this id';
  end if;
end $$;

create or replace function public.request_public_course(p_course uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not (select private.is_active_member()) then
    raise exception using errcode = 'ON022', message = 'the caller is not an active member';
  end if;
  update public.courses
  set public_requested_at = now(), public_declined_at = null, public_declined_by = null, public_decline_note = null
  where id = p_course and (select private.manages_course(p_course)) and status = 'published' and audience = 'invited' and not is_deleted;
  if not found then
    raise exception using errcode = 'ON030', message = 'no published invited course that the caller manages has this id';
  end if;
end $$;

-- Security invoker, as before: RLS decides what the caller reads and writes.
create or replace function public.arrange_course(p_course uuid, p_lectures jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  v_lectures jsonb := coalesce(nullif(p_lectures, 'null'::jsonb), '[]'::jsonb);
  v_lecture_ids uuid[];
  v_lecture_of uuid[];
  v_lessons uuid[];
  v_positions integer[];
  v_owner uuid;
  v_bad uuid;
  v_lecture jsonb;
  v_position bigint;
begin
  -- The row lock makes two arrangements of one course take turns.
  select c.created_by into v_owner from public.courses c
  where c.id = p_course and (select private.manages_course(p_course)) and not c.is_deleted
  for no key update;
  if not found then
    raise exception using errcode = 'ON030', message = 'no course that the caller manages has this id';
  end if;

  select coalesce(array_agg((l ->> 'id')::uuid), '{}') into v_lecture_ids from jsonb_array_elements(v_lectures) l;
  if cardinality(v_lecture_ids) <> (select count(distinct i) from unnest(v_lecture_ids) i) then
    raise exception using errcode = 'ON030', message = 'a lecture is named twice';
  end if;

  select coalesce(array_agg((l ->> 'id')::uuid), '{}'), coalesce(array_agg(x.lesson::uuid), '{}'),
    coalesce(array_agg(x.n::integer), '{}')
  into v_lecture_of, v_lessons, v_positions
  from jsonb_array_elements(v_lectures) l
  cross join lateral jsonb_array_elements_text(l -> 'lessons') with ordinality as x(lesson, n);

  select u.lesson into v_bad from unnest(v_lessons) as u(lesson) group by u.lesson having count(*) > 1 limit 1;
  if not found then
    select u.lesson into v_bad from unnest(v_lessons) as u(lesson)
    where not exists (
        select 1 from public.lecture_lessons ll where ll.course_id = p_course and ll.lesson_id = u.lesson
      )
      and not exists (
        select 1 from public.lessons l
        where l.id = u.lesson and not l.is_deleted
          and (l.status = 'published' or (l.status = 'shared' and l.created_by = v_owner))
      )
    limit 1;
  end if;
  if found then
    raise exception using errcode = 'ON032', message = 'the lesson cannot be placed', detail = coalesce(v_bad::text, '');
  end if;

  for v_lecture, v_position in
    select e, n from jsonb_array_elements(v_lectures) with ordinality as t(e, n)
  loop
    update public.lectures set title = v_lecture ->> 'title', position = v_position
    where id = (v_lecture ->> 'id')::uuid and course_id = p_course;
    if not found then
      -- An id of another course may be one the caller cannot see, so the primary key answers.
      begin
        insert into public.lectures (id, course_id, title, position)
        values ((v_lecture ->> 'id')::uuid, p_course, v_lecture ->> 'title', v_position);
      exception when unique_violation then
        raise exception using errcode = 'ON030', message = 'a lecture does not belong to this course';
      end;
    end if;
  end loop;

  -- Move the kept placements first: a deleted lecture takes its placements with it.
  update public.lecture_lessons ll set lecture_id = u.lecture, position = u.position
  from unnest(v_lecture_of, v_lessons, v_positions) as u(lecture, lesson, position)
  where ll.course_id = p_course and ll.lesson_id = u.lesson;

  delete from public.lecture_lessons ll where ll.course_id = p_course and ll.lesson_id <> all (v_lessons);

  insert into public.lecture_lessons (lecture_id, course_id, lesson_id, position)
  select u.lecture, p_course, u.lesson, u.position
  from unnest(v_lecture_of, v_lessons, v_positions) as u(lecture, lesson, position)
  where not exists (select 1 from public.lecture_lessons ll where ll.course_id = p_course and ll.lesson_id = u.lesson);

  delete from public.lectures l where l.course_id = p_course and l.id <> all (v_lecture_ids);
end $$;

create or replace function public.set_course_cover(p_course uuid, p_preset text, p_file uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_held uuid;
begin
  select c.cover_file_id into v_held from public.courses c
  where c.id = p_course and not c.is_deleted and (select private.manages_course(p_course))
  for no key update;
  if not found then
    raise exception using errcode = 'ON030', message = 'no course that the caller manages has this id';
  end if;
  if p_file is not null and p_file is distinct from v_held and not private.member_may_use_file(p_file, 'course_cover') then
    raise exception using errcode = 'ON031', message = 'the file is not available to the caller';
  end if;
  update public.courses set cover_preset = p_preset, cover_file_id = p_file where id = p_course;
end $$;

create or replace function public.course_candidates(p_course uuid, p_search text)
returns table (id uuid, name text, email text, added boolean)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_search text := btrim(coalesce(p_search, ''));
  v_folded text := private.fold_text(btrim(coalesce(p_search, '')));
begin
  if not (select private.manages_course(p_course)) then
    raise exception using errcode = 'ON030', message = 'no course that the caller manages has this id';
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

create or replace function public.course_member_names(p_course uuid, p_after_at timestamptz, p_after_id uuid, p_limit integer)
returns table (id uuid, name text, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (select private.manages_course(p_course)) then
    raise exception using errcode = 'ON030', message = 'no course that the caller manages has this id';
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
