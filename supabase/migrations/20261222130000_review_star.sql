-- The review star (E09). A rating that leaves no item for the member that day is flagged; My Ocean counts one star for
-- each day with a flagged rating. The contract is docs/data-models/public/review-ratings.md.

alter table public.review_ratings add column ends_review boolean not null default false;

-- Same as before, plus the flag. "No item is left" is what `review_session` would return nothing for, after this rating:
-- the day's three items are spent, or no due item of a published lesson remains. A correct answer not yet rated leaves
-- its item due, so it does not end the review. The result adds `earns_star`: this rating carries the flag and no earlier
-- rating of the day did.
create or replace function public.store_review_rating(
  p_id uuid, p_member uuid, p_item uuid, p_rating text,
  p_schedule jsonb, p_due_at timestamptz, p_now timestamptz, p_day_start timestamptz, p_day_end timestamptz, p_attempt uuid default null
) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  item public.review_items;
  earlier public.review_ratings;
  ends boolean;
begin
  -- The row lock makes two requests for one item take turns.
  select * into item from public.review_items i where i.id = p_item and i.member_id = p_member for update;
  if not found then
    raise exception using errcode = 'ON008', message = 'no such review item';
  end if;

  select * into earlier from public.review_ratings r where r.id = p_id;
  if found then
    if earlier.member_id = p_member and earlier.review_item_id = p_item then
      return jsonb_build_object(
        'rating', earlier.rating, 'due_at', item.due_at, 'ends_review', earlier.ends_review,
        'earns_star', earlier.ends_review and not exists (
          select 1 from public.review_ratings r
          where r.member_id = p_member and r.ends_review and r.id <> earlier.id
            and r.created_at >= p_day_start and r.created_at < p_day_end
            and (r.created_at, r.id) < (earlier.created_at, earlier.id))
      );
    end if;
    raise exception using errcode = 'unique_violation', message = 'rating id in use';
  end if;

  if not exists (select 1 from public.lessons l where l.id = item.lesson_id and l.status = 'published' and not l.is_deleted) then
    raise exception using errcode = 'ON011', message = 'the lesson of the item is not available';
  end if;
  if item.due_at > p_now then
    raise exception using errcode = 'ON009', message = 'the item is not due';
  end if;
  if (select count(distinct r.review_item_id) from public.review_ratings r
      where r.member_id = p_member and r.created_at >= p_day_start and r.created_at < p_day_end and r.review_item_id <> p_item) >= 3 then
    raise exception using errcode = 'ON010', message = 'three items are rated today';
  end if;

  update public.review_items set schedule = p_schedule, due_at = p_due_at, last_rated_at = p_now where id = p_item;

  ends := (
    select count(distinct r.review_item_id) from public.review_ratings r
    where r.member_id = p_member and r.created_at >= p_day_start and r.created_at < p_day_end and r.review_item_id <> p_item
  ) + 1 >= 3
  or not exists (
    select 1 from public.review_items i
    where i.member_id = p_member and i.due_at <= p_now
      and exists (select 1 from public.lessons l where l.id = i.lesson_id and l.status = 'published' and not l.is_deleted)
  );

  insert into public.review_ratings (id, member_id, review_item_id, rating, attempt_id, ends_review, created_at)
    values (p_id, p_member, p_item, p_rating, p_attempt, ends, p_now);
  return jsonb_build_object(
    'rating', p_rating, 'due_at', p_due_at, 'ends_review', ends,
    'earns_star', ends and not exists (
      select 1 from public.review_ratings r
      where r.member_id = p_member and r.ends_review and r.id <> p_id and r.created_at >= p_day_start and r.created_at < p_day_end)
  );
end $$;
