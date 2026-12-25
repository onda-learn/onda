-- An activity can have a title and a short description. Both are optional, and an older activity has neither.
alter table public.lesson_activities
  add column title text,
  add column description text,
  add constraint lesson_activities_title_valid check (btrim(title) <> '' and char_length(title) <= 80),
  add constraint lesson_activities_description_valid check (btrim(description) <> '' and char_length(description) <= 200);

grant insert (title, description), update (title, description) on table public.lesson_activities to authenticated;

-- One save can also name the draft's Slides and its Quiz. The older signature goes, so a call matches one function only.
drop function public.save_lesson_draft(uuid, integer, jsonb, jsonb, jsonb, jsonb, jsonb);

create function public.save_lesson_draft(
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
      description = case when e.label ? 'description' then e.label ->> 'description' else a.description end
    from jsonb_each(p_labels) as e (kind, label)
    where a.id = (
      select f.id from public.lesson_activities f where f.lesson_id = p_lesson_id and f.kind = e.kind order by f.position limit 1
    );
  end if;

  return v_version + 1;
end $$;

revoke all on function public.save_lesson_draft(uuid, integer, jsonb, jsonb, jsonb, jsonb, jsonb, jsonb) from public, anon, service_role;
grant execute on function public.save_lesson_draft(uuid, integer, jsonb, jsonb, jsonb, jsonb, jsonb, jsonb) to authenticated;

-- A copy keeps the title and the description. Replacing the function keeps its grants.
create or replace function public.copy_lesson(p_lesson uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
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
  from public.lesson_activities a where a.lesson_id = p_lesson;

  insert into public.lesson_captions (activity_id, lesson_id, language, passages)
  select na.id, v_new, c.language, c.passages
  from public.lesson_captions c
  join public.lesson_activities oa on oa.id = c.activity_id
  join public.lesson_activities na on na.lesson_id = v_new and na.position = oa.position
  where c.lesson_id = p_lesson;

  insert into public.quiz_questions (activity_id, lesson_id, kind, position, content)
  select na.id, v_new, q.kind, q.position, q.content
  from public.quiz_questions q
  join public.lesson_activities oa on oa.id = q.activity_id
  join public.lesson_activities na on na.lesson_id = v_new and na.position = oa.position
  where q.lesson_id = p_lesson;

  insert into public.quiz_question_keys (question_id, lesson_id, key)
  select nq.id, v_new, k.key
  from public.quiz_question_keys k
  join public.quiz_questions oq on oq.id = k.question_id
  join public.lesson_activities oa on oa.id = oq.activity_id
  join public.lesson_activities na on na.lesson_id = v_new and na.position = oa.position
  join public.quiz_questions nq on nq.activity_id = na.id and nq.position = oq.position
  where k.lesson_id = p_lesson;

  insert into public.lesson_flashcards (lesson_id, position, front, back)
  select v_new, f.position, f.front, f.back from public.lesson_flashcards f where f.lesson_id = p_lesson;

  insert into public.lesson_sources (lesson_id, kind, file_id, content)
  select v_new, s.kind, s.file_id, s.content from public.lesson_sources s where s.lesson_id = p_lesson;

  return v_new;
end $$;
