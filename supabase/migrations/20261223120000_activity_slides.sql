-- Slides: a third kind of activity, and a piece of search text for each slide. The contracts are
-- docs/data-models/public/lesson-activities.md and lesson-passages.md. `file_id` and `transcript` already stay NULL
-- on any kind but a video, so Slides needs no new rule for them.

-- The shape of one text: a string of 1 to `max` characters that is not blank. NULL and any other type fail.
create function private.is_slide_text(v jsonb, max_length integer) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(jsonb_typeof(v) = 'string' and char_length(v #>> '{}') between 1 and max_length and btrim(v #>> '{}') <> '', false)
$$;

-- An array of `min_count` to `max_count` texts of at most 140 characters. CASE keeps a non-array from reaching the
-- array functions: Postgres does not promise to stop an AND at its first false.
create function private.is_slide_texts(v jsonb, min_count integer, max_count integer) returns boolean
language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(v) = 'array' then
    jsonb_array_length(v) between min_count and max_count
    and not exists (select 1 from jsonb_array_elements(v) e where not private.is_slide_text(e, 140))
  else false end
$$;

-- One side of a comparison: { label, points }.
create function private.is_slide_side(v jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(v) = 'object' then
    not exists (select 1 from jsonb_object_keys(v) k where k <> all (array['label', 'points']))
    and private.is_slide_text(v -> 'label', 40)
    and private.is_slide_texts(v -> 'points', 1, 4)
  else false end
$$;

-- One slide: only the fields of its layout, plus `id` and an optional `image`. The same rules as slideSchema in
-- server/lessons/lesson-content.ts; change both together.
create function private.is_slide(s jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
declare
  layout text;
  allowed text[];
  img jsonb;
begin
  if jsonb_typeof(s) is distinct from 'object' then
    return false;
  end if;
  layout := s ->> 'layout';
  allowed := case layout
    when 'title' then array['title', 'subtitle']
    when 'points' then array['title', 'points']
    when 'image' then array['title', 'caption']
    when 'quote' then array['quote', 'attribution']
    when 'comparison' then array['title', 'left', 'right']
    when 'steps' then array['title', 'steps']
  end;
  if allowed is null
    or exists (select 1 from jsonb_object_keys(s) k where k <> all (allowed || array['id', 'layout', 'image']))
    or jsonb_typeof(s -> 'id') is distinct from 'string'
    or (s ->> 'id') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return false;
  end if;
  img := s -> 'image';
  if layout = 'image' and img is null then
    return false;
  end if;
  if img is not null and not (
    jsonb_typeof(img) = 'object'
    and not exists (select 1 from jsonb_object_keys(img) k where k <> all (array['file_id', 'alt']))
    and jsonb_typeof(img -> 'file_id') = 'string'
    and (img ->> 'file_id') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and private.is_slide_text(img -> 'alt', 200)) then
    return false;
  end if;
  return case layout
    when 'title' then private.is_slide_text(s -> 'title', 80) and (not (s ? 'subtitle') or private.is_slide_text(s -> 'subtitle', 160))
    when 'points' then private.is_slide_text(s -> 'title', 80) and private.is_slide_texts(s -> 'points', 1, 5)
    when 'image' then (not (s ? 'title') or private.is_slide_text(s -> 'title', 80)) and (not (s ? 'caption') or private.is_slide_text(s -> 'caption', 140))
    when 'quote' then private.is_slide_text(s -> 'quote', 280) and (not (s ? 'attribution') or private.is_slide_text(s -> 'attribution', 80))
    when 'comparison' then (not (s ? 'title') or private.is_slide_text(s -> 'title', 80)) and private.is_slide_side(s -> 'left') and private.is_slide_side(s -> 'right')
    else private.is_slide_text(s -> 'title', 80) and private.is_slide_texts(s -> 'steps', 2, 5)
  end;
end $$;

-- The content of Slides: { slides: [...] } with 1 to 10 slides whose ids differ.
create function private.is_slides(c jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(c) = 'object' and jsonb_typeof(c -> 'slides') = 'array' then
    not exists (select 1 from jsonb_object_keys(c) k where k <> 'slides')
    and jsonb_array_length(c -> 'slides') between 1 and 10
    and not exists (select 1 from jsonb_array_elements(c -> 'slides') s where not private.is_slide(s))
    and (select count(distinct s ->> 'id') = count(*) from jsonb_array_elements(c -> 'slides') s)
  else false end
$$;

-- The checks run as the writing caller, so every function is granted to the callers that write parts.
revoke all on function private.is_slide_text(jsonb, integer), private.is_slide_texts(jsonb, integer, integer), private.is_slide_side(jsonb), private.is_slide(jsonb), private.is_slides(jsonb) from public;
grant execute on function private.is_slide_text(jsonb, integer), private.is_slide_texts(jsonb, integer, integer), private.is_slide_side(jsonb), private.is_slide(jsonb), private.is_slides(jsonb) to authenticated, service_role;

alter table public.lesson_activities
  drop constraint lesson_activities_kind_check,
  add constraint lesson_activities_kind_check check (kind in ('video', 'slides', 'quiz')),
  add constraint lesson_activities_slides_valid check (kind <> 'slides' or private.is_slides(content));

-- A slide piece belongs to its Slides activity and has no start.
alter table public.lesson_passages
  drop constraint lesson_passages_kind_check,
  drop constraint lesson_passages_transcript_shape,
  add constraint lesson_passages_kind_check check (kind in ('summary', 'transcript', 'slide')),
  add constraint lesson_passages_activity_shape check ((kind <> 'summary') = (activity_id is not null) and (kind = 'transcript') = (start_seconds is not null));
