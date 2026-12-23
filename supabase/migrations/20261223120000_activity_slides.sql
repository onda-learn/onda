-- Slides: a third kind of activity, and a piece of search text for each slide. The contracts are
-- docs/data-models/public/lesson-activities.md and lesson-passages.md. The server validates the shape of Slides content
-- (ADR-0016), so the database adds no rule for it.

alter table public.lesson_activities
  drop constraint lesson_activities_kind_check,
  add constraint lesson_activities_kind_check check (kind in ('video', 'slides', 'quiz'));

-- A slide piece belongs to its Slides activity and has no start.
alter table public.lesson_passages
  drop constraint lesson_passages_kind_check,
  drop constraint lesson_passages_transcript_shape,
  add constraint lesson_passages_kind_check check (kind in ('summary', 'transcript', 'slide')),
  add constraint lesson_passages_activity_shape check ((kind <> 'summary') = (activity_id is not null) and (kind = 'transcript') = (start_seconds is not null));
