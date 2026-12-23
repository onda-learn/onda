-- One save of a draft (ADR-0012 decision 8). Security invoker: RLS decides, so only the author of a draft saves it. The
-- caller passes the version it read; a stale one changes nothing. Each part is optional and replaces what the draft holds:
--   p_basics     object with any of title, goal, content_language
--   p_slides     the content of the lesson's Slides activity, `{ "slides": [...] }`
--   p_questions  the whole Quiz: `[{ id, content, key }]` in order. A question missing from the list is deleted.
-- The server validates every shape (ADR-0016). A missing Slides activity goes first; a missing Quiz goes last.

create function public.save_lesson_draft(
  p_lesson_id uuid, p_version integer, p_basics jsonb default null, p_slides jsonb default null, p_questions jsonb default null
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

  return v_version + 1;
end $$;

revoke all on function public.save_lesson_draft(uuid, integer, jsonb, jsonb, jsonb) from public, anon, service_role;
grant execute on function public.save_lesson_draft(uuid, integer, jsonb, jsonb, jsonb) to authenticated;
