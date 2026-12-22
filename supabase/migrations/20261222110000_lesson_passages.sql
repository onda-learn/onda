-- Searchable pieces of a published lesson's text. The contract is docs/data-models/public/lesson-passages.md;
-- the search is ADR-0007 decisions 7 and 8.

-- Supabase keeps extensions in the `extensions` schema. Every function below names its schema, so none depends on
-- the caller's search path.
create extension if not exists vector with schema extensions;
create extension if not exists unaccent with schema extensions;

-- Lower case, composed form, no accents: "Câu hỏi mở" and "cau hoi mo" fold to the same words.
-- The bundled `unaccent(dictionary, text)` is only STABLE, because a dictionary can be replaced, and Postgres refuses
-- a stable function in a generated column. This wrapper fixes the dictionary, and so holds the promise of immutability.
-- It is safe here only because nobody changes `unaccent.rules`. If that file changes, build the column again.
create function private.fold_text(t text) returns text
language sql immutable parallel safe set search_path = '' as $$
  select extensions.unaccent('extensions.unaccent'::regdictionary, normalize(lower(t), nfc))
$$;

create table public.lesson_passages (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons (id),
  activity_id uuid,
  kind text not null constraint lesson_passages_kind_check check (kind in ('summary', 'transcript')),
  position integer not null constraint lesson_passages_position_positive check (position >= 1),
  start_seconds numeric,
  text text not null constraint lesson_passages_text_length check (char_length(text) between 1 and 2000),
  search_text tsvector generated always as (to_tsvector('simple', private.fold_text(text))) stored,
  -- No size and no approximate index: the search compares vectors exactly (ADR-0007 decision 8).
  embedding extensions.vector not null,
  embedding_model text not null,
  created_at timestamptz not null default now(),
  constraint lesson_passages_position_unique unique (lesson_id, position),
  constraint lesson_passages_activity_fk foreign key (activity_id, lesson_id) references public.lesson_activities (id, lesson_id),
  constraint lesson_passages_transcript_shape check ((kind = 'transcript') = (activity_id is not null) and (kind = 'transcript') = (start_seconds is not null))
);

create index lesson_passages_search_text on public.lesson_passages using gin (search_text);

revoke all on table public.lesson_passages from public, anon, authenticated, service_role;
grant select on table public.lesson_passages to authenticated;
grant select, insert, delete on table public.lesson_passages to service_role;

alter table public.lesson_passages enable row level security;
alter table public.lesson_passages force row level security;

-- A member and an admin read a piece when its lesson is published and not deleted. Nobody writes through a session.
create policy lesson_passages_select on public.lesson_passages for select to authenticated
  using (
    (select private.is_active_member())
    and lesson_id in (select l.id from public.lessons l where l.status = 'published' and not l.is_deleted)
  );

-- The search runs as its caller (security invoker), so RLS above filters every piece, in both rankings.
revoke all on function private.fold_text(text) from public;
grant execute on function private.fold_text(text) to authenticated, service_role;

-- The best pieces for a question, by reciprocal rank fusion (k = 60) of two rankings of 30 candidates each: the
-- nearest vectors, and the pieces that share words with the question, ranked by ts_rank. A piece found by only one
-- ranking still scores. Only pieces made by `query_model` take part, because vectors of two models cannot be compared:
-- a lesson not yet indexed again after a change of model is missing until it is.
-- The question's words are joined with OR, so a long question still finds a piece that has some of them.
create function public.search_lesson_passages(query_text text, query_embedding extensions.vector, query_model text, match_count integer default 8)
returns table (id uuid, lesson_id uuid, activity_id uuid, kind text, "position" integer, start_seconds numeric, text text, score double precision)
language sql stable security invoker set search_path = '' as $$
  with q as (
    select replace(plainto_tsquery('simple', private.fold_text(query_text))::text, ' & ', ' | ')::tsquery as words
  ),
  nearest as (
    select p.id, row_number() over (order by p.embedding operator(extensions.<=>) query_embedding) as rank
    from public.lesson_passages p
    where p.embedding_model = query_model
    order by p.embedding operator(extensions.<=>) query_embedding
    limit 30
  ),
  shared as (
    select p.id, row_number() over (order by ts_rank(p.search_text, q.words) desc, p.id) as rank
    from public.lesson_passages p, q
    where p.embedding_model = query_model and p.search_text @@ q.words
    order by ts_rank(p.search_text, q.words) desc, p.id
    limit 30
  ),
  fused as (
    select r.id, sum(1.0 / (60 + r.rank)) as score
    from (select * from nearest union all select * from shared) r
    group by r.id
  )
  select p.id, p.lesson_id, p.activity_id, p.kind, p.position, p.start_seconds, p.text, f.score::double precision
  from fused f join public.lesson_passages p on p.id = f.id
  order by f.score desc, p.id
  limit least(greatest(match_count, 1), 30)
$$;

revoke all on function public.search_lesson_passages(text, extensions.vector, text, integer) from public, anon, service_role;
grant execute on function public.search_lesson_passages(text, extensions.vector, text, integer) to authenticated;
