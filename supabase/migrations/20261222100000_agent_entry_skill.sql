-- A run can start with a skill that its entry point names. The function takes the skill's name as a last,
-- defaulted parameter and stores it on the run. The old signature goes: with both, a call that omits the new
-- parameter would match two functions, and PostgREST refuses an ambiguous call. The worker checks the name against
-- the agent's skill list, because any signed-in member can call this function with any value.

drop function public.start_agent_run(uuid, text, text, text, uuid, jsonb);

create function public.start_agent_run(
  p_message_id uuid, p_agent_key text, p_text text, p_definition_hash text, p_lesson_id uuid default null, p_context jsonb default null, p_entry_skill text default null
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
  if p_entry_skill is not null and (p_entry_skill = '' or char_length(p_entry_skill) > 64) then
    raise exception using errcode = 'ON003', message = 'a skill name holds 1 to 64 characters';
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

    insert into public.agent_runs (conversation_id, member_id, agent_key, definition_hash, entry_skill)
    values (v_conversation, v_member, p_agent_key, p_definition_hash, p_entry_skill)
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

revoke all on function public.start_agent_run(uuid, text, text, text, uuid, jsonb, text) from public, anon, service_role;
grant execute on function public.start_agent_run(uuid, text, text, text, uuid, jsonb, text) to authenticated;
