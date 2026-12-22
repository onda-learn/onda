-- A Video keeps what it says as time-marked passages. The contract is
-- docs/data-models/public/lesson-activities.md. The row policies and the publication lock already
-- cover every column; only the column grants name columns, so the new one is added to them.

-- A transcript is an array of at most 256 KiB whose passages are { start, text } with a rising start.
-- The check runs as the writing caller, so the function is granted to the callers that write parts.
create function private.is_transcript(t jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
declare
  p jsonb;
  previous numeric := -1;
begin
  if jsonb_typeof(t) <> 'array' or octet_length(t::text) > 262144 then
    return false;
  end if;
  for p in select jsonb_array_elements(t) loop
    if jsonb_typeof(p) is distinct from 'object'
      or jsonb_typeof(p -> 'start') is distinct from 'number'
      or jsonb_typeof(p -> 'text') is distinct from 'string'
      or (p ->> 'start')::numeric <= previous then
      return false;
    end if;
    previous := (p ->> 'start')::numeric;
  end loop;
  return true;
end $$;

revoke all on function private.is_transcript(jsonb) from public;
grant usage on schema private to service_role;
grant execute on function private.is_transcript(jsonb) to authenticated, service_role;

alter table public.lesson_activities
  add column transcript jsonb,
  add constraint lesson_activities_transcript_valid check (transcript is null or private.is_transcript(transcript)),
  add constraint lesson_activities_transcript_only_video check (transcript is null or kind = 'video');

grant insert (transcript) on table public.lesson_activities to authenticated;
grant update (transcript) on table public.lesson_activities to authenticated;
