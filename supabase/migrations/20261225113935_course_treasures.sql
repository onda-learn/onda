create table public.course_treasures (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members,
  course_id uuid not null references public.courses,
  cycle integer not null check (cycle > 0),
  item integer not null check (item between 1 and 36),
  created_at timestamptz not null default now(),
  opened_at timestamptz,
  unique (member_id, course_id),
  unique (member_id, cycle, item)
);

alter table public.course_treasures enable row level security;
alter table public.course_treasures force row level security;
revoke all on public.course_treasures from public, anon, authenticated;
grant select (id, member_id, created_at, opened_at) on public.course_treasures to authenticated;
grant select on public.course_treasures to service_role;
create policy own_treasures on public.course_treasures for select to authenticated
  using ((select private.is_active_member()) and member_id = (select auth.uid()));

-- Progress writes and the upgrade have no user session. Share the same access predicate with RLS.
create function private.can_read_course(p_course uuid, p_member uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.members m join public.courses c on c.id = p_course
    where m.id = p_member and m.status = 'active' and not m.is_deleted and not c.is_deleted
      and (m.is_admin or c.created_by = m.id or (c.status = 'published' and (
        c.audience = 'everyone' or exists (
          select 1 from public.course_members cm
          where cm.course_id = c.id and cm.member_id = m.id and not cm.is_deleted
        )
      )))
  )
$$;
revoke all on function private.can_read_course(uuid, uuid) from public, anon, authenticated;
create or replace function private.can_read_course(p_course uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.can_read_course(p_course, (select auth.uid()))
$$;

-- Finished courses that still owe a treasure. A null filter means everyone or every course.
create function private.treasures_due(p_members uuid[], p_courses uuid[])
returns table (member_id uuid, course_id uuid)
language sql stable set search_path = '' as $$
  with candidates as materialized (
    select distinct ap.member_id, ll.course_id
    from public.activity_progress ap
    join public.lecture_lessons ll using (lesson_id)
    join public.courses c on c.id = ll.course_id
    where (p_members is null or ap.member_id = any(p_members))
      and (p_courses is null or c.id = any(p_courses))
      and c.status = 'published' and not c.is_deleted
      and not exists (
        select from public.course_treasures t where t.member_id = ap.member_id and t.course_id = c.id
      )
  )
  select d.member_id, d.course_id from candidates d
  where private.can_read_course(d.course_id, d.member_id)
    and (select bool_and(private.finished_lesson(d.member_id, stop)) from private.course_stops(d.course_id) stop)
$$;
revoke all on function private.treasures_due(uuid[], uuid[]) from public, anon, authenticated;

-- Null filters cover the upgrade in one statement. Runtime callers serialize on existing
-- member rows, in id order. Recheck eligibility and slots in a fresh snapshot after waiting.
create function private.reserve_treasures(p_member uuid, p_courses uuid[]) returns void
language plpgsql security definer set search_path = '' as $$
declare
  learners uuid[];
begin
  if p_member is not null then
    learners := array[p_member];
  elsif p_courses is not null then
    learners := array(
      select distinct ap.member_id
      from public.lecture_lessons ll
      join public.courses c on c.id = ll.course_id and c.status = 'published' and not c.is_deleted
      join public.activity_progress ap using (lesson_id)
      where ll.course_id = any(p_courses)
    );
  end if;
  if learners is not null then
    if cardinality(learners) = 0 then return; end if;
    perform 1 from public.members where id = any(learners) order by id for no key update;
  end if;

  with eligible as (
    select d.member_id, d.course_id, row_number() over (partition by d.member_id order by d.course_id) as n
    from private.treasures_due(learners, p_courses) d
  ), demand as (
    select e.member_id, count(*)::integer as needed,
      (select count(*)::integer from public.course_treasures t where t.member_id = e.member_id) as taken
    from eligible e group by e.member_id
  ), slots as (
    select d.member_id, k, i, row_number() over (partition by d.member_id order by k, random()) as n
    from demand d
    cross join generate_series(d.taken / 36 + 1, (d.taken + d.needed + 35) / 36) k
    cross join generate_series(1, 36) i
    where not exists (
      select from public.course_treasures t where t.member_id = d.member_id and t.cycle = k and t.item = i
    )
  )
  -- The upgrade takes no member lock, so a live reservation can win a slot. The next read fills the gap.
  insert into public.course_treasures (member_id, course_id, cycle, item)
  select member_id, course_id, k, i from eligible join slots using (member_id, n)
  on conflict do nothing;
end $$;
revoke all on function private.reserve_treasures(uuid, uuid[]) from public, anon, authenticated;

-- Courses finished before the collection existed. This runs before the triggers exist, because creating them locks the
-- progress table until commit and the scan can take long. The learner's next read covers a finish during the scan.
select private.reserve_treasures(null, null);

-- Read the final map at commit. Replacing an unfinished stop can temporarily finish a course.
create function private.reserve_after_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  learner uuid;
  courses uuid[];
  lesson uuid;
begin
  case tg_table_name
    when 'activity_progress' then
      learner := new.member_id;
      lesson := new.lesson_id;
    when 'lecture_lessons' then
      courses := array[old.course_id, new.course_id];
    when 'lessons' then
      lesson := new.id;
    when 'courses' then
      courses := array[new.id];
    when 'course_members' then
      learner := new.member_id;
      courses := array[new.course_id];
    when 'members' then
      learner := new.id;
  end case;
  if lesson is not null then
    courses := array(select course_id from public.lecture_lessons where lesson_id = lesson);
    if cardinality(courses) = 0 then return null; end if;
  end if;
  perform private.reserve_treasures(learner, courses);
  return null;
exception when query_canceled or others then
  -- A collection read can retry. Never lose progress to an award timeout.
  raise warning 'Course treasure reservation failed (%)', sqlstate;
  return null;
end $$;
revoke all on function private.reserve_after_change() from public, anon, authenticated;

create constraint trigger course_treasures_after_progress after insert on public.activity_progress
  deferrable initially deferred for each row execute function private.reserve_after_change();
create constraint trigger course_treasures_after_placement
  after insert or update of course_id, lesson_id or delete on public.lecture_lessons
  deferrable initially deferred for each row execute function private.reserve_after_change();
create constraint trigger course_treasures_after_lesson after update of status, is_deleted on public.lessons
  deferrable initially deferred for each row execute function private.reserve_after_change();
create constraint trigger course_treasures_after_course after update of status, audience, is_deleted on public.courses
  deferrable initially deferred for each row when (new.status = 'published' and not new.is_deleted)
  execute function private.reserve_after_change();
create constraint trigger course_treasures_after_join after insert or update of is_deleted on public.course_members
  deferrable initially deferred for each row when (not new.is_deleted)
  execute function private.reserve_after_change();
create constraint trigger course_treasures_after_access after update of status, is_admin, is_deleted on public.members
  deferrable initially deferred for each row when (new.status = 'active' and not new.is_deleted)
  execute function private.reserve_after_change();

create function public.my_course_treasures(p_lesson uuid default null)
returns table (id uuid, course_id uuid, title text, item integer, created_at timestamptz, opened_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare
  learner uuid := auth.uid();
  courses uuid[] := case when p_lesson is not null then
    array(select ll.course_id from public.lecture_lessons ll where ll.lesson_id = p_lesson) end;
begin
  if not private.is_active_member() then return; end if;
  -- Every home page load runs this, so lock only when a treasure is due. A failed recovery still shows the stored ones.
  begin
    if exists (select from private.treasures_due(array[learner], courses)) then
      perform private.reserve_treasures(learner, courses);
    end if;
  exception when query_canceled or others then
    raise warning 'Course treasure recovery failed (%)', sqlstate;
  end;
  return query
    select t.id, c.id, c.title, case when t.opened_at is not null then t.item end, t.created_at, t.opened_at
    from public.course_treasures t
    left join public.courses c on c.id = t.course_id and c.status = 'published' and private.can_read_course(c.id)
    where t.member_id = learner and (p_lesson is null or p_lesson in (select private.course_stops(c.id)))
    order by t.created_at desc, t.id;
end $$;

create function public.open_course_treasure(p_id uuid) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  prize integer;
begin
  if not private.is_active_member() then return null; end if;
  select item into prize from public.course_treasures
  where id = p_id and member_id = auth.uid() for update;
  if found then
    update public.course_treasures set opened_at = now() where id = p_id and opened_at is null;
  end if;
  return prize;
end $$;
revoke all on function public.my_course_treasures(uuid), public.open_course_treasure(uuid) from public, anon;
grant execute on function public.my_course_treasures(uuid), public.open_course_treasure(uuid) to authenticated;
