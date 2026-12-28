-- The author updates a shared or published lesson in place (ADR-0050). The update is a draft that names its lesson. Applying
-- it moves its content into that lesson: an unchanged part keeps its id, a replaced one is retired, so every record still
-- points at what the member saw.

alter table public.lessons
  add column edition integer not null default 1,
  add column updates_lesson_id uuid references public.lessons (id),
  add column submitted_at timestamptz,
  add constraint lessons_edition_positive check (edition >= 1),
  add constraint lessons_update_is_draft check (updates_lesson_id is null or status = 'draft'),
  add constraint lessons_submitted_is_update check (submitted_at is null or (updates_lesson_id is not null and declined_at is null));

-- A declined update stays a draft, so its author corrects it and sends it again.
alter table public.lessons drop constraint lessons_declined_together;
alter table public.lessons add constraint lessons_declined_together check (
  (declined_at is null and declined_by is null and decline_note is null)
  or (
    (status = 'shared' or updates_lesson_id is not null)
    and declined_at is not null and declined_by is not null and decline_note is not null
    and char_length(decline_note) between 1 and 500
  )
);

create unique index lessons_one_open_update on public.lessons (updates_lesson_id) where updates_lesson_id is not null and not is_deleted;

alter table public.lesson_activities add column retired_at timestamptz;
alter table public.quiz_questions add column retired_at timestamptz;
alter table public.lesson_flashcards add column retired_at timestamptz;

-- A retired part keeps its position, and no longer holds it.
alter table public.lesson_activities drop constraint lesson_activities_position_unique;
alter table public.lesson_activities add constraint lesson_activities_position_unique
  exclude using btree (lesson_id with =, position with =) where (retired_at is null) deferrable initially deferred;
alter table public.quiz_questions drop constraint quiz_questions_position_unique;
alter table public.quiz_questions add constraint quiz_questions_position_unique
  exclude using btree (activity_id with =, position with =) where (retired_at is null) deferrable initially deferred;
alter table public.lesson_flashcards drop constraint lesson_flashcards_position_unique;
alter table public.lesson_flashcards add constraint lesson_flashcards_position_unique
  exclude using btree (lesson_id with =, position with =) where (retired_at is null) deferrable initially deferred;
-- The former constraints also served every lookup by lesson, retired rows included. `quiz_questions` has such an index.
create index lesson_activities_lesson_id_idx on public.lesson_activities (lesson_id);
create index lesson_flashcards_lesson_id_idx on public.lesson_flashcards (lesson_id);

-- The edition of the lesson in which the member last completed the step.
alter table public.activity_progress
  add column edition integer not null default 1,
  add constraint activity_progress_edition_positive check (edition >= 1);
grant update (edition) on public.activity_progress to service_role;

-- A changed update is no longer the one the author sent, so it leaves the review list. A member can write the rows of
-- their draft without the server, so every content write counts, and each one raises the version: an answer names the
-- version that the admin read, also after the author sent the update again.
create function private.withdraw_changed_update() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.submitted_at := null;
  new.version := greatest(new.version, old.version + 1);
  return new;
end $$;
revoke all on function private.withdraw_changed_update() from public;
create trigger withdraw_changed_update before update on public.lessons
  for each row when (
    old.submitted_at is not null
    and (new.version, new.title, new.goal, new.content_language) is distinct from (old.version, old.title, old.goal, old.content_language)
  )
  execute function private.withdraw_changed_update();
-- A member writes the version of a draft, and could otherwise set back the one that the admin read.
create function private.refuse_older_version() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception using errcode = 'check_violation', constraint = 'lessons_version_rises', message = 'a lesson version never goes back';
end $$;
revoke all on function private.refuse_older_version() from public;
create trigger refuse_older_version before update of version on public.lessons
  for each row when (new.version < old.version) execute function private.refuse_older_version();
create function private.withdraw_update_of_part() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op <> 'INSERT' then
    update public.lessons set submitted_at = null, version = version + 1 where id = old.lesson_id and submitted_at is not null;
  end if;
  if tg_op <> 'DELETE' then
    update public.lessons set submitted_at = null, version = version + 1 where id = new.lesson_id and submitted_at is not null;
  end if;
  return null;
end $$;
revoke all on function private.withdraw_update_of_part() from public;
create trigger withdraw_changed_update after insert or update or delete on public.lesson_activities
  for each row execute function private.withdraw_update_of_part();
create trigger withdraw_changed_update after insert or update or delete on public.quiz_questions
  for each row execute function private.withdraw_update_of_part();
create trigger withdraw_changed_update after insert or update or delete on public.quiz_question_keys
  for each row execute function private.withdraw_update_of_part();
create trigger withdraw_changed_update after insert or update or delete on public.lesson_flashcards
  for each row execute function private.withdraw_update_of_part();
create trigger withdraw_changed_update after insert or update or delete on public.lesson_captions
  for each row execute function private.withdraw_update_of_part();
create trigger withdraw_changed_update after insert or update or delete on public.lesson_sources
  for each row execute function private.withdraw_update_of_part();

-- An update has no use without its lesson.
create function private.delete_open_update() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.lessons set is_deleted = true, submitted_at = null where updates_lesson_id = new.id and not is_deleted;
  return null;
end $$;
revoke all on function private.delete_open_update() from public;
create trigger delete_open_update after update of is_deleted on public.lessons
  for each row when (new.is_deleted and not old.is_deleted)
  execute function private.delete_open_update();

-- An admin reads an update that waits, with its parts. Members read only the parts in use.
drop policy lessons_select on public.lessons;
create policy lessons_select on public.lessons for select to authenticated using (
  (select private.is_active_member())
  and (
    (not is_deleted and (
      created_by = (select auth.uid())
      -- A published lesson is open to every active member, so only a shared one pays for the call.
      or status = 'published'
      or (status = 'shared' and (select private.lesson_is_open(id)))
      or (submitted_at is not null and (select private.is_admin()))
    ))
    or (deleted_at = now() and (created_by = (select auth.uid()) or (select private.is_admin())))
  )
);

drop policy lesson_activities_select on public.lesson_activities;
create policy lesson_activities_select on public.lesson_activities for select to authenticated using (
  (select private.is_active_member()) and retired_at is null
  and lesson_id in (
    select l.id from public.lessons l
    where not l.is_deleted and (l.status in ('shared', 'published') or l.submitted_at is not null or l.created_by = (select auth.uid()))
  )
);

drop policy quiz_questions_select on public.quiz_questions;
create policy quiz_questions_select on public.quiz_questions for select to authenticated using (
  (select private.is_active_member()) and retired_at is null
  and lesson_id in (
    select l.id from public.lessons l
    where not l.is_deleted and (l.status in ('shared', 'published') or l.submitted_at is not null or l.created_by = (select auth.uid()))
  )
);

drop policy lesson_flashcards_select on public.lesson_flashcards;
create policy lesson_flashcards_select on public.lesson_flashcards for select to authenticated using (
  (select private.is_active_member()) and retired_at is null
  and lesson_id in (
    select l.id from public.lessons l
    where not l.is_deleted and (l.status in ('shared', 'published') or l.submitted_at is not null or l.created_by = (select auth.uid()))
  )
);

drop policy lesson_captions_select on public.lesson_captions;
create policy lesson_captions_select on public.lesson_captions for select to authenticated using (
  (select private.is_active_member())
  and lesson_id in (
    select l.id from public.lessons l
    where not l.is_deleted and (l.status in ('shared', 'published') or l.submitted_at is not null or l.created_by = (select auth.uid()))
  )
);

drop policy quiz_question_keys_select on public.quiz_question_keys;
create policy quiz_question_keys_select on public.quiz_question_keys for select to authenticated using (
  (select private.is_active_member())
  and lesson_id in (
    select l.id from public.lessons l
    where not l.is_deleted and (
      l.created_by = (select auth.uid())
      or ((l.status in ('shared', 'published') or l.submitted_at is not null) and (select private.is_admin()))
    )
  )
);

drop policy lesson_sources_select on public.lesson_sources;
create policy lesson_sources_select on public.lesson_sources for select to authenticated using (
  (select private.is_active_member())
  and lesson_id in (
    select l.id from public.lessons l
    where not l.is_deleted and (
      l.created_by = (select auth.uid())
      or ((l.status in ('shared', 'published') or l.submitted_at is not null) and (select private.is_admin()))
    )
  )
);

-- The author's open update of their lesson, made on the first call as a copy of the lesson.
create function public.start_lesson_update(p_lesson uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_update uuid;
begin
  if not (select private.is_active_member()) then
    raise exception using errcode = 'ON022', message = 'the caller is not an active member';
  end if;
  perform 1 from public.lessons l
  where l.id = p_lesson and l.created_by = (select auth.uid()) and l.status in ('shared', 'published') and not l.is_deleted
  for update;
  if not found then
    raise exception using errcode = 'ON020', message = 'no shared or published lesson of the caller has this id';
  end if;
  select l.id into v_update from public.lessons l where l.updates_lesson_id = p_lesson and not l.is_deleted;
  if v_update is null then
    v_update := public.copy_lesson(p_lesson);
    update public.lessons set updates_lesson_id = p_lesson where id = v_update;
  end if;
  return v_update;
end $$;
revoke all on function public.start_lesson_update(uuid) from public, anon, service_role;
grant execute on function public.start_lesson_update(uuid) to authenticated;

-- As before, and an applied update may write the tracks of its lesson.
create or replace function private.check_lesson_caption() returns trigger
language plpgsql set search_path = '' as $$
declare
  v_status text;
  v_language text;
  broken text;
begin
  -- The lock holds the lesson still until this write ends, and reads the lesson as it is after any wait. The policy below
  -- judges the lesson as it was when the statement started, so it alone would let a track into a lesson shared meanwhile.
  select l.status, l.content_language into v_status, v_language from public.lessons l where l.id = new.lesson_id for share;
  if v_status is distinct from 'draft' and current_setting('onda.applying_update_of', true) is distinct from new.lesson_id::text then
    broken := 'lesson_captions_draft_only';
  elsif lower(v_language) = lower(new.language) then
    broken := 'lesson_captions_not_lesson_language';
  elsif not exists (select 1 from public.lesson_activities a where a.id = new.activity_id and a.kind = 'video') then
    broken := 'lesson_captions_only_video';
  end if;
  if broken is not null then
    raise exception using errcode = 'check_violation', constraint = broken, message = 'lesson_captions refused a track';
  end if;
  return new;
end $$;

-- A deck without the ids of its slides: a copy gives each slide a new one.
create function private.slides_without_ids(p_content jsonb) returns jsonb
language sql immutable set search_path = '' as $$
  select coalesce(jsonb_agg(s.slide - 'id' order by s.n), '[]'::jsonb)
  from jsonb_array_elements(p_content -> 'slides') with ordinality as s (slide, n)
$$;
revoke all on function private.slides_without_ids(jsonb) from public;

-- How many questions two quizzes share, key included.
create function private.shared_questions(p_activity uuid, p_other uuid) returns bigint
language sql stable set search_path = '' as $$
  select count(*) from public.quiz_questions q
  join public.quiz_question_keys k on k.question_id = q.id
  where q.activity_id = p_activity and q.retired_at is null and exists (
    select 1 from public.quiz_questions o
    join public.quiz_question_keys ok on ok.question_id = o.id
    where o.activity_id = p_other and o.retired_at is null and o.content = q.content and ok.key = k.key
  )
$$;
revoke all on function private.shared_questions(uuid, uuid) from public;

-- Moves an update into its lesson and removes the update. The caller checked the right and the publication rules.
create function private.apply_lesson_update(p_update uuid) returns text
language plpgsql set search_path = '' as $$
declare
  v_update public.lessons;
  v_lesson public.lessons;
  v_activity public.lesson_activities;
  v_question record;
  v_finished uuid[];
  v_kept uuid[] := '{}';
  v_kept_questions uuid[] := '{}';
  v_kept_flashcards uuid[] := '{}';
  v_match uuid;
begin
  select * into v_update from public.lessons l where l.id = p_update;
  select * into v_lesson from public.lessons l
  where l.id = v_update.updates_lesson_id and l.status in ('shared', 'published') and not l.is_deleted for update;
  if not found then
    raise exception using errcode = 'ON020', message = 'the lesson of this update is gone';
  end if;

  -- Read before anything moves: these members stay finished.
  v_finished := array(
    select s.member_id from (select distinct p.member_id from public.activity_progress p where p.lesson_id = v_lesson.id) s
    where private.finished_lesson(s.member_id, v_lesson.id)
    order by s.member_id
  );

  -- Before the language changes: a track may not have the lesson's language, even for a moment.
  perform set_config('onda.applying_update_of', v_lesson.id::text, true);
  delete from public.lesson_captions c where c.lesson_id = v_lesson.id;
  -- The worker makes them again. They name activities that may retire.
  delete from public.lesson_passages p where p.lesson_id = v_lesson.id;
  update public.lessons set
    title = v_update.title, goal = v_update.goal, content_language = v_update.content_language,
    edition = v_lesson.edition + 1, version = v_lesson.version + 1,
    declined_at = null, declined_by = null, decline_note = null
  where id = v_lesson.id;

  for v_activity in select * from public.lesson_activities a where a.lesson_id = p_update order by a.position loop
    -- The same step: a Video or Slides stays only with the same content. A Quiz stays the one it shares most questions
    -- with, or the first that no other Quiz of the update shares any with.
    select a.id into v_match from public.lesson_activities a
    where a.lesson_id = v_lesson.id and a.retired_at is null and a.kind = v_activity.kind and a.id <> all (v_kept)
      and case a.kind
        when 'quiz' then private.shared_questions(a.id, v_activity.id) > 0 or not exists (
          select 1 from public.lesson_activities u
          where u.lesson_id = p_update and u.kind = 'quiz' and private.shared_questions(a.id, u.id) > 0
        )
        when 'slides' then private.slides_without_ids(a.content) = private.slides_without_ids(v_activity.content)
        else a.content = v_activity.content and a.file_id is not distinct from v_activity.file_id
      end
    order by case a.kind when 'quiz' then private.shared_questions(a.id, v_activity.id) else 0 end desc, a.position limit 1;
    if v_match is null then
      insert into public.lesson_activities (lesson_id, kind, position, title, description, file_id, content, transcript)
      values (
        v_lesson.id, v_activity.kind, v_activity.position, v_activity.title, v_activity.description, v_activity.file_id,
        v_activity.content, v_activity.transcript
      ) returning id into v_match;
    else
      update public.lesson_activities set
        position = v_activity.position, title = v_activity.title, description = v_activity.description,
        content = v_activity.content, transcript = v_activity.transcript
      where id = v_match;
    end if;
    v_kept := v_kept || v_match;

    insert into public.lesson_captions (activity_id, lesson_id, language, passages)
    select v_match, v_lesson.id, c.language, c.passages from public.lesson_captions c where c.activity_id = v_activity.id;

    for v_question in
      select q.kind, q.position, q.content, k.key from public.quiz_questions q
      join public.quiz_question_keys k on k.question_id = q.id
      where q.activity_id = v_activity.id order by q.position
    loop
      declare
        v_same uuid;
      begin
        select q.id into v_same from public.quiz_questions q
        join public.quiz_question_keys k on k.question_id = q.id
        where q.activity_id = v_match and q.retired_at is null and q.content = v_question.content and k.key = v_question.key
          and q.id <> all (v_kept_questions)
        order by q.position limit 1;
        if v_same is null then
          insert into public.quiz_questions (activity_id, lesson_id, kind, position, content)
          values (v_match, v_lesson.id, v_question.kind, v_question.position, v_question.content) returning id into v_same;
          insert into public.quiz_question_keys (question_id, lesson_id, key) values (v_same, v_lesson.id, v_question.key);
        else
          update public.quiz_questions set position = v_question.position where id = v_same;
        end if;
        v_kept_questions := v_kept_questions || v_same;
      end;
    end loop;
  end loop;

  update public.lesson_activities set retired_at = now()
  where lesson_id = v_lesson.id and retired_at is null and id <> all (v_kept);
  update public.quiz_questions set retired_at = now()
  where lesson_id = v_lesson.id and retired_at is null and id <> all (v_kept_questions);

  for v_question in select f.position, f.front, f.back from public.lesson_flashcards f where f.lesson_id = p_update order by f.position loop
    select f.id into v_match from public.lesson_flashcards f
    where f.lesson_id = v_lesson.id and f.retired_at is null and f.front = v_question.front and f.back = v_question.back
      and f.id <> all (v_kept_flashcards)
    order by f.position limit 1;
    if v_match is null then
      insert into public.lesson_flashcards (lesson_id, position, front, back)
      values (v_lesson.id, v_question.position, v_question.front, v_question.back) returning id into v_match;
    else
      update public.lesson_flashcards set position = v_question.position where id = v_match;
    end if;
    v_kept_flashcards := v_kept_flashcards || v_match;
  end loop;
  update public.lesson_flashcards set retired_at = now()
  where lesson_id = v_lesson.id and retired_at is null and id <> all (v_kept_flashcards);

  -- No record points at a source.
  delete from public.lesson_sources s where s.lesson_id = v_lesson.id;
  insert into public.lesson_sources (lesson_id, kind, file_id, content)
  select v_lesson.id, s.kind, s.file_id, s.content from public.lesson_sources s where s.lesson_id = p_update;

  -- A finished member stays finished: each new step takes the moment and the edition of what they finished, so it adds no
  -- learning day and no star.
  insert into public.activity_progress (member_id, activity_id, lesson_id, created_at, edition)
  select p.member_id, a.id, v_lesson.id, max(p.created_at), max(p.edition)
  from public.activity_progress p
  cross join public.lesson_activities a
  where p.lesson_id = v_lesson.id and p.member_id = any (v_finished) and a.lesson_id = v_lesson.id and a.retired_at is null
  group by p.member_id, a.id
  order by p.member_id
  on conflict (member_id, activity_id) do nothing;
  -- Read again: a member whose only open step was removed has finished now, and starts their review.
  -- A new item first returns the next day.
  v_finished := array(
    select s.member_id from (select distinct p.member_id from public.activity_progress p where p.lesson_id = v_lesson.id) s
    where private.finished_lesson(s.member_id, v_lesson.id)
    order by s.member_id
  );
  insert into public.review_items (member_id, lesson_id, question_id, due_at)
  select m.id, v_lesson.id, q.id, now() + interval '1 day' from unnest(v_finished) as m (id)
  cross join public.quiz_questions q
  where q.lesson_id = v_lesson.id and q.retired_at is null
    and exists (select 1 from public.question_attempts t where t.member_id = m.id and t.question_id = q.id)
  on conflict do nothing;
  insert into public.review_items (member_id, lesson_id, flashcard_id, due_at)
  select m.id, v_lesson.id, f.id, now() + interval '1 day' from unnest(v_finished) as m (id)
  cross join public.lesson_flashcards f
  where f.lesson_id = v_lesson.id and f.retired_at is null
  on conflict do nothing;

  perform set_config('onda.applying_update_of', '', true);
  update public.lessons set is_deleted = true, submitted_at = null where id = p_update;
  return v_lesson.status;
end $$;
revoke all on function private.apply_lesson_update(uuid) from public, anon, authenticated, service_role;

-- Sharing an update applies it, or sends it to the admins when the lesson is published and the author is not an admin.
create or replace function public.share_lesson(p_lesson uuid, p_version integer) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_member uuid := (select auth.uid());
  v_lesson public.lessons;
  v_status text;
begin
  if not (select private.is_active_member()) then
    raise exception using errcode = 'ON022', message = 'the caller is not an active member';
  end if;
  -- The lesson before its update, the order in which removing a lesson locks them.
  perform 1 from public.lessons l
  where l.id = (select u.updates_lesson_id from public.lessons u where u.id = p_lesson) for update;
  select * into v_lesson from public.lessons l
  where l.id = p_lesson and l.created_by = v_member and l.status = 'draft' and not l.is_deleted for update;
  if not found then
    raise exception using errcode = 'ON020', message = 'no draft of the caller has this id';
  end if;
  if v_lesson.version <> p_version then
    raise exception using errcode = 'ON021', message = 'the lesson changed since it was read';
  end if;

  if not exists (select 1 from public.lesson_activities a where a.lesson_id = p_lesson and a.kind in ('video', 'slides'))
    or not exists (select 1 from public.lesson_activities a where a.lesson_id = p_lesson and a.kind = 'quiz')
    or exists (
      select 1 from public.lesson_activities a
      where a.lesson_id = p_lesson and a.kind = 'quiz'
        and not exists (select 1 from public.quiz_questions q where q.activity_id = a.id)
    )
    or exists (
      select 1 from public.quiz_questions q
      left join public.quiz_question_keys k on k.question_id = q.id
      where q.lesson_id = p_lesson
        and (
          select count(*)
          from jsonb_array_elements(
            case when jsonb_typeof(q.content -> 'choices') = 'array' then q.content -> 'choices' else '[]'::jsonb end
          ) as c (choice)
          where c.choice ->> 'id' = k.key ->> 'correct_choice_id'
        ) <> 1
    )
  then
    raise exception using errcode = 'ON024', message = 'the lesson does not meet the publication rules';
  end if;

  if v_lesson.updates_lesson_id is not null then
    select l.status into v_status from public.lessons l
    where l.id = v_lesson.updates_lesson_id and l.status in ('shared', 'published') and not l.is_deleted;
    if not found then
      raise exception using errcode = 'ON020', message = 'the lesson of this update is gone';
    end if;
    if coalesce(btrim(v_lesson.title), '') = '' or coalesce(btrim(v_lesson.goal), '') = '' then
      raise exception using errcode = 'ON024', message = 'the lesson does not meet the publication rules';
    end if;
    if v_status = 'shared' or (select private.is_admin()) then
      perform private.apply_lesson_update(p_lesson);
      return 'updated';
    end if;
    update public.lessons set submitted_at = now(), declined_at = null, declined_by = null, decline_note = null where id = p_lesson;
    return 'submitted';
  end if;

  if (select private.is_admin()) then
    update public.lessons set status = 'published', shared_at = now(), published_at = now(), published_by = v_member where id = p_lesson;
    return 'published';
  end if;
  update public.lessons set status = 'shared', shared_at = now() where id = p_lesson;
  return 'shared';
end $$;

-- `p_version` is the version the admin read: an author can update a lesson, or send an update again, while it waits.
drop function public.approve_lesson(uuid);
create function public.approve_lesson(p_lesson uuid, p_version integer) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_member uuid := (select auth.uid());
  v_lesson public.lessons;
begin
  if not (select private.is_admin()) then
    raise exception using errcode = 'ON022', message = 'the caller is not an admin';
  end if;
  -- The lesson before its update, the order in which removing a lesson locks them.
  perform 1 from public.lessons l
  where l.id = (select u.updates_lesson_id from public.lessons u where u.id = p_lesson) for update;
  select * into v_lesson from public.lessons l
  where l.id = p_lesson and not l.is_deleted and ((l.status = 'shared' and l.declined_at is null) or l.submitted_at is not null)
  for update;
  if not found then
    raise exception using errcode = 'ON020', message = 'no waiting lesson has this id';
  end if;
  if v_lesson.version is distinct from p_version then
    raise exception using errcode = 'ON021', message = 'the lesson changed since it was read';
  end if;
  if v_lesson.updates_lesson_id is not null then
    perform private.apply_lesson_update(p_lesson);
  else
    update public.lessons set status = 'published', published_at = now(), published_by = v_member where id = p_lesson;
  end if;
end $$;
revoke all on function public.approve_lesson(uuid, integer) from public, anon, service_role;
grant execute on function public.approve_lesson(uuid, integer) to authenticated;

drop function public.decline_lesson(uuid, text);
create function public.decline_lesson(p_lesson uuid, p_version integer, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_member uuid := (select auth.uid());
  v_version integer;
  v_note text := btrim(coalesce(p_note, ''));
begin
  if not (select private.is_admin()) then
    raise exception using errcode = 'ON022', message = 'the caller is not an admin';
  end if;
  if char_length(v_note) not between 1 and 500 then
    raise exception using errcode = 'ON023', message = 'a decline note holds 1 to 500 characters';
  end if;
  select l.version into v_version from public.lessons l
  where l.id = p_lesson and not l.is_deleted and ((l.status = 'shared' and l.declined_at is null) or l.submitted_at is not null)
  for update;
  if not found then
    raise exception using errcode = 'ON020', message = 'no waiting lesson has this id';
  end if;
  if v_version is distinct from p_version then
    raise exception using errcode = 'ON021', message = 'the lesson changed since it was read';
  end if;
  update public.lessons set submitted_at = null, declined_at = now(), declined_by = v_member, decline_note = v_note where id = p_lesson;
end $$;
revoke all on function public.decline_lesson(uuid, integer, text) from public, anon, service_role;
grant execute on function public.decline_lesson(uuid, integer, text) to authenticated;

drop function public.lessons_to_review();
create function public.lessons_to_review() returns table (id uuid, title text, shared_at timestamptz, author_name text, is_update boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (select private.is_admin()) then
    raise exception using errcode = 'ON022', message = 'the caller is not an admin';
  end if;
  return query
    select l.id, l.title, coalesce(l.submitted_at, l.shared_at),
      coalesce(nullif(btrim(m.display_name), ''), nullif(btrim(m.nickname), ''), ''), l.updates_lesson_id is not null
    from public.lessons l
    left join public.members m on m.id = l.created_by
    where not l.is_deleted and (
      (l.status = 'shared' and l.declined_at is null)
      or (l.submitted_at is not null and exists (select 1 from public.lessons o where o.id = l.updates_lesson_id and not o.is_deleted))
    )
    order by coalesce(l.submitted_at, l.shared_at), l.id;
end $$;
revoke all on function public.lessons_to_review() from public, anon, service_role;
grant execute on function public.lessons_to_review() to authenticated;

create or replace function private.finished_lesson(p_member uuid, p_lesson uuid) returns boolean
language sql stable set search_path = '' as $$
  select exists (select 1 from public.lesson_activities a where a.lesson_id = p_lesson and a.retired_at is null)
    and not exists (
      select 1 from public.lesson_activities a
      where a.lesson_id = p_lesson and a.retired_at is null
        and not exists (select 1 from public.activity_progress p where p.member_id = p_member and p.activity_id = a.id)
    )
$$;

-- A repeat stores nothing new, except the edition the member has now worked with.
create or replace function public.complete_activity(p_member uuid, p_activity uuid, p_lesson uuid, p_due_at timestamptz) returns void
language plpgsql set search_path = '' as $$
declare
  v_edition integer := (select l.edition from public.lessons l where l.id = p_lesson);
begin
  insert into public.activity_progress as p (member_id, activity_id, lesson_id, edition)
  values (p_member, p_activity, p_lesson, v_edition)
  on conflict (member_id, activity_id) do update set edition = excluded.edition where p.edition < excluded.edition;

  if exists (select 1 from public.lesson_activities a where a.lesson_id = p_lesson and a.retired_at is null)
    and not exists (
      select 1 from public.lesson_activities a
      where a.lesson_id = p_lesson and a.retired_at is null
        and not exists (select 1 from public.activity_progress ap where ap.member_id = p_member and ap.activity_id = a.id)
    )
  then
    insert into public.review_items (member_id, lesson_id, question_id, due_at)
      select p_member, p_lesson, q.id, p_due_at from public.quiz_questions q
      where q.lesson_id = p_lesson and q.retired_at is null
        and exists (select 1 from public.question_attempts t where t.member_id = p_member and t.question_id = q.id)
      on conflict do nothing;
    insert into public.review_items (member_id, lesson_id, flashcard_id, due_at)
      select p_member, p_lesson, f.id, p_due_at from public.lesson_flashcards f where f.lesson_id = p_lesson and f.retired_at is null
      on conflict do nothing;
  end if;
end $$;

-- An item whose question or flashcard retired stays and is not offered.
create function private.review_item_in_use(p_question uuid, p_flashcard uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select case when p_question is not null
    then exists (select 1 from public.quiz_questions q where q.id = p_question and q.retired_at is null)
    else exists (select 1 from public.lesson_flashcards f where f.id = p_flashcard and f.retired_at is null)
  end
$$;
revoke all on function private.review_item_in_use(uuid, uuid) from public, anon;
grant execute on function private.review_item_in_use(uuid, uuid) to authenticated, service_role;

create or replace function public.review_session(p_now timestamp with time zone, p_day_start timestamp with time zone, p_day_end timestamp with time zone)
 returns TABLE(item_id uuid, lesson_id uuid, question_id uuid, question jsonb, flashcard_id uuid, front text, back text)
 language sql
 set search_path = ''
as $$
  with picked as (
    select i.id, i.lesson_id, i.question_id, i.flashcard_id
    from public.review_items i
    where i.member_id = (select auth.uid()) and i.due_at <= p_now
      and exists (select 1 from public.lessons l where l.id = i.lesson_id and l.status in ('shared', 'published') and not l.is_deleted)
      and private.review_item_in_use(i.question_id, i.flashcard_id)
    order by i.due_at, random()
    limit greatest(
      3 - (select count(distinct r.review_item_id) from public.review_ratings r
           where r.member_id = (select auth.uid()) and r.created_at >= p_day_start and r.created_at < p_day_end),
      0
    )
  )
  select p.id, p.lesson_id, p.question_id, q.content, p.flashcard_id, f.front, f.back
  from picked p
  left join public.quiz_questions q on q.id = p.question_id
  left join public.lesson_flashcards f on f.id = p.flashcard_id
  order by random()
$$;

create or replace function public.store_review_rating(p_id uuid, p_member uuid, p_item uuid, p_rating text, p_schedule jsonb, p_due_at timestamp with time zone, p_now timestamp with time zone, p_day_start timestamp with time zone, p_day_end timestamp with time zone, p_attempt uuid DEFAULT NULL::uuid)
 returns jsonb
 language plpgsql
 set search_path = ''
as $$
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
  ) or not private.review_item_in_use(item.question_id, item.flashcard_id) then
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
    where i.member_id = p_member and i.due_at <= p_now and private.review_item_in_use(i.question_id, i.flashcard_id)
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

-- A copy holds the parts in use.
create or replace function public.copy_lesson(p_lesson uuid)
 returns uuid
 language plpgsql
 security definer
 set search_path = ''
as $$
declare
  v_member uuid := (select auth.uid());
  v_source public.lessons;
  v_new uuid;
begin
  if not (select private.is_active_member()) then
    raise exception using errcode = 'ON022', message = 'the caller is not an active member';
  end if;
  select * into v_source from public.lessons l
  where l.id = p_lesson and l.created_by = v_member and l.status in ('shared', 'published') and not l.is_deleted;
  if not found then
    raise exception using errcode = 'ON020', message = 'no shared or published lesson of the caller has this id';
  end if;

  insert into public.lessons (title, goal, content_language, created_by)
  values (v_source.title, v_source.goal, v_source.content_language, v_member)
  returning id into v_new;

  insert into public.lesson_activities (lesson_id, kind, position, title, description, file_id, content, transcript)
  select v_new, a.kind, a.position, a.title, a.description, a.file_id,
    case when a.kind = 'slides' then
      jsonb_set(a.content, '{slides}', (
        select coalesce(jsonb_agg(jsonb_set(s.slide, '{id}', to_jsonb(gen_random_uuid()::text)) order by s.n), '[]'::jsonb)
        from jsonb_array_elements(a.content -> 'slides') with ordinality as s (slide, n)
      ))
    else a.content end,
    a.transcript
  from public.lesson_activities a where a.lesson_id = p_lesson and a.retired_at is null;

  insert into public.lesson_captions (activity_id, lesson_id, language, passages)
  select na.id, v_new, c.language, c.passages
  from public.lesson_captions c
  join public.lesson_activities oa on oa.id = c.activity_id
  join public.lesson_activities na on na.lesson_id = v_new and na.position = oa.position
  where c.lesson_id = p_lesson and oa.retired_at is null;

  insert into public.quiz_questions (activity_id, lesson_id, kind, position, content)
  select na.id, v_new, q.kind, q.position, q.content
  from public.quiz_questions q
  join public.lesson_activities oa on oa.id = q.activity_id
  join public.lesson_activities na on na.lesson_id = v_new and na.position = oa.position
  where q.lesson_id = p_lesson and q.retired_at is null and oa.retired_at is null;

  insert into public.quiz_question_keys (question_id, lesson_id, key)
  select nq.id, v_new, k.key
  from public.quiz_question_keys k
  join public.quiz_questions oq on oq.id = k.question_id
  join public.lesson_activities oa on oa.id = oq.activity_id
  join public.lesson_activities na on na.lesson_id = v_new and na.position = oa.position
  join public.quiz_questions nq on nq.activity_id = na.id and nq.position = oq.position
  where k.lesson_id = p_lesson and oq.retired_at is null and oa.retired_at is null;

  insert into public.lesson_flashcards (lesson_id, position, front, back)
  select v_new, f.position, f.front, f.back from public.lesson_flashcards f where f.lesson_id = p_lesson and f.retired_at is null;

  insert into public.lesson_sources (lesson_id, kind, file_id, content)
  select v_new, s.kind, s.file_id, s.content from public.lesson_sources s where s.lesson_id = p_lesson;

  return v_new;
end $$;
