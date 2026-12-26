-- One save of a whole draft document (ADR-0049). Security invoker: RLS decides, so only the author of a draft saves it.
-- The server validates every shape and resolves every kept value (ADR-0016). `p_document` holds any of:
--   title, goal, content_language
--   activities  every activity in order: `{ id, kind, title, description, file_id, content, transcript }`. One that is
--               missing from the list is deleted. A Video may add `captions: [{ language, passages }]` and a Quiz
--               `questions: [{ id, content, key }]`; an absent list keeps what the activity holds.
--   flashcards  every flashcard: `[{ id, front, back }]` in order
--   notes       every note: `[{ id, text }]`

create function public.save_lesson_document(p_lesson_id uuid, p_version integer, p_document jsonb) returns integer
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

  return v_version + 1;
end $$;

revoke all on function public.save_lesson_document(uuid, integer, jsonb) from public, anon, service_role;
grant execute on function public.save_lesson_document(uuid, integer, jsonb) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- A member names only a file they may use. A member's token reaches the table itself, and a named file gets a signed link.
-- ---------------------------------------------------------------------------------------------

-- Own, or already held by a lesson of theirs: a copy keeps the operator's files.
create function private.member_may_use_file(p_file uuid, p_purpose text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.files f
    where f.id = p_file and f.purpose = p_purpose and f.status = 'verified' and not f.is_deleted
      and f.created_by = (select auth.uid())
  ) or exists (
    select 1 from public.lessons l join public.lesson_activities a on a.lesson_id = l.id
    where l.created_by = (select auth.uid())
      and case p_purpose
        when 'video' then a.file_id = p_file
        when 'slide_image' then
          a.content @> jsonb_build_object('slides', jsonb_build_array(jsonb_build_object('image', jsonb_build_object('file_id', p_file))))
      end
  )
$$;

revoke all on function private.member_may_use_file(uuid, text) from public;
grant execute on function private.member_may_use_file(uuid, text) to authenticated;

-- Not security definer: `current_user` tells a member's own write from a function that runs as its owner.
create function private.lesson_files_are_own() returns trigger
language plpgsql set search_path = '' as $$
declare
  v_old_content jsonb := '{}';
  v_old_file uuid;
  v_image jsonb;
  v_id text;
begin
  if current_user <> 'authenticated' then
    return new;
  end if;
  if tg_op = 'UPDATE' then
    v_old_content := old.content;
    v_old_file := old.file_id;
  end if;

  if new.file_id is distinct from v_old_file and new.file_id is not null
    and not private.member_may_use_file(new.file_id, 'video') then
    raise exception using errcode = 'ON031', message = 'the file is not available to the caller';
  end if;

  for v_image in
    select s -> 'image' -> 'file_id'
    from jsonb_array_elements(case when jsonb_typeof(new.content -> 'slides') = 'array' then new.content -> 'slides' else '[]' end) s
    where s -> 'image' -> 'file_id' is not null
    except
    select s -> 'image' -> 'file_id'
    from jsonb_array_elements(case when jsonb_typeof(v_old_content -> 'slides') = 'array' then v_old_content -> 'slides' else '[]' end) s
  loop
    v_id := v_image #>> '{}';
    -- A CASE, so the cast never sees a value that is no uuid.
    if not (case when v_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then private.member_may_use_file(v_id::uuid, 'slide_image') else false end) then
      raise exception using errcode = 'ON031', message = 'the file is not available to the caller';
    end if;
  end loop;
  return new;
end $$;

revoke all on function private.lesson_files_are_own() from public;

create trigger files_are_own before insert or update of file_id, content on public.lesson_activities
for each row execute function private.lesson_files_are_own();
