-- Who can read what stays the same. Each policy now looks up the one lesson of its row by id. `lesson_id in (select ...)`
-- built the list of every readable lesson first, so one row cost a permission check for each shared lesson.
-- The subquery reads `lessons` as the caller, so lessons_select decides who opens the lesson.

drop policy lesson_activities_select on public.lesson_activities;
create policy lesson_activities_select on public.lesson_activities for select to authenticated using (
  (select private.is_active_member()) and retired_at is null
  and exists (
    select 1 from public.lessons l
    where l.id = lesson_activities.lesson_id and not l.is_deleted
      and (l.status in ('shared', 'published') or l.submitted_at is not null or l.created_by = (select auth.uid()))
  )
);

drop policy quiz_questions_select on public.quiz_questions;
create policy quiz_questions_select on public.quiz_questions for select to authenticated using (
  (select private.is_active_member()) and retired_at is null
  and exists (
    select 1 from public.lessons l
    where l.id = quiz_questions.lesson_id and not l.is_deleted
      and (l.status in ('shared', 'published') or l.submitted_at is not null or l.created_by = (select auth.uid()))
  )
);

drop policy lesson_flashcards_select on public.lesson_flashcards;
create policy lesson_flashcards_select on public.lesson_flashcards for select to authenticated using (
  (select private.is_active_member()) and retired_at is null
  and exists (
    select 1 from public.lessons l
    where l.id = lesson_flashcards.lesson_id and not l.is_deleted
      and (l.status in ('shared', 'published') or l.submitted_at is not null or l.created_by = (select auth.uid()))
  )
);

drop policy lesson_captions_select on public.lesson_captions;
create policy lesson_captions_select on public.lesson_captions for select to authenticated using (
  (select private.is_active_member())
  and exists (
    select 1 from public.lessons l
    where l.id = lesson_captions.lesson_id and not l.is_deleted
      and (l.status in ('shared', 'published') or l.submitted_at is not null or l.created_by = (select auth.uid()))
  )
);

drop policy quiz_question_keys_select on public.quiz_question_keys;
create policy quiz_question_keys_select on public.quiz_question_keys for select to authenticated using (
  (select private.is_active_member())
  and exists (
    select 1 from public.lessons l
    where l.id = quiz_question_keys.lesson_id and not l.is_deleted and (
      l.created_by = (select auth.uid())
      or ((l.status in ('shared', 'published') or l.submitted_at is not null) and (select private.is_admin()))
    )
  )
);

drop policy lesson_sources_select on public.lesson_sources;
create policy lesson_sources_select on public.lesson_sources for select to authenticated using (
  (select private.is_active_member())
  and exists (
    select 1 from public.lessons l
    where l.id = lesson_sources.lesson_id and not l.is_deleted and (
      l.created_by = (select auth.uid())
      or (l.status in ('shared', 'published') and lesson_sources.kind = 'reference')
      or ((l.status in ('shared', 'published') or l.submitted_at is not null) and (select private.is_admin()))
    )
  )
);

drop policy lesson_passages_select on public.lesson_passages;
create policy lesson_passages_select on public.lesson_passages for select to authenticated using (
  (select private.is_active_member())
  and exists (
    select 1 from public.lessons l
    where l.id = lesson_passages.lesson_id and l.status = 'published' and not l.is_deleted
  )
);

drop policy lecture_lessons_select on public.lecture_lessons;
create policy lecture_lessons_select on public.lecture_lessons for select to authenticated using (
  (select private.is_active_member())
  and (select private.can_read_course(course_id))
  and (
    (select private.is_admin())
    or (select private.owns_course(course_id))
    or exists (
      select 1 from public.lessons l
      where l.id = lecture_lessons.lesson_id and not l.is_deleted and (
        l.status = 'published'
        or (l.status = 'shared' and (select private.is_invited_to(lecture_lessons.course_id)))
      )
    )
  )
);

drop policy lecture_lessons_insert on public.lecture_lessons;
create policy lecture_lessons_insert on public.lecture_lessons for insert to authenticated with check (
  (select private.is_active_member())
  and (select private.owns_course(course_id))
  and exists (
    select 1 from public.lessons l
    where l.id = lecture_lessons.lesson_id and not l.is_deleted
      and (l.status = 'published' or (l.status = 'shared' and l.created_by = (select auth.uid())))
  )
);
