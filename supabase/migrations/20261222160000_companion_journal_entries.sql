-- Mây's journal: one short account of one member's conversations on one day (E10). The contract is
-- docs/data-models/public/companion-journal-entries.md; ADR-0027.

create table public.companion_journal_entries (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members (id),
  day date not null,
  title text not null constraint companion_journal_entries_title_length check (char_length(title) between 1 and 80),
  body text not null constraint companion_journal_entries_body_length check (char_length(body) between 1 and 600),
  read_through_seq bigint not null,
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint companion_journal_entries_deleted_agreement check (is_deleted = (deleted_at is not null)),
  constraint companion_journal_entries_day_unique unique (member_id, day)
);

create trigger stamp_row before insert or update on public.companion_journal_entries for each row execute function private.stamp_row();

-- Profile self-read/self-write. An entry is never hard-deleted.
revoke all on table public.companion_journal_entries from public, anon, authenticated, service_role;
grant select on table public.companion_journal_entries to authenticated;
grant insert (id, member_id, day, title, body, read_through_seq, is_deleted, deleted_at, deleted_by) on table public.companion_journal_entries to authenticated;
grant update (title, body, read_through_seq, is_deleted, deleted_at, deleted_by) on table public.companion_journal_entries to authenticated;
grant select, insert, update on table public.companion_journal_entries to service_role;

alter table public.companion_journal_entries enable row level security;
alter table public.companion_journal_entries force row level security;

-- Unlike companion_memories, the member's read returns a deleted row too: the tidy-up finds where it stopped from it.
create policy companion_journal_entries_select on public.companion_journal_entries for select to authenticated
  using ((select private.is_active_member()) and member_id = (select auth.uid()));
create policy companion_journal_entries_insert on public.companion_journal_entries for insert to authenticated
  with check ((select private.is_active_member()) and member_id = (select auth.uid()));
create policy companion_journal_entries_update on public.companion_journal_entries for update to authenticated
  using ((select private.is_active_member()) and member_id = (select auth.uid()))
  with check ((select private.is_active_member()) and member_id = (select auth.uid()));
