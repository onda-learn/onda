-- A lesson activity can be optional. A lesson is finished when every required activity in use has progress.
-- Replacing a function keeps its grants.

alter table public.lesson_activities add column is_optional boolean not null default false;
grant insert (is_optional), update (is_optional) on table public.lesson_activities to authenticated;

create or replace function private.finished_lesson(p_member uuid, p_lesson uuid) returns boolean
language sql stable set search_path = '' as $$
  select exists (select 1 from public.lesson_activities a where a.lesson_id = p_lesson and a.retired_at is null and not a.is_optional)
    and not exists (
      select 1 from public.lesson_activities a
      where a.lesson_id = p_lesson and a.retired_at is null and not a.is_optional
        and not exists (select 1 from public.activity_progress p where p.member_id = p_member and p.activity_id = a.id)
    )
$$;

-- The review items a member misses of a lesson they finished. Does nothing for a lesson not finished, and nothing twice.
create function public.add_review_items(p_member uuid, p_lesson uuid, p_due_at timestamptz) returns void
language plpgsql set search_path = '' as $$
begin
  if private.finished_lesson(p_member, p_lesson) then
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
revoke all on function public.add_review_items(uuid, uuid, timestamptz) from public, anon, authenticated;
grant execute on function public.add_review_items(uuid, uuid, timestamptz), private.finished_lesson(uuid, uuid) to service_role;

create or replace function public.complete_activity(p_member uuid, p_activity uuid, p_lesson uuid, p_due_at timestamptz) returns void
language plpgsql set search_path = '' as $$
declare
  v_edition integer := (select l.edition from public.lessons l where l.id = p_lesson);
begin
  insert into public.activity_progress as p (member_id, activity_id, lesson_id, edition)
  values (p_member, p_activity, p_lesson, v_edition)
  on conflict (member_id, activity_id) do update set edition = excluded.edition where p.edition < excluded.edition;

  perform public.add_review_items(p_member, p_lesson, p_due_at);
end $$;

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
    or not exists (select 1 from public.lesson_activities a where a.lesson_id = p_lesson and not a.is_optional)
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

create or replace function private.apply_lesson_update(p_update uuid) returns text
language plpgsql set search_path = '' as $$
declare
  v_update public.lessons;
  v_lesson public.lessons;
  v_activity public.lesson_activities;
  v_question record;
  v_finished uuid[];
  v_required uuid[];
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
  v_required := array(
    select a.id from public.lesson_activities a where a.lesson_id = v_lesson.id and a.retired_at is null and not a.is_optional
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
      insert into public.lesson_activities
        (lesson_id, kind, position, title, description, file_id, content, transcript, is_optional)
      values (
        v_lesson.id, v_activity.kind, v_activity.position, v_activity.title, v_activity.description, v_activity.file_id,
        v_activity.content, v_activity.transcript, v_activity.is_optional
      ) returning id into v_match;
    else
      update public.lesson_activities set
        position = v_activity.position, title = v_activity.title, description = v_activity.description,
        content = v_activity.content, transcript = v_activity.transcript, is_optional = v_activity.is_optional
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

  -- A finished member stays finished: each new required step takes the moment they finished the lesson and their newest
  -- edition, so it adds no learning day and no star. An optional step they did later does not move that moment. An optional step is never recorded for a member who did not do it.
  insert into public.activity_progress (member_id, activity_id, lesson_id, created_at, edition)
  select p.member_id, a.id, v_lesson.id, max(p.created_at) filter (where p.activity_id = any (v_required)), max(p.edition)
  from public.activity_progress p
  cross join public.lesson_activities a
  where p.lesson_id = v_lesson.id and p.member_id = any (v_finished) and a.lesson_id = v_lesson.id and a.retired_at is null
    and not a.is_optional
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

  insert into public.lesson_activities (lesson_id, kind, position, title, description, file_id, content, transcript, is_optional)
  select v_new, a.kind, a.position, a.title, a.description, a.file_id,
    case when a.kind = 'slides' then
      jsonb_set(a.content, '{slides}', (
        select coalesce(jsonb_agg(jsonb_set(s.slide, '{id}', to_jsonb(gen_random_uuid()::text)) order by s.n), '[]'::jsonb)
        from jsonb_array_elements(a.content -> 'slides') with ordinality as s (slide, n)
      ))
    else a.content end,
    a.transcript, a.is_optional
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

create or replace function public.save_lesson_document(p_lesson_id uuid, p_version integer, p_document jsonb) returns integer
language plpgsql security invoker set search_path = '' as $$
declare
  v_status text;
  v_version integer;
  v_activities jsonb := p_document -> 'activities';
  v_activity jsonb;
  v_activity_id uuid;
  v_question jsonb;
  v_position bigint;
  v_question_position bigint;
  v_rows integer;
begin
  -- The row lock makes two saves of one draft take turns, so the later one reads the raised version.
  select l.status, l.version into v_status, v_version from public.lessons l where l.id = p_lesson_id and not l.is_deleted for update;
  if not found or v_status <> 'draft' then
    raise exception using errcode = 'ON012', message = 'the draft cannot be saved';
  end if;
  if v_version <> p_version then
    raise exception using errcode = 'ON013', message = 'the draft changed since it was read';
  end if;
  if exists (
    select 1 from public.agent_runs r join public.agent_conversations c on c.id = r.conversation_id
    where c.lesson_id = p_lesson_id and c.agent_key = 'author' and r.status in ('queued', 'running', 'waiting')
  ) then
    raise exception using errcode = 'ON014', message = 'the author agent is writing this draft';
  end if;

  if v_activities is not null then
    -- Before the language changes: a track may not have the lesson's language, even for a moment.
    delete from public.lesson_captions c
    where c.lesson_id = p_lesson_id
      and c.activity_id not in (select (e ->> 'id')::uuid from jsonb_array_elements(v_activities) e where not e ? 'captions');
  end if;

  update public.lessons set
    title = case when p_document ? 'title' then p_document ->> 'title' else title end,
    goal = case when p_document ? 'goal' then p_document ->> 'goal' else goal end,
    content_language = case when p_document ? 'content_language' then p_document ->> 'content_language' else content_language end,
    version = v_version + 1
  where id = p_lesson_id;

  for v_activity, v_position in
    select e, n from jsonb_array_elements(coalesce(v_activities, '[]'::jsonb)) with ordinality as t(e, n)
  loop
    v_activity_id := (v_activity ->> 'id')::uuid;
    insert into public.lesson_activities (id, lesson_id, kind, position, title, description, file_id, content, transcript, is_optional)
    values (
      v_activity_id, p_lesson_id, v_activity ->> 'kind', v_position, v_activity ->> 'title', v_activity ->> 'description',
      (v_activity ->> 'file_id')::uuid, v_activity -> 'content', nullif(v_activity -> 'transcript', 'null'::jsonb),
      coalesce((v_activity ->> 'is_optional')::boolean, false)
    )
    on conflict (id) do update set
      position = excluded.position, title = excluded.title, description = excluded.description,
      file_id = excluded.file_id, content = excluded.content, transcript = excluded.transcript,
      is_optional = excluded.is_optional
    where public.lesson_activities.lesson_id = p_lesson_id and public.lesson_activities.kind = excluded.kind;
    get diagnostics v_rows = row_count;
    if v_rows = 0 then
      raise exception using errcode = 'ON012', message = 'an activity does not belong to this draft';
    end if;

    if v_activity ? 'captions' then
      insert into public.lesson_captions (activity_id, lesson_id, language, passages)
      select v_activity_id, p_lesson_id, e ->> 'language', e -> 'passages'
      from jsonb_array_elements(v_activity -> 'captions') e;
    end if;

    if v_activity ? 'questions' then
      -- Keys go with their questions (on delete cascade).
      delete from public.quiz_questions q
      where q.activity_id = v_activity_id
        and q.id not in (select (e ->> 'id')::uuid from jsonb_array_elements(v_activity -> 'questions') e);
      for v_question, v_question_position in
        select e, n from jsonb_array_elements(v_activity -> 'questions') with ordinality as t(e, n)
      loop
        insert into public.quiz_questions (id, activity_id, lesson_id, kind, position, content)
        values ((v_question ->> 'id')::uuid, v_activity_id, p_lesson_id, 'single_choice', v_question_position, v_question -> 'content')
        on conflict (id) do update set position = excluded.position, content = excluded.content
        where public.quiz_questions.activity_id = v_activity_id;
        get diagnostics v_rows = row_count;
        if v_rows = 0 then
          raise exception using errcode = 'ON012', message = 'a question does not belong to this draft';
        end if;
        insert into public.quiz_question_keys (question_id, lesson_id, key)
        values ((v_question ->> 'id')::uuid, p_lesson_id, v_question -> 'key')
        on conflict (question_id) do update set key = excluded.key;
      end loop;
    end if;
  end loop;

  if v_activities is not null then
    -- After the loop: a new activity may take over a file that only a removed one holds.
    delete from public.lesson_activities a
    where a.lesson_id = p_lesson_id and a.id not in (select (e ->> 'id')::uuid from jsonb_array_elements(v_activities) e);
  end if;

  if p_document ? 'flashcards' then
    delete from public.lesson_flashcards f where f.lesson_id = p_lesson_id;
    insert into public.lesson_flashcards (id, lesson_id, position, front, back)
    select (e ->> 'id')::uuid, p_lesson_id, n, e ->> 'front', e ->> 'back'
    from jsonb_array_elements(p_document -> 'flashcards') with ordinality as t(e, n);
  end if;

  if p_document ? 'notes' then
    delete from public.lesson_sources s
    where s.lesson_id = p_lesson_id and s.kind = 'note'
      and s.id not in (select (e ->> 'id')::uuid from jsonb_array_elements(p_document -> 'notes') e);
    insert into public.lesson_sources (id, lesson_id, kind, content)
    select (e ->> 'id')::uuid, p_lesson_id, 'note', jsonb_build_object('text', e ->> 'text')
    from jsonb_array_elements(p_document -> 'notes') e
    on conflict (id) do update set content = excluded.content
    where public.lesson_sources.lesson_id = p_lesson_id and public.lesson_sources.kind = 'note';
  end if;

  if p_document ? 'references' then
    -- The position travels in `content`, so a copy of the lesson keeps the order.
    delete from public.lesson_sources s
    where s.lesson_id = p_lesson_id and s.kind = 'reference'
      and s.id not in (select (e ->> 'id')::uuid from jsonb_array_elements(p_document -> 'references') e);
    insert into public.lesson_sources (id, lesson_id, kind, content)
    select (e ->> 'id')::uuid, p_lesson_id, 'reference', jsonb_build_object('title', e ->> 'title', 'text', e ->> 'text', 'position', n)
    from jsonb_array_elements(p_document -> 'references') with ordinality as t(e, n)
    on conflict (id) do update set content = excluded.content
    where public.lesson_sources.lesson_id = p_lesson_id and public.lesson_sources.kind = 'reference';
  end if;

  return v_version + 1;
end $$;

create or replace function public.save_lesson_draft(
  p_lesson_id uuid, p_version integer, p_basics jsonb default null, p_slides jsonb default null, p_questions jsonb default null,
  p_flashcards jsonb default null, p_notes jsonb default null, p_labels jsonb default null
) returns integer
language plpgsql security invoker set search_path = '' as $$
declare
  v_status text;
  v_version integer;
  v_activity uuid;
  v_question jsonb;
  v_position integer;
  v_rows integer;
begin
  -- The row lock makes two saves of one draft take turns, so the later one reads the raised version.
  select l.status, l.version into v_status, v_version from public.lessons l where l.id = p_lesson_id and not l.is_deleted for update;
  if not found or v_status <> 'draft' then
    raise exception using errcode = 'ON012', message = 'the draft cannot be saved';
  end if;
  if v_version <> p_version then
    raise exception using errcode = 'ON013', message = 'the draft changed since it was read';
  end if;

  update public.lessons set
    title = case when p_basics ? 'title' then p_basics ->> 'title' else title end,
    goal = case when p_basics ? 'goal' then p_basics ->> 'goal' else goal end,
    content_language = case when p_basics ? 'content_language' then p_basics ->> 'content_language' else content_language end,
    version = v_version + 1
  where id = p_lesson_id;

  if p_slides is not null then
    select a.id into v_activity from public.lesson_activities a where a.lesson_id = p_lesson_id and a.kind = 'slides' order by a.position limit 1;
    if v_activity is null then
      update public.lesson_activities set position = position + 1 where lesson_id = p_lesson_id;
      insert into public.lesson_activities (lesson_id, kind, position, content) values (p_lesson_id, 'slides', 1, p_slides);
    else
      update public.lesson_activities set content = p_slides where id = v_activity;
    end if;
  end if;

  if p_questions is not null then
    select a.id into v_activity from public.lesson_activities a where a.lesson_id = p_lesson_id and a.kind = 'quiz' order by a.position limit 1;
    if v_activity is null then
      insert into public.lesson_activities (lesson_id, kind, position)
      values (p_lesson_id, 'quiz', (select coalesce(max(a.position), 0) + 1 from public.lesson_activities a where a.lesson_id = p_lesson_id))
      returning id into v_activity;
    end if;
    -- Keys go with their questions (on delete cascade).
    delete from public.quiz_questions q
    where q.activity_id = v_activity and q.id not in (select (e ->> 'id')::uuid from jsonb_array_elements(p_questions) e);
    v_position := 0;
    for v_question in select e from jsonb_array_elements(p_questions) e loop
      v_position := v_position + 1;
      insert into public.quiz_questions (id, activity_id, lesson_id, kind, position, content)
      values ((v_question ->> 'id')::uuid, v_activity, p_lesson_id, 'single_choice', v_position, v_question -> 'content')
      on conflict (id) do update set position = excluded.position, content = excluded.content where public.quiz_questions.activity_id = v_activity;
      get diagnostics v_rows = row_count;
      -- An id that names a question of another activity is neither inserted nor updated.
      if v_rows = 0 then
        raise exception using errcode = 'ON012', message = 'a question does not belong to this draft';
      end if;
      insert into public.quiz_question_keys (question_id, lesson_id, key)
      values ((v_question ->> 'id')::uuid, p_lesson_id, v_question -> 'key')
      on conflict (question_id) do update set key = excluded.key;
    end loop;
  end if;

  if p_flashcards is not null then
    delete from public.lesson_flashcards f where f.lesson_id = p_lesson_id;
    insert into public.lesson_flashcards (id, lesson_id, position, front, back)
    select (e ->> 'id')::uuid, p_lesson_id, n, e ->> 'front', e ->> 'back'
    from jsonb_array_elements(p_flashcards) with ordinality as t(e, n);
  end if;

  if p_notes is not null then
    delete from public.lesson_sources s
    where s.lesson_id = p_lesson_id and s.kind = 'note'
      and s.id in (select r::uuid from jsonb_array_elements_text(p_notes -> 'remove') r);
    insert into public.lesson_sources (id, lesson_id, kind, content)
    select (e ->> 'id')::uuid, p_lesson_id, 'note', jsonb_build_object('text', e ->> 'text')
    from jsonb_array_elements(p_notes -> 'add') e;
  end if;

  -- After the slides and the quiz, so a first save can name what it creates. A key that is absent keeps its value; null clears it.
  if p_labels is not null then
    update public.lesson_activities a set
      title = case when e.label ? 'title' then e.label ->> 'title' else a.title end,
      description = case when e.label ? 'description' then e.label ->> 'description' else a.description end,
      is_optional = case when e.label ? 'optional' then (e.label ->> 'optional')::boolean else a.is_optional end,
      content = case
        when e.kind = 'quiz' and e.label ? 'questions_shown'
          then a.content || jsonb_build_object('questions_shown', e.label -> 'questions_shown')
        else a.content
      end
    from jsonb_each(p_labels) as e (kind, label)
    where a.id = (
      select f.id from public.lesson_activities f where f.lesson_id = p_lesson_id and f.kind = e.kind order by f.position limit 1
    );
  end if;

  return v_version + 1;
end $$;

-- Both list pages count required activities only.
create or replace function public.lessons_page(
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
    (select count(*)::integer from public.lesson_activities a where a.lesson_id = p.id and not a.is_optional),
    -- A retired step keeps its progress rows. The join leaves them out.
    (select count(distinct a.id)::integer
      from public.activity_progress ap join public.lesson_activities a on a.id = ap.activity_id
      where ap.lesson_id = p.id and ap.member_id = (select auth.uid()) and not a.is_optional),
    (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'title', c.title) order by c.title, c.id), '[]'::jsonb)
      from public.courses c
      where c.status = 'published'
        and c.id in (select ll.course_id from public.lecture_lessons ll where ll.lesson_id = p.id))
  from page p
  order by p.folded, p.id
$$;

create or replace function public.courses_page(
  p_search text default '', p_after_group integer default null, p_after_order numeric default null,
  p_after_title text default null, p_after_id uuid default null, p_limit integer default 24
) returns table (
  id uuid, title text, theme text, position_group integer, published_order numeric,
  started boolean, done_count integer, stop_count integer
)
language sql stable security invoker set search_path = '' as $$
  with worked as materialized (
    select ap.lesson_id,
      -- A lesson worked only on an optional step is started. One with no required step is never done.
      count(distinct a.id) filter (where not a.is_optional) >= greatest(
        (select count(*) from public.lesson_activities s where s.lesson_id = ap.lesson_id and not s.is_optional), 1
      ) as done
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
