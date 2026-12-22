-- A day with a review rating is a learning day too, so the return counts include it.
-- An answer given in review already stores an attempt; this adds the days with only flashcard ratings.

create or replace function public.learning_return_counts()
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
    select e.member_id, count(distinct (e.created_at at time zone 'utc')::date) as days
    from (
      select a.member_id, a.created_at from public.question_attempts a
      union all
      select r.member_id, r.created_at from public.review_ratings r
    ) e
    group by e.member_id
  ) d;
end $$;

revoke all on function public.learning_return_counts() from public, anon, authenticated, service_role;
