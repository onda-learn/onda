-- ADR-0035: the functions that move a lesson from draft to shared to published, decline it, and copy it, and the read of
-- an author's name. The contracts are docs/data-models/public/lessons.md. Each move is one function that checks the
-- caller's right in current rows. A refusal carries one custom SQLSTATE (server/sqlstates.ts):
-- ON020 the lesson is not there for this caller in this state, ON021 the version is stale, ON022 the caller has no right,
-- ON023 the decline note is not 1 to 500 characters.

-- ---------------------------------------------------------------------------------------------
-- Learning records exist for a shared or a published lesson (E11-REQ-44). A draft stays a preview.
-- ---------------------------------------------------------------------------------------------

create or replace function private.require_published_lesson() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from public.lessons l where l.id = new.lesson_id and l.status in ('shared', 'published')) then
    raise exception using
      errcode = 'check_violation',
      constraint = tg_table_name || '_lesson_published',
      message = format('%s needs a shared or published lesson', tg_table_name);
  end if;
  return new;
end $$;

-- review_session and store_review_rating: the same bodies as before, with a shared lesson counting like a published one.
create or replace function public.review_session(p_now timestamptz, p_day_start timestamptz, p_day_end timestamptz)
returns table (item_id uuid, lesson_id uuid, question_id uuid, question jsonb, flashcard_id uuid, front text, back text)
language sql volatile security invoker set search_path = '' as $$
  with picked as (
    select i.id, i.lesson_id, i.question_id, i.flashcard_id
    from public.review_items i
    where i.member_id = (select auth.uid()) and i.due_at <= p_now
      and exists (select 1 from public.lessons l where l.id = i.lesson_id and l.status in ('shared', 'published') and not l.is_deleted)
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

  if not exists (select 1 from public.lessons l where l.id = item.lesson_id and l.status in ('shared', 'published') and not l.is_deleted) then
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
      and exists (select 1 from public.lessons l where l.id = i.lesson_id and l.status in ('shared', 'published') and not l.is_deleted)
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

-- ---------------------------------------------------------------------------------------------
-- Moves. Each runs as its owner and reads the caller from the session, so a caller names no member.
-- ---------------------------------------------------------------------------------------------

-- The author shares a draft whose `version` the server validated. An author who is an admin publishes it in the same
-- write. Returns the new status.
create function public.share_lesson(p_lesson uuid, p_version integer) returns text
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

  if (select private.is_admin()) then
    update public.lessons set status = 'published', shared_at = now(), published_at = now(), published_by = v_member where id = p_lesson;
    return 'published';
  end if;
  update public.lessons set status = 'shared', shared_at = now() where id = p_lesson;
  return 'shared';
end $$;

-- An admin publishes a shared lesson that nobody declined.
create function public.approve_lesson(p_lesson uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_member uuid := (select auth.uid());
begin
  if not (select private.is_admin()) then
    raise exception using errcode = 'ON022', message = 'the caller is not an admin';
  end if;
  perform 1 from public.lessons l
  where l.id = p_lesson and l.status = 'shared' and l.declined_at is null and not l.is_deleted for update;
  if not found then
    raise exception using errcode = 'ON020', message = 'no waiting lesson has this id';
  end if;
  update public.lessons set status = 'published', published_at = now(), published_by = v_member where id = p_lesson;
end $$;

-- An admin declines a shared lesson with a note. The lesson stays shared and is never published.
create function public.decline_lesson(p_lesson uuid, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_member uuid := (select auth.uid());
  v_note text := btrim(coalesce(p_note, ''));
begin
  if not (select private.is_admin()) then
    raise exception using errcode = 'ON022', message = 'the caller is not an admin';
  end if;
  if char_length(v_note) not between 1 and 500 then
    raise exception using errcode = 'ON023', message = 'a decline note holds 1 to 500 characters';
  end if;
  perform 1 from public.lessons l
  where l.id = p_lesson and l.status = 'shared' and l.declined_at is null and not l.is_deleted for update;
  if not found then
    raise exception using errcode = 'ON020', message = 'no waiting lesson has this id';
  end if;
  update public.lessons set declined_at = now(), declined_by = v_member, decline_note = v_note where id = p_lesson;
end $$;

-- The author copies a shared or published lesson of theirs into a new draft. Ids are new; files are shared. A slide gets
-- a new id, a choice keeps its own (it is unique only inside its question).
create function public.copy_lesson(p_lesson uuid) returns uuid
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

-- ---------------------------------------------------------------------------------------------
-- The author's name and portrait, for a lesson the caller may read that a member shared. Nothing else of the member.
-- ---------------------------------------------------------------------------------------------

create function public.lesson_author(p_lesson uuid) returns table (display_name text, avatar text)
language sql stable security definer set search_path = '' as $$
  select coalesce(nullif(btrim(m.display_name), ''), nullif(btrim(m.nickname), ''), ''), m.avatar
  from public.lessons l
  join public.members m on m.id = l.created_by
  where l.id = p_lesson and l.shared_at is not null and not l.is_deleted
    and (select private.is_active_member())
    and (l.status in ('shared', 'published') or l.created_by = (select auth.uid()))
$$;

revoke all on function public.share_lesson(uuid, integer), public.approve_lesson(uuid), public.decline_lesson(uuid, text),
  public.copy_lesson(uuid), public.lesson_author(uuid) from public, anon, service_role;
grant execute on function public.share_lesson(uuid, integer), public.approve_lesson(uuid), public.decline_lesson(uuid, text),
  public.copy_lesson(uuid), public.lesson_author(uuid) to authenticated;
