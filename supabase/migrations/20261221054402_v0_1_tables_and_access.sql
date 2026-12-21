-- v0.1 tables and every access rule. The contract is docs/data-models/public/; the reasons are
-- ADR-0010 (member rights), ADR-0011 (database clients), ADR-0012 (lesson lock), ADR-0016 (JSON
-- content) and ADR-0017 (soft delete).

-- ---------------------------------------------------------------------------------------------
-- Private schema: helpers the API does not expose.
-- ---------------------------------------------------------------------------------------------

create schema private;
revoke all on schema private from public;
-- Policies call the helpers as the requesting role.
grant usage on schema private to authenticated;
alter default privileges in schema private revoke execute on functions from public;

-- ---------------------------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------------------------

create table public.members (
  id uuid primary key references auth.users (id), -- no cascade: an Auth user with a row cannot be deleted
  status text not null default 'active' constraint members_status_check check (status in ('active', 'suspended')),
  is_admin boolean not null default false,
  display_name text constraint members_display_name_length check (char_length(display_name) between 1 and 80),
  nickname text constraint members_nickname_length check (char_length(nickname) between 1 and 80),
  locale text constraint members_locale_tag check (locale ~ '^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$'),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid,
  constraint members_deleted_agreement check (is_deleted = (deleted_at is not null))
);

create table public.files (
  id uuid primary key default gen_random_uuid(),
  purpose text not null constraint files_purpose_check check (purpose in ('video', 'source_document')),
  filename text not null constraint files_filename_length check (char_length(filename) between 1 and 255),
  media_type text not null,
  size_bytes bigint not null constraint files_size_positive check (size_bytes > 0),
  status text not null default 'pending' constraint files_status_check check (status in ('pending', 'verified')),
  verified_at timestamptz,
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid,
  created_at timestamptz not null default now(),
  created_by uuid,
  updated_at timestamptz not null default now(),
  constraint files_verified_at_with_status check ((status = 'verified') = (verified_at is not null)),
  constraint files_deleted_agreement check (is_deleted = (deleted_at is not null))
);

create table public.lessons (
  id uuid primary key default gen_random_uuid(),
  title text constraint lessons_title_length check (char_length(title) <= 120),
  goal text constraint lessons_goal_length check (char_length(goal) <= 500),
  content_language text not null constraint lessons_content_language_tag check (content_language ~ '^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$'),
  status text not null default 'draft' constraint lessons_status_check check (status in ('draft', 'published')),
  version integer not null default 1 constraint lessons_version_positive check (version >= 1),
  published_at timestamptz,
  published_by uuid references public.members (id),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid,
  created_at timestamptz not null default now(),
  created_by uuid references public.members (id),
  updated_at timestamptz not null default now(),
  updated_by uuid,
  constraint lessons_published_has_title_and_goal check (status <> 'published' or (coalesce(title ~ '\S', false) and coalesce(goal ~ '\S', false))),
  constraint lessons_published_pair check (
    (status = 'published' and published_at is not null and published_by is not null)
    or (status = 'draft' and published_at is null and published_by is null)
  ),
  constraint lessons_deleted_agreement check (is_deleted = (deleted_at is not null))
);

create table public.lesson_activities (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons (id),
  kind text not null constraint lesson_activities_kind_check check (kind in ('video', 'quiz')),
  position integer not null constraint lesson_activities_position_positive check (position >= 1),
  file_id uuid references public.files (id),
  content jsonb not null default '{}' constraint lesson_activities_content_object check (jsonb_typeof(content) = 'object' and octet_length(content::text) <= 16384),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint lesson_activities_position_unique unique (lesson_id, position) deferrable initially deferred,
  constraint lesson_activities_id_lesson_unique unique (id, lesson_id),
  constraint lesson_activities_file_only_video check (file_id is null or kind = 'video')
);

create table public.quiz_questions (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid not null,
  lesson_id uuid not null references public.lessons (id),
  kind text not null constraint quiz_questions_kind_check check (kind in ('single_choice')),
  position integer not null constraint quiz_questions_position_positive check (position >= 1),
  content jsonb not null constraint quiz_questions_content_object check (jsonb_typeof(content) = 'object' and octet_length(content::text) <= 32768),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- A draft activity is hard-deleted with its questions (ADR-0017 decision 2).
  constraint quiz_questions_activity_fk foreign key (activity_id, lesson_id) references public.lesson_activities (id, lesson_id) on delete cascade,
  constraint quiz_questions_position_unique unique (activity_id, position) deferrable initially deferred,
  constraint quiz_questions_id_lesson_unique unique (id, lesson_id)
);

create table public.quiz_question_keys (
  question_id uuid primary key,
  lesson_id uuid not null references public.lessons (id),
  key jsonb not null constraint quiz_question_keys_key_object check (jsonb_typeof(key) = 'object' and octet_length(key::text) <= 32768),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint quiz_question_keys_question_fk foreign key (question_id, lesson_id) references public.quiz_questions (id, lesson_id) on delete cascade
);

create table public.lesson_sources (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons (id),
  kind text not null constraint lesson_sources_kind_check check (kind in ('document', 'note')),
  file_id uuid references public.files (id),
  content jsonb not null default '{}' constraint lesson_sources_content_object check (jsonb_typeof(content) = 'object' and octet_length(content::text) <= 262144),
  created_at timestamptz not null default now(),
  created_by uuid,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  constraint lesson_sources_file_with_document check ((kind = 'document') = (file_id is not null))
);

create table public.courses (
  id uuid primary key default gen_random_uuid(),
  title text not null constraint courses_title_length check (char_length(title) between 1 and 120),
  description text constraint courses_description_length check (char_length(description) <= 500),
  status text not null default 'draft' constraint courses_status_check check (status in ('draft', 'published')),
  published_at timestamptz,
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid,
  created_at timestamptz not null default now(),
  created_by uuid,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  constraint courses_published_at_with_status check ((status = 'published') = (published_at is not null)),
  constraint courses_deleted_agreement check (is_deleted = (deleted_at is not null))
);

create table public.lectures (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses (id),
  title text not null constraint lectures_title_length check (char_length(title) between 1 and 120),
  position integer not null constraint lectures_position_positive check (position >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint lectures_position_unique unique (course_id, position) deferrable initially deferred,
  constraint lectures_id_course_unique unique (id, course_id)
);

create table public.lecture_lessons (
  id uuid primary key default gen_random_uuid(),
  lecture_id uuid not null,
  course_id uuid not null references public.courses (id),
  lesson_id uuid not null references public.lessons (id),
  position integer not null constraint lecture_lessons_position_positive check (position >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint lecture_lessons_lecture_fk foreign key (lecture_id, course_id) references public.lectures (id, course_id) on delete cascade,
  constraint lecture_lessons_position_unique unique (lecture_id, position) deferrable initially deferred,
  constraint lecture_lessons_lesson_once_per_course unique (course_id, lesson_id)
);

create table public.question_attempts (
  id uuid primary key, -- supplied by the browser, so a retry stores nothing (ADR-0011 decision 11)
  member_id uuid not null references public.members (id),
  question_id uuid not null,
  lesson_id uuid not null references public.lessons (id),
  response jsonb not null constraint question_attempts_response_object check (jsonb_typeof(response) = 'object' and octet_length(response::text) <= 4096),
  is_correct boolean not null,
  created_at timestamptz not null default now(),
  constraint question_attempts_question_fk foreign key (question_id, lesson_id) references public.quiz_questions (id, lesson_id)
);

create table public.activity_progress (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members (id),
  activity_id uuid not null,
  lesson_id uuid not null references public.lessons (id),
  created_at timestamptz not null default now(),
  constraint activity_progress_once unique (member_id, activity_id),
  constraint activity_progress_activity_fk foreign key (activity_id, lesson_id) references public.lesson_activities (id, lesson_id)
);

-- Foreign keys that no unique constraint already leads.
create index on public.lessons (published_by);
create index on public.lessons (created_by);
create index on public.lesson_activities (file_id);
create index on public.quiz_questions (lesson_id);
create index on public.quiz_questions (activity_id, lesson_id);
create index on public.quiz_question_keys (question_id, lesson_id);
create index on public.lecture_lessons (lecture_id, course_id);
create index on public.quiz_question_keys (lesson_id);
create index on public.lesson_sources (lesson_id);
create index on public.lesson_sources (file_id);
create index on public.lectures (course_id);
create index on public.lecture_lessons (lesson_id);
create index on public.question_attempts (member_id);
create index on public.question_attempts (question_id, lesson_id);
create index on public.question_attempts (lesson_id);
create index on public.activity_progress (activity_id, lesson_id);
create index on public.activity_progress (lesson_id);

-- ---------------------------------------------------------------------------------------------
-- System-maintained columns
-- ---------------------------------------------------------------------------------------------

-- Keeps the shared columns that a table has: created/updated time and actor, and the soft-delete
-- trio. The actor is the signed-in caller; a server or Studio write may name it, or leave it NULL.
create function private.stamp_row() returns trigger
language plpgsql set search_path = '' as $$
declare
  actor text := auth.uid()::text;
  cols jsonb := to_jsonb(new);
  prev jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) end;
  patch jsonb;
begin
  if tg_op = 'INSERT' then
    patch := jsonb_build_object('created_at', now(), 'updated_at', now(),
      'created_by', coalesce(actor, cols ->> 'created_by'), 'updated_by', actor);
  else
    patch := jsonb_build_object('created_at', prev -> 'created_at', 'updated_at', now(),
      'created_by', prev -> 'created_by', 'updated_by', actor);
  end if;

  if cols ? 'is_deleted' then
    if not (cols ->> 'is_deleted')::boolean then
      patch := patch || '{"deleted_at": null, "deleted_by": null}';
    elsif prev is null or not (prev ->> 'is_deleted')::boolean then
      patch := patch || jsonb_build_object('deleted_at', now(), 'deleted_by', coalesce(actor, cols ->> 'deleted_by'));
    else
      patch := patch || jsonb_build_object('deleted_at', prev -> 'deleted_at', 'deleted_by', prev -> 'deleted_by');
    end if;
  end if;

  -- Keys that name no column of the table are ignored.
  return jsonb_populate_record(new, patch);
end $$;

-- Refuses a change of column tg_argv[0], named as constraint tg_argv[1]. With tg_argv[2], refuses
-- only leaving that value: a one-way lifecycle.
create function private.refuse_change() returns trigger
language plpgsql set search_path = '' as $$
declare
  before_value text := to_jsonb(old) ->> tg_argv[0];
  after_value text := to_jsonb(new) ->> tg_argv[0];
begin
  if before_value is distinct from after_value and (tg_nargs < 3 or before_value = tg_argv[2]) then
    raise exception using
      errcode = 'check_violation',
      constraint = tg_argv[1],
      message = format('%s.%s cannot change from %s', tg_table_name, tg_argv[0], before_value);
  end if;
  return new;
end $$;

-- A learning record exists only for a published lesson (ADR-0011 decision 13).
create function private.require_published_lesson() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from public.lessons l where l.id = new.lesson_id and l.status = 'published') then
    raise exception using
      errcode = 'check_violation',
      constraint = tg_table_name || '_lesson_published',
      message = format('%s needs a published lesson', tg_table_name);
  end if;
  return new;
end $$;

create function private.set_course_published_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status <> 'published' then
    new.published_at := null;
  elsif tg_op = 'INSERT' or old.status <> 'published' then
    new.published_at := now();
  else
    new.published_at := old.published_at;
  end if;
  return new;
end $$;

-- ADR-0010 decision 2: every new Auth user gets a members row.
create function private.create_member() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.members (id) values (new.id);
  return new;
end $$;

create trigger create_member after insert on auth.users for each row execute function private.create_member();

create trigger stamp_row before insert or update on public.members for each row execute function private.stamp_row();
create trigger stamp_row before insert or update on public.files for each row execute function private.stamp_row();
create trigger stamp_row before insert or update on public.lessons for each row execute function private.stamp_row();
create trigger stamp_row before insert or update on public.lesson_activities for each row execute function private.stamp_row();
create trigger stamp_row before insert or update on public.quiz_questions for each row execute function private.stamp_row();
create trigger stamp_row before insert or update on public.quiz_question_keys for each row execute function private.stamp_row();
create trigger stamp_row before insert or update on public.lesson_sources for each row execute function private.stamp_row();
create trigger stamp_row before insert or update on public.courses for each row execute function private.stamp_row();
create trigger stamp_row before insert or update on public.lectures for each row execute function private.stamp_row();
create trigger stamp_row before insert or update on public.lecture_lessons for each row execute function private.stamp_row();

create trigger status_one_way before update on public.lessons for each row execute function private.refuse_change('status', 'lessons_status_one_way', 'published');
create trigger status_one_way before update on public.files for each row execute function private.refuse_change('status', 'files_status_one_way', 'verified');
create trigger kind_fixed before update on public.lesson_activities for each row execute function private.refuse_change('kind', 'lesson_activities_kind_fixed');
create trigger kind_fixed before update on public.quiz_questions for each row execute function private.refuse_change('kind', 'quiz_questions_kind_fixed');
create trigger kind_fixed before update on public.lesson_sources for each row execute function private.refuse_change('kind', 'lesson_sources_kind_fixed');

create trigger set_published_at before insert or update on public.courses for each row execute function private.set_course_published_at();

create trigger lesson_published before insert on public.question_attempts for each row execute function private.require_published_lesson();
create trigger lesson_published before insert on public.activity_progress for each row execute function private.require_published_lesson();

-- ---------------------------------------------------------------------------------------------
-- Access helpers (ADR-0010). Each reads the caller's own members row and nothing else.
-- ---------------------------------------------------------------------------------------------

create function private.is_active_member() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.members m
    where m.id = (select auth.uid()) and m.status = 'active' and not m.is_deleted
  )
$$;

create function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.members m
    where m.id = (select auth.uid()) and m.status = 'active' and not m.is_deleted and m.is_admin
  )
$$;

-- The stored lesson rows, for lessons_update. A policy on lessons cannot select from lessons
-- itself: Postgres refuses the recursion. Returns nothing to a caller who is not an admin.
create function private.lesson_states()
returns table (id uuid, status text, title text, goal text, content_language text, version integer, published_at timestamptz, published_by uuid)
language sql stable security definer set search_path = '' as $$
  select l.id, l.status, l.title, l.goal, l.content_language, l.version, l.published_at, l.published_by
  from public.lessons l
  where not l.is_deleted and (select private.is_admin())
$$;

revoke all on all functions in schema private from public;
grant execute on function private.is_active_member() to authenticated;
grant execute on function private.is_admin() to authenticated;
grant execute on function private.lesson_states() to authenticated;

-- ---------------------------------------------------------------------------------------------
-- Grants. Every right is stated here; anon holds none.
-- ---------------------------------------------------------------------------------------------

revoke all on table
  public.members, public.files, public.lessons, public.lesson_activities, public.quiz_questions,
  public.quiz_question_keys, public.lesson_sources, public.courses, public.lectures,
  public.lecture_lessons, public.question_attempts, public.activity_progress
from public, anon, authenticated, service_role;

-- The service client writes files and learning records (ADR-0011 decision 2). Learning records are
-- append-only, so it gets no update or delete there.
grant select, insert, update, delete on table
  public.members, public.files, public.lessons, public.lesson_activities, public.quiz_questions,
  public.quiz_question_keys, public.lesson_sources, public.courses, public.lectures,
  public.lecture_lessons
to service_role;
grant select, insert on table public.question_attempts, public.activity_progress to service_role;

-- Column lists keep system-owned columns (status, rights, trio times, audit fields) out of reach.
grant select on table public.members to authenticated;
grant update (display_name, nickname, locale) on table public.members to authenticated;

grant select on table public.lessons to authenticated;
grant insert (id, title, goal, content_language) on table public.lessons to authenticated;
grant update (title, goal, content_language, status, version, published_at, published_by, is_deleted) on table public.lessons to authenticated;

grant select, delete on table public.lesson_activities to authenticated;
grant insert (id, lesson_id, kind, position, file_id, content) on table public.lesson_activities to authenticated;
grant update (position, file_id, content) on table public.lesson_activities to authenticated;

grant select, delete on table public.quiz_questions to authenticated;
grant insert (id, activity_id, lesson_id, kind, position, content) on table public.quiz_questions to authenticated;
grant update (position, content) on table public.quiz_questions to authenticated;

grant select, delete on table public.quiz_question_keys to authenticated;
grant insert (question_id, lesson_id, key) on table public.quiz_question_keys to authenticated;
grant update (key) on table public.quiz_question_keys to authenticated;

grant select, delete on table public.lesson_sources to authenticated;
grant insert (id, lesson_id, kind, file_id, content) on table public.lesson_sources to authenticated;
grant update (file_id, content) on table public.lesson_sources to authenticated;

grant select on table public.files to authenticated;

grant select on table public.courses to authenticated;
grant insert (id, title, description, status) on table public.courses to authenticated;
grant update (title, description, status, is_deleted) on table public.courses to authenticated;

grant select, delete on table public.lectures to authenticated;
grant insert (id, course_id, title, position) on table public.lectures to authenticated;
grant update (title, position) on table public.lectures to authenticated;

grant select, delete on table public.lecture_lessons to authenticated;
grant insert (id, lecture_id, course_id, lesson_id, position) on table public.lecture_lessons to authenticated;
grant update (lecture_id, position) on table public.lecture_lessons to authenticated;

grant select on table public.question_attempts, public.activity_progress to authenticated;

-- ---------------------------------------------------------------------------------------------
-- Row-level security: enabled and forced on every table. Every policy calls the active check
-- through a sub-select, so it runs once per query; a child row filters by the set of allowed
-- parent ids (ADR-0002 decision 2, ADR-0010 decisions 7 to 9).
-- ---------------------------------------------------------------------------------------------

alter table public.members enable row level security;
alter table public.members force row level security;
alter table public.files enable row level security;
alter table public.files force row level security;
alter table public.lessons enable row level security;
alter table public.lessons force row level security;
alter table public.lesson_activities enable row level security;
alter table public.lesson_activities force row level security;
alter table public.quiz_questions enable row level security;
alter table public.quiz_questions force row level security;
alter table public.quiz_question_keys enable row level security;
alter table public.quiz_question_keys force row level security;
alter table public.lesson_sources enable row level security;
alter table public.lesson_sources force row level security;
alter table public.courses enable row level security;
alter table public.courses force row level security;
alter table public.lectures enable row level security;
alter table public.lectures force row level security;
alter table public.lecture_lessons enable row level security;
alter table public.lecture_lessons force row level security;
alter table public.question_attempts enable row level security;
alter table public.question_attempts force row level security;
alter table public.activity_progress enable row level security;
alter table public.activity_progress force row level security;

-- members: own row only, while active. The column grant limits the update to names and language.
create policy members_select on public.members for select to authenticated
  using ((select private.is_active_member()) and id = (select auth.uid()));
create policy members_update on public.members for update to authenticated
  using ((select private.is_active_member()) and id = (select auth.uid()))
  with check ((select private.is_active_member()) and id = (select auth.uid()));

-- lessons: profile lesson-content. No read returns a deleted lesson. The second branch only lets
-- the statement that soft-deletes a row see it, which Postgres requires of an UPDATE: deleted_at
-- equals now() within the deleting transaction alone.
create policy lessons_select on public.lessons for select to authenticated
  using (
    (select private.is_active_member()) and (
      (not is_deleted and (status = 'published' or (select private.is_admin())))
      or ((select private.is_admin()) and deleted_at = now())
    )
  );
create policy lessons_insert on public.lessons for insert to authenticated
  with check ((select private.is_active_member()) and (select private.is_admin()) and status = 'draft' and not is_deleted);
-- A draft takes any change, publication included. A published lesson takes only the soft-delete
-- trio (ADR-0012 decision 5, ADR-0017 decision 3). The new row must match a stored state: any
-- draft, an unchanged draft being published, or an unchanged published lesson. Comparing the new
-- row also refuses a stale write that raced a publication.
create policy lessons_update on public.lessons for update to authenticated
  using ((select private.is_active_member()) and (select private.is_admin()) and not is_deleted)
  with check (
    (select private.is_active_member()) and (select private.is_admin()) and (
      status = 'draft'
      or (id, title, goal, content_language) in (
        select s.id, s.title, s.goal, s.content_language from private.lesson_states() s where s.status = 'draft'
      )
      or (id, title, goal, content_language, version, published_at, published_by) in (
        select s.id, s.title, s.goal, s.content_language, s.version, s.published_at, s.published_by
        from private.lesson_states() s where s.status = 'published'
      )
    )
  );

-- Parts of a lesson: readable as the lesson, writable by an admin while the lesson is a draft.
create policy lesson_activities_select on public.lesson_activities for select to authenticated
  using (
    (select private.is_active_member())
    and lesson_id in (select l.id from public.lessons l where not l.is_deleted and (l.status = 'published' or (select private.is_admin())))
  );
create policy lesson_activities_insert on public.lesson_activities for insert to authenticated
  with check (
    (select private.is_active_member()) and (select private.is_admin())
    and lesson_id in (select l.id from public.lessons l where l.status = 'draft' and not l.is_deleted)
  );
create policy lesson_activities_update on public.lesson_activities for update to authenticated
  using (
    (select private.is_active_member()) and (select private.is_admin())
    and lesson_id in (select l.id from public.lessons l where l.status = 'draft' and not l.is_deleted)
  )
  with check (
    (select private.is_active_member()) and (select private.is_admin())
    and lesson_id in (select l.id from public.lessons l where l.status = 'draft' and not l.is_deleted)
  );
create policy lesson_activities_delete on public.lesson_activities for delete to authenticated
  using (
    (select private.is_active_member()) and (select private.is_admin())
    and lesson_id in (select l.id from public.lessons l where l.status = 'draft' and not l.is_deleted)
  );

create policy quiz_questions_select on public.quiz_questions for select to authenticated
  using (
    (select private.is_active_member())
    and lesson_id in (select l.id from public.lessons l where not l.is_deleted and (l.status = 'published' or (select private.is_admin())))
  );
create policy quiz_questions_insert on public.quiz_questions for insert to authenticated
  with check (
    (select private.is_active_member()) and (select private.is_admin())
    and lesson_id in (select l.id from public.lessons l where l.status = 'draft' and not l.is_deleted)
  );
create policy quiz_questions_update on public.quiz_questions for update to authenticated
  using (
    (select private.is_active_member()) and (select private.is_admin())
    and lesson_id in (select l.id from public.lessons l where l.status = 'draft' and not l.is_deleted)
  )
  with check (
    (select private.is_active_member()) and (select private.is_admin())
    and lesson_id in (select l.id from public.lessons l where l.status = 'draft' and not l.is_deleted)
  );
create policy quiz_questions_delete on public.quiz_questions for delete to authenticated
  using (
    (select private.is_active_member()) and (select private.is_admin())
    and lesson_id in (select l.id from public.lessons l where l.status = 'draft' and not l.is_deleted)
  );

-- Answer keys and sources: profile admin-only. A member never reads them (ADR-0011 decision 8).
create policy quiz_question_keys_select on public.quiz_question_keys for select to authenticated
  using (
    (select private.is_active_member()) and (select private.is_admin())
    and lesson_id in (select l.id from public.lessons l where not l.is_deleted)
  );
create policy quiz_question_keys_insert on public.quiz_question_keys for insert to authenticated
  with check (
    (select private.is_active_member()) and (select private.is_admin())
    and lesson_id in (select l.id from public.lessons l where l.status = 'draft' and not l.is_deleted)
  );
create policy quiz_question_keys_update on public.quiz_question_keys for update to authenticated
  using (
    (select private.is_active_member()) and (select private.is_admin())
    and lesson_id in (select l.id from public.lessons l where l.status = 'draft' and not l.is_deleted)
  )
  with check (
    (select private.is_active_member()) and (select private.is_admin())
    and lesson_id in (select l.id from public.lessons l where l.status = 'draft' and not l.is_deleted)
  );
create policy quiz_question_keys_delete on public.quiz_question_keys for delete to authenticated
  using (
    (select private.is_active_member()) and (select private.is_admin())
    and lesson_id in (select l.id from public.lessons l where l.status = 'draft' and not l.is_deleted)
  );

create policy lesson_sources_select on public.lesson_sources for select to authenticated
  using (
    (select private.is_active_member()) and (select private.is_admin())
    and lesson_id in (select l.id from public.lessons l where not l.is_deleted)
  );
create policy lesson_sources_insert on public.lesson_sources for insert to authenticated
  with check (
    (select private.is_active_member()) and (select private.is_admin())
    and lesson_id in (select l.id from public.lessons l where l.status = 'draft' and not l.is_deleted)
  );
create policy lesson_sources_update on public.lesson_sources for update to authenticated
  using (
    (select private.is_active_member()) and (select private.is_admin())
    and lesson_id in (select l.id from public.lessons l where l.status = 'draft' and not l.is_deleted)
  )
  with check (
    (select private.is_active_member()) and (select private.is_admin())
    and lesson_id in (select l.id from public.lessons l where l.status = 'draft' and not l.is_deleted)
  );
create policy lesson_sources_delete on public.lesson_sources for delete to authenticated
  using (
    (select private.is_active_member()) and (select private.is_admin())
    and lesson_id in (select l.id from public.lessons l where l.status = 'draft' and not l.is_deleted)
  );

-- files: admins read rows that are not deleted. Only the server writes (ADR-0003, ADR-0011).
create policy files_select on public.files for select to authenticated
  using ((select private.is_active_member()) and (select private.is_admin()) and not is_deleted);

-- courses: no lock. The second read branch is the soft-delete exception of lessons_select.
create policy courses_select on public.courses for select to authenticated
  using (
    (select private.is_active_member()) and (
      (not is_deleted and (status = 'published' or (select private.is_admin())))
      or ((select private.is_admin()) and deleted_at = now())
    )
  );
create policy courses_insert on public.courses for insert to authenticated
  with check ((select private.is_active_member()) and (select private.is_admin()) and not is_deleted);
create policy courses_update on public.courses for update to authenticated
  using ((select private.is_active_member()) and (select private.is_admin()) and not is_deleted)
  with check ((select private.is_active_member()) and (select private.is_admin()));

create policy lectures_select on public.lectures for select to authenticated
  using (
    (select private.is_active_member())
    and course_id in (select co.id from public.courses co where not co.is_deleted and (co.status = 'published' or (select private.is_admin())))
  );
create policy lectures_insert on public.lectures for insert to authenticated
  with check (
    (select private.is_active_member()) and (select private.is_admin())
    and course_id in (select co.id from public.courses co where not co.is_deleted)
  );
create policy lectures_update on public.lectures for update to authenticated
  using (
    (select private.is_active_member()) and (select private.is_admin())
    and course_id in (select co.id from public.courses co where not co.is_deleted)
  )
  with check (
    (select private.is_active_member()) and (select private.is_admin())
    and course_id in (select co.id from public.courses co where not co.is_deleted)
  );
create policy lectures_delete on public.lectures for delete to authenticated
  using (
    (select private.is_active_member()) and (select private.is_admin())
    and course_id in (select co.id from public.courses co where not co.is_deleted)
  );

-- A member sees a placement only of a published lesson that is not deleted (lecture_lessons notes).
create policy lecture_lessons_select on public.lecture_lessons for select to authenticated
  using (
    (select private.is_active_member())
    and course_id in (select co.id from public.courses co where not co.is_deleted and (co.status = 'published' or (select private.is_admin())))
    and ((select private.is_admin()) or lesson_id in (select l.id from public.lessons l where l.status = 'published' and not l.is_deleted))
  );
create policy lecture_lessons_insert on public.lecture_lessons for insert to authenticated
  with check (
    (select private.is_active_member()) and (select private.is_admin())
    and course_id in (select co.id from public.courses co where not co.is_deleted)
  );
create policy lecture_lessons_update on public.lecture_lessons for update to authenticated
  using (
    (select private.is_active_member()) and (select private.is_admin())
    and course_id in (select co.id from public.courses co where not co.is_deleted)
  )
  with check (
    (select private.is_active_member()) and (select private.is_admin())
    and course_id in (select co.id from public.courses co where not co.is_deleted)
  );
create policy lecture_lessons_delete on public.lecture_lessons for delete to authenticated
  using (
    (select private.is_active_member()) and (select private.is_admin())
    and course_id in (select co.id from public.courses co where not co.is_deleted)
  );

-- Learning records: profile self-read/server-write. No policy grants an admin more (ADR-0010 decision 11).
create policy question_attempts_select on public.question_attempts for select to authenticated
  using ((select private.is_active_member()) and member_id = (select auth.uid()));
create policy activity_progress_select on public.activity_progress for select to authenticated
  using ((select private.is_active_member()) and member_id = (select auth.uid()));

-- ---------------------------------------------------------------------------------------------
-- Storage: private buckets, no storage policy. The server signs every URL (ADR-0003, ADR-0015).
-- ---------------------------------------------------------------------------------------------

insert into storage.buckets (id, name, public) values
  ('lesson-videos', 'lesson-videos', false),
  ('lesson-sources', 'lesson-sources', false);
