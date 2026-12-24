-- A member can call share_lesson without the server, so it repeats the structural publication rules
-- (docs/features/lesson-publication.md). A refusal is ON024. Text limits stay in the server.

create or replace function public.share_lesson(p_lesson uuid, p_version integer) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_member uuid := (select auth.uid());
  v_lesson public.lessons;
begin
  if not (select private.is_active_member()) then
    raise exception using errcode = 'ON022', message = 'the caller is not an active member';
  end if;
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

  if (select private.is_admin()) then
    update public.lessons set status = 'published', shared_at = now(), published_at = now(), published_by = v_member where id = p_lesson;
    return 'published';
  end if;
  update public.lessons set status = 'shared', shared_at = now() where id = p_lesson;
  return 'shared';
end $$;
