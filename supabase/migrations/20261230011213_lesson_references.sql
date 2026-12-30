-- References of a lesson (ADR-0051): text that whoever opens a shared or published lesson may read. Notes and documents
-- stay with the author and the admins.

alter table public.lesson_sources
  drop constraint lesson_sources_kind_check,
  add constraint lesson_sources_kind_check check (kind in ('document', 'note', 'reference')),
  add constraint lesson_sources_reference_shape check (
    kind <> 'reference' or coalesce(
      jsonb_typeof(content -> 'title') = 'string' and jsonb_typeof(content -> 'text') = 'string'
      and char_length(content ->> 'title') between 1 and 120 and char_length(content ->> 'text') between 1 and 30000,
      false
    )
  );

-- The second branch reads `lessons` as the caller, so lessons_select decides who opens the lesson.
drop policy lesson_sources_select on public.lesson_sources;
create policy lesson_sources_select on public.lesson_sources for select to authenticated using (
  (select private.is_active_member())
  and (
    lesson_id in (
      select l.id from public.lessons l
      where not l.is_deleted and (
        l.created_by = (select auth.uid())
        or ((l.status in ('shared', 'published') or l.submitted_at is not null) and (select private.is_admin()))
      )
    )
    or (kind = 'reference' and lesson_id in (
      select l.id from public.lessons l where not l.is_deleted and l.status in ('shared', 'published')
    ))
  )
);

-- A reference piece, like a summary piece, belongs to no activity and has no start.
alter table public.lesson_passages
  drop constraint lesson_passages_kind_check,
  drop constraint lesson_passages_activity_shape,
  add constraint lesson_passages_kind_check check (kind in ('summary', 'transcript', 'slide', 'reference')),
  add constraint lesson_passages_activity_shape check (
    (kind in ('transcript', 'slide')) = (activity_id is not null) and (kind = 'transcript') = (start_seconds is not null)
  );

-- As before, with `references: [{ id, title, text }]`, every reference.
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
    insert into public.lesson_activities (id, lesson_id, kind, position, title, description, file_id, content, transcript)
    values (
      v_activity_id, p_lesson_id, v_activity ->> 'kind', v_position, v_activity ->> 'title', v_activity ->> 'description',
      (v_activity ->> 'file_id')::uuid, v_activity -> 'content', nullif(v_activity -> 'transcript', 'null'::jsonb)
    )
    on conflict (id) do update set
      position = excluded.position, title = excluded.title, description = excluded.description,
      file_id = excluded.file_id, content = excluded.content, transcript = excluded.transcript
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
