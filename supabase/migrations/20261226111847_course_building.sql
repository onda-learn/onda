-- Course building: the owner replaces a course's lectures and lessons in one write, and sets its cover.
-- Refusals: ON030 the course is not there for this caller, ON031 the file may not be used, ON032 the lesson may not be
-- placed, named in DETAIL.

-- Security invoker: RLS decides what the caller reads and writes. `p_lectures` is every lecture in order,
-- `[{ id, title, lessons: [uuid] }]`. A lesson that the course already holds keeps its row and only moves, so the
-- triggers see no removal and a learner loses nothing.
create function public.arrange_course(p_course uuid, p_lectures jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  v_lectures jsonb := coalesce(nullif(p_lectures, 'null'::jsonb), '[]'::jsonb);
  v_lecture_ids uuid[];
  v_lecture_of uuid[];
  v_lessons uuid[];
  v_positions integer[];
  v_bad uuid;
  v_lecture jsonb;
  v_position bigint;
begin
  -- The row lock makes two arrangements of one course take turns.
  perform 1 from public.courses c
  where c.id = p_course and c.created_by = (select auth.uid()) and not c.is_deleted
  for no key update;
  if not found then
    raise exception using errcode = 'ON030', message = 'no course of the caller has this id';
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
          and (l.status = 'published' or (l.status = 'shared' and l.created_by = (select auth.uid())))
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

-- Runs as its owner: a member has no grant on `cover_file_id`. Both columns change together; both null is no cover.
create function public.set_course_cover(p_course uuid, p_preset text, p_file uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_held uuid;
begin
  select c.cover_file_id into v_held from public.courses c
  where c.id = p_course and c.created_by = (select auth.uid()) and not c.is_deleted and (select private.is_active_member())
  for no key update;
  if not found then
    raise exception using errcode = 'ON030', message = 'no course of the caller has this id';
  end if;
  if p_file is not null and p_file is distinct from v_held and not private.member_may_use_file(p_file, 'course_cover') then
    raise exception using errcode = 'ON031', message = 'the file is not available to the caller';
  end if;
  update public.courses set cover_preset = p_preset, cover_file_id = p_file where id = p_course;
end $$;

revoke all on function public.arrange_course(uuid, jsonb), public.set_course_cover(uuid, text, uuid)
  from public, anon, service_role;
grant execute on function public.arrange_course(uuid, jsonb), public.set_course_cover(uuid, text, uuid) to authenticated;
