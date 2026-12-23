-- Course gate (ADR-0040): a course has an audience, members, a cover and an `unpublished` status, and a lesson follows the
-- courses that place it. The contracts are docs/data-models/public/courses.md, course-members.md and lessons.md.

-- ---------------------------------------------------------------------------------------------
-- courses: audience, cover, unpublished. A course never returns to draft.
-- ---------------------------------------------------------------------------------------------

alter table public.files
  drop constraint files_purpose_check,
  add constraint files_purpose_check check (purpose in ('video', 'source_document', 'slide_image', 'course_cover'));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('course-covers', 'course-covers', false, 5242880, array['image/png', 'image/jpeg', 'image/webp']);

alter table public.courses
  add column audience text not null default 'everyone' constraint courses_audience_check check (audience in ('everyone', 'invited')),
  add column cover_file_id uuid references public.files (id),
  drop constraint courses_status_check,
  add constraint courses_status_check check (status in ('draft', 'published', 'unpublished'));

create index on public.courses (cover_file_id);

create function private.course_status_moves() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status = 'draft' and old.status <> 'draft' then
    raise exception using
      errcode = 'check_violation',
      constraint = 'courses_status_one_way',
      message = format('courses.status cannot change from %s to draft', old.status);
  end if;
  return new;
end $$;

create function private.course_cover_is_a_cover() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.cover_file_id is not null and not exists (
    select 1 from public.files f where f.id = new.cover_file_id and f.purpose = 'course_cover'
  ) then
    raise exception using
      errcode = 'check_violation',
      constraint = 'courses_cover_purpose',
      message = 'courses.cover_file_id must name a course_cover file';
  end if;
  return new;
end $$;

revoke all on function private.course_status_moves(), private.course_cover_is_a_cover() from public;

create trigger status_one_way before update on public.courses for each row execute function private.course_status_moves();
create trigger cover_purpose before insert or update of cover_file_id on public.courses for each row execute function private.course_cover_is_a_cover();

-- ---------------------------------------------------------------------------------------------
-- course_members
-- ---------------------------------------------------------------------------------------------

create table public.course_members (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses (id),
  member_id uuid not null references public.members (id),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid,
  created_at timestamptz not null default now(),
  created_by uuid,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  constraint course_members_deleted_agreement check (is_deleted = (deleted_at is not null))
);

create unique index course_members_once on public.course_members (course_id, member_id) where not is_deleted;
create index on public.course_members (member_id);

create trigger stamp_row before insert or update on public.course_members for each row execute function private.stamp_row();
create trigger course_fixed before update on public.course_members for each row execute function private.refuse_change('course_id', 'course_members_course_fixed');
create trigger member_fixed before update on public.course_members for each row execute function private.refuse_change('member_id', 'course_members_member_fixed');

-- ---------------------------------------------------------------------------------------------
-- The gate. Each function runs as its owner and reads the caller from the session, so a policy on one table never
-- depends on the policy of another (ADR-0040 decision 4).
-- ---------------------------------------------------------------------------------------------

-- A course the caller may read: an admin reads every course; a member, a published one that is for everyone or has them.
create function private.can_read_course(p_course uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select (select private.is_active_member()) and exists (
    select 1 from public.courses c
    where c.id = p_course and not c.is_deleted and (
      (select private.is_admin())
      or (c.status = 'published' and (
        c.audience = 'everyone'
        or exists (select 1 from public.course_members cm where cm.course_id = c.id and cm.member_id = (select auth.uid()) and not cm.is_deleted)
      ))
    )
  )
$$;

-- A lesson passes the gate for a member when the member is active and (an admin, or no course that is not deleted places
-- the lesson, or one such course is not unpublished and is for everyone or has the member). A draft course counts. The
-- author's own read is the caller's policy, not this function.
create function private.lesson_open_to(p_lesson uuid, p_member uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.members m
    where m.id = p_member and m.status = 'active' and not m.is_deleted
      and (
        m.is_admin
        or not exists (
          select 1 from public.lecture_lessons ll join public.courses c on c.id = ll.course_id
          where ll.lesson_id = p_lesson and not c.is_deleted
        )
        or exists (
          select 1 from public.lecture_lessons ll join public.courses c on c.id = ll.course_id
          where ll.lesson_id = p_lesson and not c.is_deleted and c.status <> 'unpublished' and (
            c.audience = 'everyone'
            or exists (select 1 from public.course_members cm where cm.course_id = c.id and cm.member_id = m.id and not cm.is_deleted)
          )
        )
      )
  )
$$;

-- The same rule for the caller of the session.
create function private.lesson_is_open(p_lesson uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.lesson_open_to(p_lesson, (select auth.uid()))
$$;

revoke all on function private.can_read_course(uuid), private.lesson_is_open(uuid), private.lesson_open_to(uuid, uuid) from public;
grant execute on function private.can_read_course(uuid), private.lesson_is_open(uuid) to authenticated;
-- store_review_rating runs as the service role with a member id.
grant execute on function private.lesson_open_to(uuid, uuid) to service_role;

-- ---------------------------------------------------------------------------------------------
-- Grants and policies
-- ---------------------------------------------------------------------------------------------

revoke all on table public.course_members from public, anon, authenticated, service_role;
grant select, insert, update, delete on table public.course_members to service_role;
grant select on table public.course_members to authenticated;
grant insert (id, course_id, member_id) on table public.course_members to authenticated;
grant update (is_deleted) on table public.course_members to authenticated;

alter table public.course_members enable row level security;
alter table public.course_members force row level security;

-- The second branch only lets the statement that soft-deletes a row see it (as in courses_select).
create policy course_members_select on public.course_members for select to authenticated
  using (
    (select private.is_active_member()) and (
      (not is_deleted and ((select private.is_admin()) or (member_id = (select auth.uid()) and (select private.can_read_course(course_id)))))
      or ((select private.is_admin()) and deleted_at = now())
    )
  );
create policy course_members_insert on public.course_members for insert to authenticated
  with check ((select private.is_active_member()) and (select private.is_admin()) and not is_deleted);
create policy course_members_update on public.course_members for update to authenticated
  using ((select private.is_active_member()) and (select private.is_admin()) and not is_deleted)
  with check ((select private.is_active_member()) and (select private.is_admin()));

drop policy courses_select on public.courses;
create policy courses_select on public.courses for select to authenticated
  using (
    (select private.is_active_member()) and (
      -- An admin reads a row from its own columns: a function cannot see a row that the same statement inserts.
      (not is_deleted and ((select private.is_admin()) or (select private.can_read_course(id))))
      or ((select private.is_admin()) and deleted_at = now())
    )
  );

drop policy lectures_select on public.lectures;
create policy lectures_select on public.lectures for select to authenticated
  using ((select private.is_active_member()) and (select private.can_read_course(course_id)));

drop policy lecture_lessons_select on public.lecture_lessons;
create policy lecture_lessons_select on public.lecture_lessons for select to authenticated
  using (
    (select private.is_active_member())
    and (select private.can_read_course(course_id))
    and ((select private.is_admin()) or lesson_id in (select l.id from public.lessons l where l.status = 'published' and not l.is_deleted))
  );

-- Every part of a lesson reads through this policy, so the gate reaches each part.
drop policy lessons_select on public.lessons;
create policy lessons_select on public.lessons for select to authenticated
  using (
    (select private.is_active_member()) and (
      (not is_deleted and (created_by = (select auth.uid()) or (status in ('shared', 'published') and (select private.lesson_is_open(id)))))
      or (deleted_at = now() and (created_by = (select auth.uid()) or (select private.is_admin())))
    )
  );

-- ---------------------------------------------------------------------------------------------
-- Functions with their owner's rights that return a lesson: the same gate.
-- ---------------------------------------------------------------------------------------------

create or replace function public.start_agent_run(
  p_message_id uuid, p_agent_key text, p_text text, p_definition_hash text, p_lesson_id uuid default null, p_context jsonb default null, p_entry_skill text default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_member uuid := (select auth.uid());
  v_conversation uuid;
  v_run uuid;
begin
  if not (select private.is_active_member()) then
    raise exception using errcode = 'ON002', message = 'start_agent_run is for active members only';
  end if;
  if p_text is null or btrim(p_text) = '' or char_length(p_text) > 4000 then
    raise exception using errcode = 'ON003', message = 'a message holds 1 to 4000 characters';
  end if;
  if p_entry_skill is not null and (p_entry_skill = '' or char_length(p_entry_skill) > 64) then
    raise exception using errcode = 'ON003', message = 'a skill name holds 1 to 64 characters';
  end if;

  select m.run_id into v_run from public.agent_messages m where m.id = p_message_id and m.member_id = v_member;
  if found then return v_run; end if;

  if p_lesson_id is not null and not exists (
    select 1 from public.lessons l
    where l.id = p_lesson_id and not l.is_deleted
      and (l.created_by = v_member or (l.status in ('shared', 'published') and (select private.lesson_is_open(l.id))))
  ) then
    raise exception using errcode = 'ON004', message = 'the lesson cannot be read';
  end if;

  begin
    insert into public.agent_conversations (member_id, agent_key, lesson_id) values (v_member, p_agent_key, p_lesson_id)
    on conflict on constraint agent_conversations_thread_unique do update set agent_key = excluded.agent_key
    returning id into v_conversation;

    if exists (select 1 from public.agent_runs r where r.conversation_id = v_conversation and r.status in ('queued', 'running', 'waiting')) then
      raise exception using errcode = 'ON005', message = 'the conversation has an active run';
    end if;

    insert into public.agent_runs (conversation_id, member_id, agent_key, definition_hash, entry_skill)
    values (v_conversation, v_member, p_agent_key, p_definition_hash, p_entry_skill)
    returning id into v_run;

    insert into public.agent_messages (id, conversation_id, member_id, run_id, role, content, context)
    values (p_message_id, v_conversation, v_member, v_run, 'user', jsonb_build_array(jsonb_build_object('type', 'text', 'text', p_text)), p_context);

    insert into pgboss.job (name, data, retry_limit, retry_delay, retry_backoff, retry_delay_max, expire_seconds, deletion_seconds, keep_until, policy, dead_letter, heartbeat_seconds)
    select q.name, jsonb_build_object('runId', v_run), q.retry_limit, q.retry_delay, q.retry_backoff, q.retry_delay_max, q.expire_seconds, q.deletion_seconds,
      now() + q.retention_seconds * interval '1 second', q.policy, q.dead_letter, q.heartbeat_seconds
    from pgboss.queue q where q.name = 'agent-run';
    if not found then
      raise exception using errcode = 'ON006', message = 'the agent-run queue does not exist; start the worker once';
    end if;
  exception when unique_violation then
    -- Two submissions of one message raced: the other one won. Its run is the answer.
    select m.run_id into v_run from public.agent_messages m where m.id = p_message_id and m.member_id = v_member;
    if found then return v_run; end if;
    raise exception using errcode = 'ON005', message = 'the conversation has an active run';
  end;

  return v_run;
end $$;


create or replace function public.lesson_author(p_lesson uuid) returns table (display_name text, avatar text)
language sql stable security definer set search_path = '' as $$
  select coalesce(nullif(btrim(m.display_name), ''), nullif(btrim(m.nickname), ''), ''), m.avatar
  from public.lessons l
  join public.members m on m.id = l.created_by
  where l.id = p_lesson and l.shared_at is not null and not l.is_deleted
    and (select private.is_active_member())
    and (l.created_by = (select auth.uid()) or (l.status in ('shared', 'published') and (select private.lesson_is_open(l.id))))
$$;

-- The daily review rates as the service role with a member id: the same gate for that member (the newest body, with the two lesson checks changed).
create or replace function public.store_review_rating(
  p_id uuid, p_member uuid, p_item uuid, p_rating text,
  p_schedule jsonb, p_due_at timestamptz, p_now timestamptz, p_day_start timestamptz, p_day_end timestamptz, p_attempt uuid default null
) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  item public.review_items;
  earlier public.review_ratings;
  ends boolean;
begin
  -- The row lock makes two requests for one item take turns.
  select * into item from public.review_items i where i.id = p_item and i.member_id = p_member for update;
  if not found then
    raise exception using errcode = 'ON008', message = 'no such review item';
  end if;

  select * into earlier from public.review_ratings r where r.id = p_id;
  if found then
    if earlier.member_id = p_member and earlier.review_item_id = p_item then
      return jsonb_build_object(
        'rating', earlier.rating, 'due_at', item.due_at, 'ends_review', earlier.ends_review,
        'earns_star', earlier.ends_review and not exists (
          select 1 from public.review_ratings r
          where r.member_id = p_member and r.ends_review and r.id <> earlier.id
            and r.created_at >= p_day_start and r.created_at < p_day_end
            and (r.created_at, r.id) < (earlier.created_at, earlier.id))
      );
    end if;
    raise exception using errcode = 'unique_violation', message = 'rating id in use';
  end if;

  if not exists (
    select 1 from public.lessons l where l.id = item.lesson_id and l.status in ('shared', 'published') and not l.is_deleted
      and (l.created_by = p_member or private.lesson_open_to(l.id, p_member))
  ) then
    raise exception using errcode = 'ON011', message = 'the lesson of the item is not available';
  end if;
  if item.due_at > p_now then
    raise exception using errcode = 'ON009', message = 'the item is not due';
  end if;
  if (select count(distinct r.review_item_id) from public.review_ratings r
      where r.member_id = p_member and r.created_at >= p_day_start and r.created_at < p_day_end and r.review_item_id <> p_item) >= 3 then
    raise exception using errcode = 'ON010', message = 'three items are rated today';
  end if;

  update public.review_items set schedule = p_schedule, due_at = p_due_at, last_rated_at = p_now where id = p_item;

  ends := (
    select count(distinct r.review_item_id) from public.review_ratings r
    where r.member_id = p_member and r.created_at >= p_day_start and r.created_at < p_day_end and r.review_item_id <> p_item
  ) + 1 >= 3
  or not exists (
    select 1 from public.review_items i
    where i.member_id = p_member and i.due_at <= p_now
      and exists (
        select 1 from public.lessons l where l.id = i.lesson_id and l.status in ('shared', 'published') and not l.is_deleted
          and (l.created_by = p_member or private.lesson_open_to(l.id, p_member))
      )
  );

  insert into public.review_ratings (id, member_id, review_item_id, rating, attempt_id, ends_review, created_at)
    values (p_id, p_member, p_item, p_rating, p_attempt, ends, p_now);
  return jsonb_build_object(
    'rating', p_rating, 'due_at', p_due_at, 'ends_review', ends,
    'earns_star', ends and not exists (
      select 1 from public.review_ratings r
      where r.member_id = p_member and r.ends_review and r.id <> p_id and r.created_at >= p_day_start and r.created_at < p_day_end)
  );
end $$;
