-- Pilot measurement (AD-7, OKR-1): how many members returned. Counts only, never a member id.
-- The operator runs it from the Studio SQL editor as the database owner. No API role may execute it.

create function public.learning_return_counts()
returns table (members_one_day bigint, members_multi_day bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  -- ADR-0011 rule 16: a function with its owner's rights checks its caller in its own body.
  if (select auth.uid()) is not null or (select auth.role()) in ('anon', 'authenticated') then
    raise exception using errcode = 'ON001', message = 'learning_return_counts is for the operator only';
  end if;

  return query
  select
    count(*) filter (where d.days = 1),
    count(*) filter (where d.days >= 2)
  from (
    select a.member_id, count(distinct (a.created_at at time zone 'utc')::date) as days
    from public.question_attempts a
    group by a.member_id
  ) d;
end $$;

revoke all on function public.learning_return_counts() from public, anon, authenticated, service_role;
