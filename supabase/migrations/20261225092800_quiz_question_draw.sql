-- A Quiz asks some of its questions, drawn at random. `content.questions_shown` of the activity says how many.
-- Replacing a function keeps its grants.

-- One save can also set how many questions the draft's Quiz asks: `p_labels.quiz.questions_shown`.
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

-- A learner no longer meets every question of a lesson. Review holds the ones they answered. A question that a later visit
-- draws joins when it is answered, because each answer to a complete Quiz calls this again.
create or replace function public.complete_activity(p_member uuid, p_activity uuid, p_lesson uuid, p_due_at timestamptz) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  insert into public.activity_progress (member_id, activity_id, lesson_id) values (p_member, p_activity, p_lesson)
  on conflict (member_id, activity_id) do nothing;

  if exists (select 1 from public.lesson_activities a where a.lesson_id = p_lesson)
    and not exists (
      select 1 from public.lesson_activities a
      where a.lesson_id = p_lesson
        and not exists (select 1 from public.activity_progress ap where ap.member_id = p_member and ap.activity_id = a.id)
    )
  then
    insert into public.review_items (member_id, lesson_id, question_id, due_at)
      select p_member, p_lesson, q.id, p_due_at from public.quiz_questions q
      where q.lesson_id = p_lesson
        and exists (select 1 from public.question_attempts t where t.member_id = p_member and t.question_id = q.id)
      on conflict do nothing;
    insert into public.review_items (member_id, lesson_id, flashcard_id, due_at)
      select p_member, p_lesson, f.id, p_due_at from public.lesson_flashcards f where f.lesson_id = p_lesson
      on conflict do nothing;
  end if;
end $$;
