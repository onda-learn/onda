-- One page of the Lessons tab and of Explore. Both run as the caller, so RLS decides what each page holds.
-- A page starts after the sort key of the last row of the page before, so a row published meanwhile repeats nothing.
-- A course that changes its group meanwhile can be missed or come twice. The screen drops the second, and the next visit is right.

create function public.lessons_page(
  p_search text default '', p_after_title text default null, p_after_id uuid default null, p_limit integer default 30
) returns table (id uuid, title text, activity_count integer, completed_count integer, courses jsonb)
language sql stable security invoker set search_path = '' as $$
  with page as materialized (
    select l.id, coalesce(l.title, '') as title, private.fold_text(coalesce(l.title, '')) as folded
    from public.lessons l
    where l.status = 'published' and not l.is_deleted
      and strpos(private.fold_text(coalesce(l.title, '')), private.fold_text(btrim(coalesce(p_search, '')))) > 0
      and (p_after_id is null
        or (private.fold_text(coalesce(l.title, '')), l.id) > (private.fold_text(coalesce(p_after_title, '')), p_after_id))
    order by folded, l.id
    limit least(greatest(p_limit, 1), 301)
  )
  select p.id, p.title,
    (select count(*)::integer from public.lesson_activities a where a.lesson_id = p.id),
    -- A retired step keeps its progress rows. The join leaves them out.
    (select count(distinct a.id)::integer
      from public.activity_progress ap join public.lesson_activities a on a.id = ap.activity_id
      where ap.lesson_id = p.id and ap.member_id = (select auth.uid())),
    (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'title', c.title) order by c.title, c.id), '[]'::jsonb)
      from public.courses c
      where c.status = 'published'
        and c.id in (select ll.course_id from public.lecture_lessons ll where ll.lesson_id = p.id))
  from page p
  order by p.folded, p.id
$$;

-- `position_group`: 0 featured and not started, 1 not started, 2 in progress, 3 finished.
-- `published_order` falls as the date gets newer, so one row comparison covers the whole sort key.
create function public.courses_page(
  p_search text default '', p_after_group integer default null, p_after_order numeric default null,
  p_after_title text default null, p_after_id uuid default null, p_limit integer default 24
) returns table (
  id uuid, title text, theme text, position_group integer, published_order numeric,
  started boolean, done_count integer, stop_count integer
)
language sql stable security invoker set search_path = '' as $$
  with worked as materialized (
    select ap.lesson_id,
      count(distinct a.id) >= (select count(*) from public.lesson_activities s where s.lesson_id = ap.lesson_id) as done
    from public.activity_progress ap
    join public.lesson_activities a on a.id = ap.activity_id
    join public.lessons l on l.id = ap.lesson_id and l.status = 'published'
    where ap.member_id = (select auth.uid())
    group by ap.lesson_id
  ),
  -- Only a course that holds a worked lesson can be started or finished, so only those are counted before the sort.
  touched as materialized (
    select ll.course_id, bool_and(coalesce(w.done, false)) as done
    from public.lecture_lessons ll
    join public.lessons l on l.id = ll.lesson_id and l.status = 'published'
    left join worked w on w.lesson_id = ll.lesson_id
    where ll.course_id in (
      select h.course_id from public.lecture_lessons h where h.lesson_id in (select x.lesson_id from worked x)
    )
    group by ll.course_id
  ),
  listed as materialized (
    select c.id, c.title, c.theme, t.course_id is not null as started,
      case when t.done then 3 when t.course_id is not null then 2 when c.is_featured then 0 else 1 end as position_group,
      -coalesce(extract(epoch from c.published_at), 0) as published_order,
      private.fold_text(c.title) as folded
    from public.courses c
    left join touched t on t.course_id = c.id
    where c.status = 'published'
      and strpos(private.fold_text(c.title), private.fold_text(btrim(coalesce(p_search, '')))) > 0
  ),
  -- `offset 0` keeps the sort inside, so the lessons are looked up only until the page is full. The one in `exists` stops
  -- Postgres from turning the lookup into a join, which could lose the order.
  page as materialized (
    select s.* from (
      select * from listed k
      where p_after_id is null
        or (k.position_group, k.published_order, k.folded, k.id)
          > (p_after_group, p_after_order, private.fold_text(coalesce(p_after_title, '')), p_after_id)
      order by k.position_group, k.published_order, k.folded, k.id
      offset 0
    ) s
    where exists (
      select 1 from public.lecture_lessons ll join public.lessons l on l.id = ll.lesson_id
      where ll.course_id = s.id and l.status = 'published'
      offset 0
    )
    limit least(greatest(p_limit, 1), 301)
  )
  select p.id, p.title, p.theme, p.position_group, p.published_order, p.started, n.done_count, n.stop_count
  from page p
  cross join lateral (
    select count(*)::integer as stop_count, count(*) filter (where w.done)::integer as done_count
    from public.lecture_lessons ll
    join public.lessons l on l.id = ll.lesson_id and l.status = 'published'
    left join worked w on w.lesson_id = ll.lesson_id
    where ll.course_id = p.id
  ) n
  order by p.position_group, p.published_order, p.folded, p.id
$$;

revoke all on function public.lessons_page(text, text, uuid, integer),
  public.courses_page(text, integer, numeric, text, uuid, integer) from public, anon, service_role;
grant execute on function public.lessons_page(text, text, uuid, integer),
  public.courses_page(text, integer, numeric, text, uuid, integer) to authenticated;
