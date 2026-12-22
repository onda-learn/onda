-- The first meeting with Mây. start_first_meeting() starts a run that has no member message, in a conversation that it
-- creates: the member's conversation outside lessons. It returns the run's id, or null when the meeting is not due.
--
-- "For the first time" is the missing conversation: the insert is the claim. The unique key (member, agent, lesson) holds one
-- row, so two tabs that open at once get one run, and a member who skipped, or whose greeting failed, finds the row and gets
-- nothing. A member who already finished an activity is not new to Onda, and no conversation is created for them.

create function public.start_first_meeting(p_agent_key text, p_definition_hash text, p_entry_skill text)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_member uuid := (select auth.uid());
  v_conversation uuid;
  v_run uuid;
begin
  if not (select private.is_active_member()) then
    raise exception using errcode = 'ON002', message = 'start_first_meeting is for active members only';
  end if;
  if p_entry_skill is null or p_entry_skill = '' or char_length(p_entry_skill) > 64 then
    raise exception using errcode = 'ON003', message = 'a skill name holds 1 to 64 characters';
  end if;

  if exists (select 1 from public.activity_progress p where p.member_id = v_member) then return null; end if;

  insert into public.agent_conversations (member_id, agent_key, lesson_id)
  values (v_member, p_agent_key, null)
  on conflict on constraint agent_conversations_thread_unique do nothing
  returning id into v_conversation;
  if v_conversation is null then return null; end if;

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

revoke all on function public.start_first_meeting(text, text, text) from public, anon, service_role;
grant execute on function public.start_first_meeting(text, text, text) to authenticated;
