-- Agent conversations, messages, runs and steps, plus the start and the stop of a run. The contract
-- is docs/data-models/public/agent-*.md; the reasons are ADR-0006 (runs), ADR-0010 (member rights)
-- and ADR-0011 (one Postgres function per atomic write).

create table public.agent_conversations (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members (id),
  agent_key text not null,
  lesson_id uuid references public.lessons (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- One thread per member, agent and lesson; NULL counts as one lesson, so a lesson-less thread is unique too.
  constraint agent_conversations_thread_unique unique nulls not distinct (member_id, agent_key, lesson_id),
  constraint agent_conversations_owner unique (id, member_id)
);

create table public.agent_runs (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null,
  member_id uuid not null references public.members (id),
  agent_key text not null,
  definition_hash text not null,
  entry_skill text,
  status text not null default 'queued' constraint agent_runs_status_check check (status in ('queued', 'running', 'waiting', 'completed', 'failed', 'cancelled')),
  error_code text,
  is_flagged boolean not null default false,
  cancel_requested_at timestamptz,
  heartbeat_at timestamptz,
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint agent_runs_conversation_fk foreign key (conversation_id, member_id) references public.agent_conversations (id, member_id),
  constraint agent_runs_finished_when_final check ((finished_at is not null) = (status in ('completed', 'failed', 'cancelled'))),
  constraint agent_runs_error_when_failed check ((error_code is not null) = (status = 'failed'))
);

create unique index agent_runs_one_active on public.agent_runs (conversation_id) where status in ('queued', 'running', 'waiting');

create table public.agent_messages (
  id uuid primary key, -- supplied by the browser for a member's message, so a retry stores nothing
  conversation_id uuid not null,
  member_id uuid not null references public.members (id),
  run_id uuid not null references public.agent_runs (id),
  role text not null constraint agent_messages_role_check check (role in ('user', 'assistant', 'tool')),
  content jsonb not null constraint agent_messages_content_array check (jsonb_typeof(content) = 'array' and octet_length(content::text) <= 65536),
  context jsonb constraint agent_messages_context_object check (jsonb_typeof(context) = 'object' and octet_length(context::text) <= 1024),
  seq bigint generated always as identity,
  created_at timestamptz not null default now(),
  constraint agent_messages_seq_unique unique (seq),
  constraint agent_messages_conversation_fk foreign key (conversation_id, member_id) references public.agent_conversations (id, member_id),
  constraint agent_messages_context_on_user check (context is null or role = 'user')
);

create table public.agent_run_steps (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.agent_runs (id),
  position integer not null constraint agent_run_steps_position_positive check (position >= 1),
  kind text not null constraint agent_run_steps_kind_check check (kind in ('model_call', 'tool_call', 'skill_load', 'term_check')),
  key text,
  effect_key text,
  model_class text,
  model text,
  input_tokens integer,
  output_tokens integer,
  cached_input_tokens integer,
  content_hash text,
  verdict text constraint agent_run_steps_verdict_check check (verdict in ('clean', 'flagged')),
  topic text,
  error_code text,
  started_at timestamptz not null,
  first_token_at timestamptz,
  ended_at timestamptz not null,
  created_at timestamptz not null default now(),
  constraint agent_run_steps_position_unique unique (run_id, position),
  constraint agent_run_steps_effect_unique unique (effect_key),
  constraint agent_run_steps_model_when_call check ((kind = 'model_call') = (model_class is not null and model is not null) and (model_class is null) = (model is null)),
  constraint agent_run_steps_key_when_named check ((kind in ('tool_call', 'skill_load')) = (key is not null)),
  constraint agent_run_steps_hash_when_skill check ((kind = 'skill_load') = (content_hash is not null)),
  constraint agent_run_steps_topic_when_flagged check ((verdict is not distinct from 'flagged') = (topic is not null))
);

-- Foreign keys that no unique constraint already leads.
create index on public.agent_conversations (lesson_id);
create index on public.agent_runs (conversation_id, member_id);
create index on public.agent_runs (member_id);
create index on public.agent_messages (conversation_id, seq);
create index on public.agent_messages (conversation_id, member_id);
create index on public.agent_messages (member_id);
create index on public.agent_messages (run_id);

create trigger stamp_row before insert or update on public.agent_conversations for each row execute function private.stamp_row();
create trigger stamp_row before insert or update on public.agent_runs for each row execute function private.stamp_row();

-- ---------------------------------------------------------------------------------------------
-- Grants and row-level security. The server writes; a member reads their own rows, and no API role
-- reads a step. No admin reads any of the four tables (ADR-0006, ADR-0010 decision 11).
-- ---------------------------------------------------------------------------------------------

revoke all on table public.agent_conversations, public.agent_messages, public.agent_runs, public.agent_run_steps from public, anon, authenticated, service_role;

grant select, insert, update on table public.agent_conversations, public.agent_runs to service_role;
grant select, insert on table public.agent_messages, public.agent_run_steps to service_role;
grant select on table public.agent_conversations, public.agent_messages, public.agent_runs to authenticated;

alter table public.agent_conversations enable row level security;
alter table public.agent_conversations force row level security;
alter table public.agent_messages enable row level security;
alter table public.agent_messages force row level security;
alter table public.agent_runs enable row level security;
alter table public.agent_runs force row level security;
-- Enabled with no policy: no API role reads a step.
alter table public.agent_run_steps enable row level security;
alter table public.agent_run_steps force row level security;

create policy agent_conversations_select on public.agent_conversations for select to authenticated
  using ((select private.is_active_member()) and member_id = (select auth.uid()));
create policy agent_messages_select on public.agent_messages for select to authenticated
  using ((select private.is_active_member()) and member_id = (select auth.uid()));
create policy agent_runs_select on public.agent_runs for select to authenticated
  using ((select private.is_active_member()) and member_id = (select auth.uid()));

-- ---------------------------------------------------------------------------------------------
-- Start and stop. Each runs with its owner's rights and checks the caller in its own body
-- (ADR-0011 decisions 14 to 16). The member id is always auth.uid().
-- ---------------------------------------------------------------------------------------------

-- Stores the message, the conversation when it is new, the run and the run's job in one
-- transaction, and returns the run id. A repeat of a stored message id stores nothing and returns
-- that message's run. The job goes straight into pg-boss's table: the web server holds no direct
-- Postgres connection (ADR-0011 decision 18), and the worker has created the queue by then.
create function public.start_agent_run(
  p_message_id uuid, p_agent_key text, p_text text, p_definition_hash text, p_lesson_id uuid default null, p_context jsonb default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_member uuid := (select auth.uid());
  v_conversation uuid;
  v_run uuid;
begin
  if not (select private.is_active_member()) then
    raise exception using errcode = 'ON002', message = 'start_agent_run is for active members only';
  end if;
  if p_text is null or btrim(p_text) = '' or char_length(p_text) > 4000 then
    raise exception using errcode = 'ON003', message = 'a message holds 1 to 4000 characters';
  end if;

  select m.run_id into v_run from public.agent_messages m where m.id = p_message_id and m.member_id = v_member;
  if found then return v_run; end if;

  if p_lesson_id is not null and not exists (
    select 1 from public.lessons l
    where l.id = p_lesson_id and not l.is_deleted and (l.status = 'published' or (select private.is_admin()))
  ) then
    raise exception using errcode = 'ON004', message = 'the lesson cannot be read';
  end if;

  begin
    insert into public.agent_conversations (member_id, agent_key, lesson_id) values (v_member, p_agent_key, p_lesson_id)
    on conflict on constraint agent_conversations_thread_unique do update set agent_key = excluded.agent_key
    returning id into v_conversation;

    if exists (select 1 from public.agent_runs r where r.conversation_id = v_conversation and r.status in ('queued', 'running', 'waiting')) then
      raise exception using errcode = 'ON005', message = 'the conversation has an active run';
    end if;

    insert into public.agent_runs (conversation_id, member_id, agent_key, definition_hash)
    values (v_conversation, v_member, p_agent_key, p_definition_hash)
    returning id into v_run;

    insert into public.agent_messages (id, conversation_id, member_id, run_id, role, content, context)
    values (p_message_id, v_conversation, v_member, v_run, 'user', jsonb_build_array(jsonb_build_object('type', 'text', 'text', p_text)), p_context);

    insert into pgboss.job (name, data, retry_limit, retry_delay, retry_backoff, retry_delay_max, expire_seconds, deletion_seconds, keep_until, policy, dead_letter, heartbeat_seconds)
    select q.name, jsonb_build_object('runId', v_run), q.retry_limit, q.retry_delay, q.retry_backoff, q.retry_delay_max, q.expire_seconds, q.deletion_seconds,
      now() + q.retention_seconds * interval '1 second', q.policy, q.dead_letter, q.heartbeat_seconds
    from pgboss.queue q where q.name = 'agent-run';
    if not found then
      raise exception using errcode = 'ON006', message = 'the agent-run queue does not exist; start the worker once';
    end if;
  exception when unique_violation then
    -- Two submissions of one message raced: the other one won. Its run is the answer.
    select m.run_id into v_run from public.agent_messages m where m.id = p_message_id and m.member_id = v_member;
    if found then return v_run; end if;
    raise exception using errcode = 'ON005', message = 'the conversation has an active run';
  end;

  return v_run;
end $$;

-- Asks the worker to stop the member's own run. A run that has ended stays as it is.
create function public.request_agent_run_stop(p_run_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_member uuid := (select auth.uid());
begin
  if not (select private.is_active_member()) then
    raise exception using errcode = 'ON002', message = 'request_agent_run_stop is for active members only';
  end if;
  if not exists (select 1 from public.agent_runs r where r.id = p_run_id and r.member_id = v_member) then
    raise exception using errcode = 'ON007', message = 'no such run';
  end if;
  update public.agent_runs r set cancel_requested_at = coalesce(r.cancel_requested_at, now())
  where r.id = p_run_id and r.member_id = v_member and r.status in ('queued', 'running', 'waiting');
end $$;

revoke all on function public.start_agent_run(uuid, text, text, text, uuid, jsonb) from public, anon, service_role;
revoke all on function public.request_agent_run_stop(uuid) from public, anon, service_role;
grant execute on function public.start_agent_run(uuid, text, text, text, uuid, jsonb) to authenticated;
grant execute on function public.request_agent_run_stop(uuid) to authenticated;
