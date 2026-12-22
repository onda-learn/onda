-- The tidy-up's model call has no run (ADR-0027 decision 13, ADR-0021): its step belongs to a member instead.
alter table public.agent_run_steps
  alter column run_id drop not null,
  add column member_id uuid references public.members (id),
  add constraint agent_run_steps_run_or_member check ((run_id is null) = (member_id is not null)),
  add constraint agent_run_steps_member_step_is_call check (member_id is null or kind = 'model_call');

create index on public.agent_run_steps (member_id) where member_id is not null;
