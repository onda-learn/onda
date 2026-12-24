-- Who reads a lesson: its author, an admin once it is shared, every member once it is published, and, while it is only
-- shared, a member who accepted its link or whom an invited course brings it to. The contracts are
-- docs/data-models/public/lessons.md and lesson-readers.md.

create table public.lesson_readers (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons (id),
  member_id uuid not null references public.members (id),
  created_at timestamptz not null default now(),
  constraint lesson_readers_once unique (lesson_id, member_id)
);

create index on public.lesson_readers (member_id);

-- Append-only, and written for members by accept_lesson_share and approve_public_course alone.
revoke all on table public.lesson_readers from public, anon, authenticated, service_role;
grant select on table public.lesson_readers to authenticated;
grant select, insert on table public.lesson_readers to service_role;

alter table public.lesson_readers enable row level security;
alter table public.lesson_readers force row level security;

create policy lesson_readers_select on public.lesson_readers for select to authenticated
  using ((select private.is_active_member()) and member_id = (select auth.uid()));

-- Replaced in place, so the lessons policy, lesson_author, start_agent_run and store_review_rating all take the new rule.
-- Each of them adds the author's own read and hides a deleted lesson.
create or replace function private.lesson_open_to(p_lesson uuid, p_member uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.members m
    join public.lessons l on l.id = p_lesson
    where m.id = p_member and m.status = 'active' and not m.is_deleted
      and l.status in ('shared', 'published')
      and (
        m.is_admin
        or l.status = 'published'
        or exists (select 1 from public.lesson_readers r where r.lesson_id = l.id and r.member_id = m.id)
        or exists (
          select 1 from public.lecture_lessons ll
          join public.courses c on c.id = ll.course_id
          join public.course_members cm on cm.course_id = c.id and cm.member_id = m.id and not cm.is_deleted
          where ll.lesson_id = l.id and not c.is_deleted and c.status = 'published' and c.audience = 'invited'
        )
      )
  )
$$;

create function public.approve_public_course(p_course uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not (select private.is_admin()) then
    raise exception using errcode = 'ON022', message = 'the caller is not an admin';
  end if;
  update public.courses set audience = 'everyone'
  where id = p_course and status = 'published' and audience = 'invited' and not is_deleted
    and public_requested_at is not null and public_declined_at is null;
  if not found then
    raise exception using errcode = 'ON030', message = 'no waiting course has this id';
  end if;
  -- An open course no longer brings a shared lesson to its members, so each keeps it as a reader.
  insert into public.lesson_readers (lesson_id, member_id)
  select l.id, cm.member_id
  from public.lecture_lessons ll
  join public.lessons l on l.id = ll.lesson_id and l.status = 'shared' and not l.is_deleted
  join public.course_members cm on cm.course_id = ll.course_id and not cm.is_deleted
  where ll.course_id = p_course
  on conflict do nothing;
end $$;

revoke all on function public.approve_public_course(uuid) from public, anon, service_role;
grant execute on function public.approve_public_course(uuid) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- A shared link: what it shows before the member accepts, and the accept.
-- ---------------------------------------------------------------------------------------------

create function public.accept_lesson_share(p_lesson uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_member uuid := (select auth.uid());
  v_status text;
begin
  if not (select private.is_active_member()) then
    raise exception using errcode = 'ON022', message = 'the caller is not an active member';
  end if;
  select l.status into v_status from public.lessons l where l.id = p_lesson and not l.is_deleted;
  if v_status = 'shared' then
    insert into public.lesson_readers (lesson_id, member_id) values (p_lesson, v_member) on conflict do nothing;
  elsif v_status is distinct from 'published' then
    raise exception using errcode = 'ON040', message = 'no shared or published lesson has this id';
  end if;
end $$;

create function public.shared_lesson_preview(p_lesson uuid) returns table (title text, goal text, display_name text, avatar text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (select private.is_active_member()) then
    raise exception using errcode = 'ON022', message = 'the caller is not an active member';
  end if;
  return query
    select l.title, l.goal, coalesce(nullif(btrim(m.display_name), ''), nullif(btrim(m.nickname), ''), ''), m.avatar
    from public.lessons l
    left join public.members m on m.id = l.created_by
    where l.id = p_lesson and l.status in ('shared', 'published') and not l.is_deleted;
end $$;

revoke all on function public.accept_lesson_share(uuid), public.shared_lesson_preview(uuid) from public, anon, service_role;
grant execute on function public.accept_lesson_share(uuid), public.shared_lesson_preview(uuid) to authenticated;

-- Members who already learn a shared lesson keep it.
insert into public.lesson_readers (lesson_id, member_id)
select learned.lesson_id, learned.member_id
from (
  select lesson_id, member_id from public.question_attempts
  union select lesson_id, member_id from public.activity_progress
  union select lesson_id, member_id from public.review_items
) learned
join public.lessons l on l.id = learned.lesson_id
where l.status = 'shared'
on conflict do nothing;
