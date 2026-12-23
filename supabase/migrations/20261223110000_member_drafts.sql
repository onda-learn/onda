-- ADR-0035: every member owns the drafts they author. A lesson gains the status `shared`. Only the author reads and
-- changes a draft and its parts; every active member reads a shared or published lesson. A member's own write cannot
-- change `status`: the functions that share, publish and decline come with later stories, and the owner connection
-- (the seed, Studio, the SQL editor) still can.

-- ---------------------------------------------------------------------------------------------
-- Columns and constraints
-- ---------------------------------------------------------------------------------------------

alter table public.lessons
  add column shared_at timestamptz,
  add column declined_at timestamptz,
  add column declined_by uuid references public.members (id),
  add column decline_note text;

create index on public.lessons (declined_by);

alter table public.lessons
  drop constraint lessons_status_check,
  drop constraint lessons_published_has_title_and_goal,
  drop constraint lessons_published_pair;

alter table public.lessons
  add constraint lessons_status_check check (status in ('draft', 'shared', 'published')),
  add constraint lessons_shared_has_title_and_goal check (status = 'draft' or (coalesce(title ~ '\S', false) and coalesce(goal ~ '\S', false))),
  add constraint lessons_published_pair check (
    (status = 'published' and published_at is not null and published_by is not null)
    or (status <> 'published' and published_at is null and published_by is null)
  ),
  add constraint lessons_shared_at_agrees check (
    (status = 'draft' and shared_at is null) or (status = 'shared' and shared_at is not null) or status = 'published'
  ),
  add constraint lessons_declined_together check (
    (declined_at is null and declined_by is null and decline_note is null)
    or (status = 'shared' and declined_at is not null and declined_by is not null and char_length(decline_note) between 1 and 500)
  );

-- Status moves forward only: draft to shared or published, shared to published.
create function private.lesson_status_moves() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status is distinct from old.status
    and not ((old.status = 'draft' and new.status in ('shared', 'published')) or (old.status = 'shared' and new.status = 'published')) then
    raise exception using
      errcode = 'check_violation',
      constraint = 'lessons_status_one_way',
      message = format('lessons.status cannot change from %s to %s', old.status, new.status);
  end if;
  return new;
end $$;

revoke all on function private.lesson_status_moves() from public;

drop trigger status_one_way on public.lessons;
create trigger status_one_way before update on public.lessons for each row execute function private.lesson_status_moves();

-- ---------------------------------------------------------------------------------------------
-- Grants: a member's own write never names a status column.
-- ---------------------------------------------------------------------------------------------

revoke update (status, published_at, published_by) on table public.lessons from authenticated;

-- ---------------------------------------------------------------------------------------------
-- lessons
-- ---------------------------------------------------------------------------------------------

drop policy lessons_select on public.lessons;
drop policy lessons_insert on public.lessons;
drop policy lessons_update on public.lessons;
drop function private.lesson_states();

-- The stored rows of lessons that are not drafts, for lessons_update. A policy on lessons cannot select from lessons
-- itself: Postgres refuses the recursion. Returns the caller's own lessons, and any lesson to an admin.
create function private.lesson_states()
returns table (id uuid, status text, title text, goal text, content_language text, version integer)
language sql stable security definer set search_path = '' as $$
  select l.id, l.status, l.title, l.goal, l.content_language, l.version
  from public.lessons l
  where not l.is_deleted and l.status <> 'draft' and (l.created_by = (select auth.uid()) or (select private.is_admin()))
$$;

revoke all on function private.lesson_states() from public;
grant execute on function private.lesson_states() to authenticated;

-- The author reads a lesson in every status; every member reads a shared or published one. No read returns a deleted
-- lesson. The second branch only lets the statement that soft-deletes a row see it, which Postgres requires of an
-- UPDATE: deleted_at equals now() within the deleting transaction alone.
create policy lessons_select on public.lessons for select to authenticated
  using (
    (select private.is_active_member()) and (
      (not is_deleted and (status in ('shared', 'published') or created_by = (select auth.uid())))
      or (deleted_at = now() and (created_by = (select auth.uid()) or (select private.is_admin())))
    )
  );
-- The database sets created_by from the session (stamp_row), so the client cannot name an author.
create policy lessons_insert on public.lessons for insert to authenticated
  with check ((select private.is_active_member()) and status = 'draft' and not is_deleted and created_by = (select auth.uid()));
-- The author takes any change to a draft. A shared or published lesson takes only the soft-delete trio: the new row
-- must match a stored state, which also refuses a stale write that raced a status move. The author may soft-delete a
-- draft or shared lesson; an admin, a shared or published one. Status is not writable by a member (column grants).
create policy lessons_update on public.lessons for update to authenticated
  using (
    (select private.is_active_member()) and not is_deleted and (
      (created_by = (select auth.uid()) and status in ('draft', 'shared'))
      or ((select private.is_admin()) and status in ('shared', 'published'))
    )
  )
  with check (
    (select private.is_active_member()) and (
      (status = 'draft' and created_by = (select auth.uid()))
      or (id, title, goal, content_language, version) in (
        select s.id, s.title, s.goal, s.content_language, s.version from private.lesson_states() s
      )
    )
  );

-- ---------------------------------------------------------------------------------------------
-- Parts of a lesson: readable as the lesson, writable by the author while the lesson is a draft.
-- Answer keys and sources: the author in every status, an admin once the lesson is shared or published.
-- ---------------------------------------------------------------------------------------------

drop policy lesson_activities_select on public.lesson_activities;
drop policy lesson_activities_insert on public.lesson_activities;
drop policy lesson_activities_update on public.lesson_activities;
drop policy lesson_activities_delete on public.lesson_activities;
create policy lesson_activities_select on public.lesson_activities for select to authenticated
  using ((select private.is_active_member()) and lesson_id in (select l.id from public.lessons l where not l.is_deleted and (l.status in ('shared', 'published') or l.created_by = (select auth.uid()))));
create policy lesson_activities_insert on public.lesson_activities for insert to authenticated
  with check ((select private.is_active_member()) and lesson_id in (select l.id from public.lessons l where l.status = 'draft' and not l.is_deleted and l.created_by = (select auth.uid())));
create policy lesson_activities_update on public.lesson_activities for update to authenticated
  using ((select private.is_active_member()) and lesson_id in (select l.id from public.lessons l where l.status = 'draft' and not l.is_deleted and l.created_by = (select auth.uid())))
  with check ((select private.is_active_member()) and lesson_id in (select l.id from public.lessons l where l.status = 'draft' and not l.is_deleted and l.created_by = (select auth.uid())));
create policy lesson_activities_delete on public.lesson_activities for delete to authenticated
  using ((select private.is_active_member()) and lesson_id in (select l.id from public.lessons l where l.status = 'draft' and not l.is_deleted and l.created_by = (select auth.uid())));

drop policy quiz_questions_select on public.quiz_questions;
drop policy quiz_questions_insert on public.quiz_questions;
drop policy quiz_questions_update on public.quiz_questions;
drop policy quiz_questions_delete on public.quiz_questions;
create policy quiz_questions_select on public.quiz_questions for select to authenticated
  using ((select private.is_active_member()) and lesson_id in (select l.id from public.lessons l where not l.is_deleted and (l.status in ('shared', 'published') or l.created_by = (select auth.uid()))));
create policy quiz_questions_insert on public.quiz_questions for insert to authenticated
  with check ((select private.is_active_member()) and lesson_id in (select l.id from public.lessons l where l.status = 'draft' and not l.is_deleted and l.created_by = (select auth.uid())));
create policy quiz_questions_update on public.quiz_questions for update to authenticated
  using ((select private.is_active_member()) and lesson_id in (select l.id from public.lessons l where l.status = 'draft' and not l.is_deleted and l.created_by = (select auth.uid())))
  with check ((select private.is_active_member()) and lesson_id in (select l.id from public.lessons l where l.status = 'draft' and not l.is_deleted and l.created_by = (select auth.uid())));
create policy quiz_questions_delete on public.quiz_questions for delete to authenticated
  using ((select private.is_active_member()) and lesson_id in (select l.id from public.lessons l where l.status = 'draft' and not l.is_deleted and l.created_by = (select auth.uid())));

drop policy lesson_flashcards_select on public.lesson_flashcards;
drop policy lesson_flashcards_insert on public.lesson_flashcards;
drop policy lesson_flashcards_update on public.lesson_flashcards;
drop policy lesson_flashcards_delete on public.lesson_flashcards;
create policy lesson_flashcards_select on public.lesson_flashcards for select to authenticated
  using ((select private.is_active_member()) and lesson_id in (select l.id from public.lessons l where not l.is_deleted and (l.status in ('shared', 'published') or l.created_by = (select auth.uid()))));
create policy lesson_flashcards_insert on public.lesson_flashcards for insert to authenticated
  with check ((select private.is_active_member()) and lesson_id in (select l.id from public.lessons l where l.status = 'draft' and not l.is_deleted and l.created_by = (select auth.uid())));
create policy lesson_flashcards_update on public.lesson_flashcards for update to authenticated
  using ((select private.is_active_member()) and lesson_id in (select l.id from public.lessons l where l.status = 'draft' and not l.is_deleted and l.created_by = (select auth.uid())))
  with check ((select private.is_active_member()) and lesson_id in (select l.id from public.lessons l where l.status = 'draft' and not l.is_deleted and l.created_by = (select auth.uid())));
create policy lesson_flashcards_delete on public.lesson_flashcards for delete to authenticated
  using ((select private.is_active_member()) and lesson_id in (select l.id from public.lessons l where l.status = 'draft' and not l.is_deleted and l.created_by = (select auth.uid())));

drop policy quiz_question_keys_select on public.quiz_question_keys;
drop policy quiz_question_keys_insert on public.quiz_question_keys;
drop policy quiz_question_keys_update on public.quiz_question_keys;
drop policy quiz_question_keys_delete on public.quiz_question_keys;
create policy quiz_question_keys_select on public.quiz_question_keys for select to authenticated
  using ((select private.is_active_member()) and lesson_id in (select l.id from public.lessons l where not l.is_deleted and (l.created_by = (select auth.uid()) or (l.status in ('shared', 'published') and (select private.is_admin())))));
create policy quiz_question_keys_insert on public.quiz_question_keys for insert to authenticated
  with check ((select private.is_active_member()) and lesson_id in (select l.id from public.lessons l where l.status = 'draft' and not l.is_deleted and l.created_by = (select auth.uid())));
create policy quiz_question_keys_update on public.quiz_question_keys for update to authenticated
  using ((select private.is_active_member()) and lesson_id in (select l.id from public.lessons l where l.status = 'draft' and not l.is_deleted and l.created_by = (select auth.uid())))
  with check ((select private.is_active_member()) and lesson_id in (select l.id from public.lessons l where l.status = 'draft' and not l.is_deleted and l.created_by = (select auth.uid())));
create policy quiz_question_keys_delete on public.quiz_question_keys for delete to authenticated
  using ((select private.is_active_member()) and lesson_id in (select l.id from public.lessons l where l.status = 'draft' and not l.is_deleted and l.created_by = (select auth.uid())));

drop policy lesson_sources_select on public.lesson_sources;
drop policy lesson_sources_insert on public.lesson_sources;
drop policy lesson_sources_update on public.lesson_sources;
drop policy lesson_sources_delete on public.lesson_sources;
create policy lesson_sources_select on public.lesson_sources for select to authenticated
  using ((select private.is_active_member()) and lesson_id in (select l.id from public.lessons l where not l.is_deleted and (l.created_by = (select auth.uid()) or (l.status in ('shared', 'published') and (select private.is_admin())))));
create policy lesson_sources_insert on public.lesson_sources for insert to authenticated
  with check ((select private.is_active_member()) and lesson_id in (select l.id from public.lessons l where l.status = 'draft' and not l.is_deleted and l.created_by = (select auth.uid())));
create policy lesson_sources_update on public.lesson_sources for update to authenticated
  using ((select private.is_active_member()) and lesson_id in (select l.id from public.lessons l where l.status = 'draft' and not l.is_deleted and l.created_by = (select auth.uid())))
  with check ((select private.is_active_member()) and lesson_id in (select l.id from public.lessons l where l.status = 'draft' and not l.is_deleted and l.created_by = (select auth.uid())));
create policy lesson_sources_delete on public.lesson_sources for delete to authenticated
  using ((select private.is_active_member()) and lesson_id in (select l.id from public.lessons l where l.status = 'draft' and not l.is_deleted and l.created_by = (select auth.uid())));

-- ---------------------------------------------------------------------------------------------
-- Mây: a run may be about a lesson the caller reads.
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
    where l.id = p_lesson_id and not l.is_deleted and (l.status in ('shared', 'published') or l.created_by = v_member)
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

