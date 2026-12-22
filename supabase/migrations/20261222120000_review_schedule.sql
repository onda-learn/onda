-- Daily review (E09). The contracts are docs/data-models/public/lesson-flashcards.md, review-items.md and
-- review-ratings.md; the scheduler is ADR-0026. The database holds no time zone rule: the server passes the instants.

create table public.lesson_flashcards (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons (id),
  position integer not null constraint lesson_flashcards_position_positive check (position >= 1),
  front text not null constraint lesson_flashcards_front_length check (char_length(front) between 1 and 200),
  back text not null constraint lesson_flashcards_back_length check (char_length(back) between 1 and 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint lesson_flashcards_position_unique unique (lesson_id, position) deferrable initially deferred,
  constraint lesson_flashcards_id_lesson_unique unique (id, lesson_id)
);

create table public.review_items (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members (id),
  lesson_id uuid not null references public.lessons (id),
  question_id uuid,
  flashcard_id uuid,
  due_at timestamptz not null,
  last_rated_at timestamptz,
  schedule jsonb not null default '{}' constraint review_items_schedule_object check (jsonb_typeof(schedule) = 'object' and octet_length(schedule::text) <= 2048),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint review_items_one_target check ((question_id is null) <> (flashcard_id is null)),
  constraint review_items_question_once unique (member_id, question_id),
  constraint review_items_flashcard_once unique (member_id, flashcard_id),
  constraint review_items_id_member_unique unique (id, member_id),
  constraint review_items_question_fk foreign key (question_id, lesson_id) references public.quiz_questions (id, lesson_id),
  constraint review_items_flashcard_fk foreign key (flashcard_id, lesson_id) references public.lesson_flashcards (id, lesson_id)
);

create table public.review_ratings (
  id uuid primary key, -- supplied by the browser, so a retry stores nothing (ADR-0011 decision 11)
  member_id uuid not null references public.members (id),
  review_item_id uuid not null,
  rating text not null constraint review_ratings_rating_check check (rating in ('again', 'hard', 'good', 'easy')),
  attempt_id uuid constraint review_ratings_attempt_once unique references public.question_attempts (id),
  created_at timestamptz not null default now(),
  constraint review_ratings_item_fk foreign key (review_item_id, member_id) references public.review_items (id, member_id)
);

create index on public.review_items (member_id, due_at);
create index on public.review_items (question_id, lesson_id);
create index on public.review_items (flashcard_id, lesson_id);
create index on public.review_items (lesson_id);
create index on public.review_ratings (member_id, created_at);
create index on public.review_ratings (review_item_id, member_id);

create trigger stamp_row before insert or update on public.lesson_flashcards for each row execute function private.stamp_row();
create trigger stamp_row before insert or update on public.review_items for each row execute function private.stamp_row();
create trigger lesson_published before insert on public.review_items for each row execute function private.require_published_lesson();

-- A rating of a question names a correct or wrong attempt of that question by the same member, and is `again` exactly
-- when the attempt is wrong. A rating of a flashcard names no attempt. The item's own member is the foreign key's job.
create function private.check_review_rating() returns trigger
language plpgsql set search_path = '' as $$
declare
  item public.review_items;
  attempt public.question_attempts;
  broken text;
begin
  select * into item from public.review_items i where i.id = new.review_item_id;
  if item.question_id is null then
    if new.attempt_id is not null then broken := 'review_ratings_flashcard_no_attempt'; end if;
  else
    select * into attempt from public.question_attempts a where a.id = new.attempt_id;
    if not found or attempt.member_id <> new.member_id or attempt.question_id <> item.question_id then
      broken := 'review_ratings_attempt_matches_item';
    elsif attempt.is_correct = (new.rating = 'again') then
      broken := 'review_ratings_rating_matches_attempt';
    end if;
  end if;
  if broken is not null then
    raise exception using errcode = 'check_violation', constraint = broken, message = format('%s refused a rating', tg_table_name);
  end if;
  return new;
end $$;

revoke all on function private.check_review_rating() from public;
create trigger check_review_rating before insert on public.review_ratings for each row execute function private.check_review_rating();

-- ---------------------------------------------------------------------------------------------
-- Access
-- ---------------------------------------------------------------------------------------------

revoke all on table public.lesson_flashcards, public.review_items, public.review_ratings from public, anon, authenticated, service_role;

-- Flashcards: profile lesson-content, like the questions of a lesson.
grant select, delete on table public.lesson_flashcards to authenticated;
grant insert (id, lesson_id, position, front, back) on table public.lesson_flashcards to authenticated;
grant update (position, front, back) on table public.lesson_flashcards to authenticated;
grant select, insert, update, delete on table public.lesson_flashcards to service_role;

-- Items and ratings: profile self-read/server-write. A rating is append-only, so the server gets no update there.
grant select on table public.review_items, public.review_ratings to authenticated;
grant select, insert, update on table public.review_items to service_role;
grant select, insert on table public.review_ratings to service_role;

alter table public.lesson_flashcards enable row level security;
alter table public.lesson_flashcards force row level security;
alter table public.review_items enable row level security;
alter table public.review_items force row level security;
alter table public.review_ratings enable row level security;
alter table public.review_ratings force row level security;

create policy lesson_flashcards_select on public.lesson_flashcards for select to authenticated
  using (
    (select private.is_active_member())
    and lesson_id in (select l.id from public.lessons l where not l.is_deleted and (l.status = 'published' or (select private.is_admin())))
  );
create policy lesson_flashcards_insert on public.lesson_flashcards for insert to authenticated
  with check (
    (select private.is_active_member()) and (select private.is_admin())
    and lesson_id in (select l.id from public.lessons l where l.status = 'draft' and not l.is_deleted)
  );
create policy lesson_flashcards_update on public.lesson_flashcards for update to authenticated
  using (
    (select private.is_active_member()) and (select private.is_admin())
    and lesson_id in (select l.id from public.lessons l where l.status = 'draft' and not l.is_deleted)
  )
  with check (
    (select private.is_active_member()) and (select private.is_admin())
    and lesson_id in (select l.id from public.lessons l where l.status = 'draft' and not l.is_deleted)
  );
create policy lesson_flashcards_delete on public.lesson_flashcards for delete to authenticated
  using (
    (select private.is_active_member()) and (select private.is_admin())
    and lesson_id in (select l.id from public.lessons l where l.status = 'draft' and not l.is_deleted)
  );

-- No policy grants an admin more than any member (ADR-0010 decision 11).
create policy review_items_select on public.review_items for select to authenticated
  using ((select private.is_active_member()) and member_id = (select auth.uid()));
create policy review_ratings_select on public.review_ratings for select to authenticated
  using ((select private.is_active_member()) and member_id = (select auth.uid()));

-- ---------------------------------------------------------------------------------------------
-- Writes, each one transaction. The server calls them with the service client (ADR-0011).
-- ---------------------------------------------------------------------------------------------

-- Stores a completion. When it leaves every activity of the lesson done, the member's review items of that lesson
-- exist, due at `p_due_at`. A second call changes nothing.
create function public.complete_activity(p_member uuid, p_activity uuid, p_lesson uuid, p_due_at timestamptz) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  insert into public.activity_progress (member_id, activity_id, lesson_id) values (p_member, p_activity, p_lesson)
  on conflict (member_id, activity_id) do nothing;

  if exists (select 1 from public.lesson_activities a where a.lesson_id = p_lesson)
    and not exists (
      select 1 from public.lesson_activities a
      where a.lesson_id = p_lesson
        and not exists (select 1 from public.activity_progress ap where ap.member_id = p_member and ap.activity_id = a.id)
    )
  then
    insert into public.review_items (member_id, lesson_id, question_id, due_at)
      select p_member, p_lesson, q.id, p_due_at from public.quiz_questions q where q.lesson_id = p_lesson
      on conflict do nothing;
    insert into public.review_items (member_id, lesson_id, flashcard_id, due_at)
      select p_member, p_lesson, f.id, p_due_at from public.lesson_flashcards f where f.lesson_id = p_lesson
      on conflict do nothing;
  end if;
end $$;

-- The caller's session: at most three due items, less the items rated in the day `p_day_start` to `p_day_end`. The
-- longest-waiting come first, then the order is shuffled. It runs as the caller, so RLS shows each item only to its
-- member and each lesson only while published. A question comes without its key, which another table holds.
create function public.review_session(p_now timestamptz, p_day_start timestamptz, p_day_end timestamptz)
returns table (item_id uuid, lesson_id uuid, question_id uuid, question jsonb, flashcard_id uuid, front text, back text)
language sql volatile security invoker set search_path = '' as $$
  with picked as (
    select i.id, i.lesson_id, i.question_id, i.flashcard_id
    from public.review_items i
    where i.member_id = (select auth.uid()) and i.due_at <= p_now
      and exists (select 1 from public.lessons l where l.id = i.lesson_id and l.status = 'published' and not l.is_deleted)
    order by i.due_at, random()
    limit greatest(
      3 - (select count(distinct r.review_item_id) from public.review_ratings r
           where r.member_id = (select auth.uid()) and r.created_at >= p_day_start and r.created_at < p_day_end),
      0
    )
  )
  select p.id, p.lesson_id, p.question_id, q.content, p.flashcard_id, f.front, f.back
  from picked p
  left join public.quiz_questions q on q.id = p.question_id
  left join public.lesson_flashcards f on f.id = p.flashcard_id
  order by random()
$$;

-- Stores one rating and the item's new state. Refusals: ON008 no such item for the member, ON009 the item is not due,
-- ON010 a fourth item in the day, ON011 the lesson is gone. A second call with the same id returns the stored result.
create function public.store_review_rating(
  p_id uuid, p_member uuid, p_item uuid, p_rating text,
  p_schedule jsonb, p_due_at timestamptz, p_now timestamptz, p_day_start timestamptz, p_day_end timestamptz, p_attempt uuid default null
) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  item public.review_items;
  earlier public.review_ratings;
begin
  -- The row lock makes two requests for one item take turns.
  select * into item from public.review_items i where i.id = p_item and i.member_id = p_member for update;
  if not found then
    raise exception using errcode = 'ON008', message = 'no such review item';
  end if;

  select * into earlier from public.review_ratings r where r.id = p_id;
  if found then
    if earlier.member_id = p_member and earlier.review_item_id = p_item then
      return jsonb_build_object('rating', earlier.rating, 'due_at', item.due_at);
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

  insert into public.review_ratings (id, member_id, review_item_id, rating, attempt_id, created_at)
    values (p_id, p_member, p_item, p_rating, p_attempt, p_now);
  update public.review_items set schedule = p_schedule, due_at = p_due_at, last_rated_at = p_now where id = p_item;
  return jsonb_build_object('rating', p_rating, 'due_at', p_due_at);
end $$;

revoke all on function public.complete_activity(uuid, uuid, uuid, timestamptz) from public, anon, authenticated;
revoke all on function public.review_session(timestamptz, timestamptz, timestamptz) from public, anon, service_role;
revoke all on function public.store_review_rating(uuid, uuid, uuid, text, jsonb, timestamptz, timestamptz, timestamptz, timestamptz, uuid) from public, anon, authenticated;
grant execute on function public.complete_activity(uuid, uuid, uuid, timestamptz) to service_role;
grant execute on function public.review_session(timestamptz, timestamptz, timestamptz) to authenticated;
grant execute on function public.store_review_rating(uuid, uuid, uuid, text, jsonb, timestamptz, timestamptz, timestamptz, timestamptz, uuid) to service_role;

-- ---------------------------------------------------------------------------------------------
-- Lessons that members finished before review existed: each question becomes an item, due at the next UTC midnight.
-- No flashcard exists yet.
-- ---------------------------------------------------------------------------------------------

insert into public.review_items (member_id, lesson_id, question_id, due_at)
select f.member_id, f.lesson_id, q.id, (date_trunc('day', now() at time zone 'UTC') + interval '1 day') at time zone 'UTC'
from (
  select ap.member_id, ap.lesson_id
  from public.activity_progress ap
  group by ap.member_id, ap.lesson_id
  having count(*) = (select count(*) from public.lesson_activities a where a.lesson_id = ap.lesson_id)
) f
join public.quiz_questions q on q.lesson_id = f.lesson_id
on conflict do nothing;
