-- Captions of a Video in added languages (ADR-0037). The contract is docs/data-models/public/lesson-captions.md.
-- The captions in the lesson's own language are the Video's transcript, so a track in that language is refused here.

create table public.lesson_captions (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid not null,
  lesson_id uuid not null references public.lessons (id),
  language text not null constraint lesson_captions_language_tag check (language ~ '^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$'),
  passages jsonb not null constraint lesson_captions_passages_valid check (private.is_transcript(passages) and passages <> '[]'::jsonb),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- A draft activity is hard-deleted with its tracks (ADR-0017 decision 2).
  constraint lesson_captions_activity_fk foreign key (activity_id, lesson_id) references public.lesson_activities (id, lesson_id) on delete cascade
);

-- A language tag means the same in any case.
create unique index lesson_captions_language_once on public.lesson_captions (activity_id, lower(language));
create index on public.lesson_captions (activity_id, lesson_id);
create index on public.lesson_captions (lesson_id);

create trigger stamp_row before insert or update on public.lesson_captions for each row execute function private.stamp_row();

-- A track belongs to a Video of a draft and is never in the lesson's language.
create function private.check_lesson_caption() returns trigger
language plpgsql set search_path = '' as $$
declare
  v_status text;
  v_language text;
  broken text;
begin
  -- The lock holds the lesson still until this write ends, and reads the lesson as it is after any wait. The policy below
  -- judges the lesson as it was when the statement started, so it alone would let a track into a lesson shared meanwhile.
  select l.status, l.content_language into v_status, v_language from public.lessons l where l.id = new.lesson_id for share;
  if v_status is distinct from 'draft' then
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

revoke all on function private.check_lesson_caption() from public;
create trigger check_lesson_caption before insert or update on public.lesson_captions for each row execute function private.check_lesson_caption();

-- The other way into the same state: a lesson that takes the language of one of its tracks.
create function private.check_lesson_language() returns trigger
language plpgsql set search_path = '' as $$
begin
  if exists (select 1 from public.lesson_captions c where c.lesson_id = new.id and lower(c.language) = lower(new.content_language)) then
    raise exception using
      errcode = 'check_violation',
      constraint = 'lesson_captions_not_lesson_language',
      message = 'a caption track already has this language';
  end if;
  return new;
end $$;

revoke all on function private.check_lesson_language() from public;
create trigger check_lesson_language before update of content_language on public.lessons
  for each row when (new.content_language is distinct from old.content_language) execute function private.check_lesson_language();

-- ---------------------------------------------------------------------------------------------
-- Access: readable as the lesson, writable by the author while the lesson is a draft, like every other part.
-- ---------------------------------------------------------------------------------------------

revoke all on table public.lesson_captions from public, anon, authenticated, service_role;
grant select, delete on table public.lesson_captions to authenticated;
grant insert (id, activity_id, lesson_id, language, passages) on table public.lesson_captions to authenticated;
grant update (language, passages) on table public.lesson_captions to authenticated;
grant select, insert, update, delete on table public.lesson_captions to service_role;

alter table public.lesson_captions enable row level security;
alter table public.lesson_captions force row level security;

create policy lesson_captions_select on public.lesson_captions for select to authenticated
  using ((select private.is_active_member()) and lesson_id in (select l.id from public.lessons l where not l.is_deleted and (l.status in ('shared', 'published') or l.created_by = (select auth.uid()))));
create policy lesson_captions_insert on public.lesson_captions for insert to authenticated
  with check ((select private.is_active_member()) and lesson_id in (select l.id from public.lessons l where l.status = 'draft' and not l.is_deleted and l.created_by = (select auth.uid())));
create policy lesson_captions_update on public.lesson_captions for update to authenticated
  using ((select private.is_active_member()) and lesson_id in (select l.id from public.lessons l where l.status = 'draft' and not l.is_deleted and l.created_by = (select auth.uid())))
  with check ((select private.is_active_member()) and lesson_id in (select l.id from public.lessons l where l.status = 'draft' and not l.is_deleted and l.created_by = (select auth.uid())));
create policy lesson_captions_delete on public.lesson_captions for delete to authenticated
  using ((select private.is_active_member()) and lesson_id in (select l.id from public.lessons l where l.status = 'draft' and not l.is_deleted and l.created_by = (select auth.uid())));

-- ---------------------------------------------------------------------------------------------
-- A copy of a lesson takes its tracks. Replacing the function keeps its grants.
-- ---------------------------------------------------------------------------------------------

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

  insert into public.lesson_activities (lesson_id, kind, position, file_id, content, transcript)
  select v_new, a.kind, a.position, a.file_id,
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
