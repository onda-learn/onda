-- Mây can speak first. start_agent_opener() starts a run that has no member message, in the member's conversation that
-- belongs to no lesson, when that conversation has messages and the last one is from an earlier local day. It returns the
-- run's id, or null when nothing is due. The server never decides this in the browser: the browser only asks.
--
-- The check and the insert happen under a lock on the conversation row, so two tabs that open at once start one run.
-- The reply is stored as an `assistant` message, so the next opening on the same day finds a message of today and starts
-- nothing: that is the "at most one a day" rule. The caller names the organization's time zone, as the other day rules do.

create function public.start_agent_opener(p_agent_key text, p_definition_hash text, p_time_zone text, p_entry_skill text)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_member uuid := (select auth.uid());
  v_conversation uuid;
  v_last timestamptz;
  v_run uuid;
begin
  if not (select private.is_active_member()) then
    raise exception using errcode = 'ON002', message = 'start_agent_opener is for active members only';
  end if;
  if p_entry_skill is null or p_entry_skill = '' or char_length(p_entry_skill) > 64 then
    raise exception using errcode = 'ON003', message = 'a skill name holds 1 to 64 characters';
  end if;
  if p_time_zone is null or not exists (select 1 from pg_catalog.pg_timezone_names n where n.name = p_time_zone) then
    raise exception using errcode = 'ON003', message = 'the time zone is not an IANA name';
  end if;

  select c.id into v_conversation from public.agent_conversations c
  where c.member_id = v_member and c.agent_key = p_agent_key and c.lesson_id is null
  for update;
  if not found then return null; end if;

  if exists (select 1 from public.agent_runs r where r.conversation_id = v_conversation and r.status in ('queued', 'running', 'waiting')) then
    return null;
  end if;

  select max(m.created_at) into v_last from public.agent_messages m where m.conversation_id = v_conversation;
  if v_last is null or (v_last at time zone p_time_zone)::date >= (now() at time zone p_time_zone)::date then
    return null;
  end if;

  insert into public.agent_runs (conversation_id, member_id, agent_key, definition_hash, entry_skill)
  values (v_conversation, v_member, p_agent_key, p_definition_hash, p_entry_skill)
  returning id into v_run;

  insert into pgboss.job (name, data, retry_limit, retry_delay, retry_backoff, retry_delay_max, expire_seconds, deletion_seconds, keep_until, policy, dead_letter, heartbeat_seconds)
  select q.name, jsonb_build_object('runId', v_run), q.retry_limit, q.retry_delay, q.retry_backoff, q.retry_delay_max, q.expire_seconds, q.deletion_seconds,
    now() + q.retention_seconds * interval '1 second', q.policy, q.dead_letter, q.heartbeat_seconds
  from pgboss.queue q where q.name = 'agent-run';
  if not found then
    raise exception using errcode = 'ON006', message = 'the agent-run queue does not exist; start the worker once';
  end if;

  return v_run;
end $$;

revoke all on function public.start_agent_opener(text, text, text, text) from public, anon, service_role;
grant execute on function public.start_agent_opener(text, text, text, text) to authenticated;
