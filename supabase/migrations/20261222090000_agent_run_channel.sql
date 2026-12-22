-- Who may join a run's Broadcast channel: the active member who owns the run (ADR-0002 decision 4).
-- The rule repeats the read rule of public.agent_runs. No insert policy exists, so no browser sends:
-- the worker sends through realtime.send, with a role that bypasses row-level security.
create policy agent_run_channel_receive on realtime.messages for select to authenticated
  using (
    extension = 'broadcast'
    and (select private.is_active_member())
    and exists (
      select 1 from public.agent_runs r
      where r.member_id = (select auth.uid())
        and r.id = (select case when (select realtime.topic()) ~ '^agent-run:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then substr((select realtime.topic()), 11)::uuid end)
    )
  );
