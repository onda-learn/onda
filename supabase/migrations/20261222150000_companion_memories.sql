-- Mây's memories of a member (E10). The contract is docs/data-models/public/companion-memories.md; ADR-0027.

create table public.companion_memories (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members (id),
  body text not null constraint companion_memories_body_length check (char_length(body) between 1 and 300),
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint companion_memories_deleted_agreement check (is_deleted = (deleted_at is not null))
);

-- Also serves the 40-row count.
create index on public.companion_memories (member_id) where not is_deleted;

create trigger stamp_row before insert or update on public.companion_memories for each row execute function private.stamp_row();

-- At most 40 live memories per member (E10-REQ-15). The member's lock makes concurrent writes count one at a time.
create function private.limit_companion_memories() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not new.is_deleted and (tg_op = 'INSERT' or old.is_deleted) then
    perform pg_advisory_xact_lock(hashtextextended(new.member_id::text, 0));
    if (select count(*) from public.companion_memories m where m.member_id = new.member_id and not m.is_deleted) >= 40 then
      raise exception using
        errcode = 'check_violation',
        constraint = 'companion_memories_live_limit',
        message = 'a member keeps at most 40 memories';
    end if;
  end if;
  return new;
end $$;

revoke all on function private.limit_companion_memories() from public;
create trigger limit_companion_memories before insert or update on public.companion_memories for each row execute function private.limit_companion_memories();

-- Profile self-read/self-write. A memory is never hard-deleted.
revoke all on table public.companion_memories from public, anon, authenticated, service_role;
grant select on table public.companion_memories to authenticated;
grant insert (id, member_id, body) on table public.companion_memories to authenticated;
grant update (body, is_deleted, deleted_at, deleted_by) on table public.companion_memories to authenticated;
grant select, insert, update on table public.companion_memories to service_role;

alter table public.companion_memories enable row level security;
alter table public.companion_memories force row level security;

-- The second branch lets the statement that soft-deletes a row see it, which Postgres requires of an UPDATE:
-- deleted_at equals now() within the deleting transaction alone.
create policy companion_memories_select on public.companion_memories for select to authenticated
  using (
    (select private.is_active_member()) and member_id = (select auth.uid())
    and (not is_deleted or deleted_at = now())
  );
create policy companion_memories_insert on public.companion_memories for insert to authenticated
  with check ((select private.is_active_member()) and member_id = (select auth.uid()) and not is_deleted);
create policy companion_memories_update on public.companion_memories for update to authenticated
  using ((select private.is_active_member()) and member_id = (select auth.uid()) and not is_deleted)
  with check ((select private.is_active_member()) and member_id = (select auth.uid()));
