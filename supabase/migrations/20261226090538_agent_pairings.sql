-- A tool asks to act for a member, and the member answers in the browser. No policy: only the server reads or writes.
create table public.agent_pairings (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  secret_hash text not null unique,
  status text not null default 'waiting'
    constraint agent_pairings_status_check check (status in ('waiting', 'confirmed', 'declined', 'used')),
  member_id uuid references public.members (id),
  wrong_entries jsonb not null default '{}',
  address_hash text not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint agent_pairings_member_answered check ((status = 'waiting') = (member_id is null))
);

alter table public.agent_pairings enable row level security;
alter table public.agent_pairings force row level security;
revoke all on table public.agent_pairings from public, anon, authenticated, service_role;
grant select, insert, update, delete on table public.agent_pairings to service_role;

-- Both limits and the insert are one step, so parallel requests cannot pass them.
create function public.start_agent_pairing(p_code text, p_secret_hash text, p_address_hash text) returns text
language plpgsql set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('public.agent_pairings', 0));
  -- A pairing means nothing after an hour, so only the last hour stays and every count below is the hour's.
  delete from public.agent_pairings p where p.created_at < now() - interval '1 hour';
  if (select count(*) from public.agent_pairings p where p.address_hash = p_address_hash) >= 20 then
    return 'address_full';
  end if;
  if (select count(*) from public.agent_pairings p) >= 200 then
    return 'full';
  end if;
  if exists (select 1 from public.agent_pairings p where p.code = p_code) then
    return 'taken';
  end if;
  insert into public.agent_pairings (code, secret_hash, address_hash, expires_at)
  values (p_code, p_secret_hash, p_address_hash, now() + interval '10 minutes');
  return 'ok';
end $$;

create function public.answer_agent_pairing(p_member uuid, p_code text, p_answer text) returns text
language plpgsql set search_path = '' as $$
declare
  pairing public.agent_pairings;
begin
  if not private.member_is_active(p_member) then
    return 'inactive';
  end if;
  -- The row lock makes the second of two confirmations see the first.
  select * into pairing from public.agent_pairings p where p.code = p_code for update;
  if not found then
    -- A wrong code names no pairing, so it counts on every code that waits.
    update public.agent_pairings p
    set wrong_entries = jsonb_set(p.wrong_entries, array[p_member::text],
          to_jsonb(coalesce((p.wrong_entries ->> p_member::text)::int, 0) + 1)),
        updated_at = now()
    where p.status = 'waiting' and p.expires_at > now();
    return 'refused';
  end if;
  -- The reply to a confirmation can be lost, so its own member may answer again.
  if pairing.status = 'confirmed' and pairing.member_id = p_member and pairing.expires_at > now() then
    if p_answer = 'confirm' then
      return 'confirmed';
    end if;
    if p_answer = 'decline' then
      update public.agent_pairings p set status = 'declined', updated_at = now() where p.id = pairing.id;
      return 'declined';
    end if;
  end if;
  if pairing.status <> 'waiting' or pairing.expires_at <= now()
    or coalesce((pairing.wrong_entries ->> p_member::text)::int, 0) >= 5 then
    return 'refused';
  end if;
  if p_answer = 'check' then
    return 'waiting';
  end if;
  update public.agent_pairings p
  set status = case p_answer when 'confirm' then 'confirmed' when 'decline' then 'declined' end,
      member_id = p_member,
      updated_at = now()
  where p.id = pairing.id;
  return case p_answer when 'confirm' then 'confirmed' else 'declined' end;
end $$;

-- The update both finds and spends a confirmed pairing, so its member is handed out once.
create function public.claim_agent_pairing(p_secret_hash text) returns table (status text, member_id uuid)
language plpgsql set search_path = '' as $$
begin
  return query
    update public.agent_pairings p set status = 'used', updated_at = now()
    where p.secret_hash = p_secret_hash and p.status = 'confirmed' and p.expires_at > now()
    returning 'confirmed'::text, p.member_id;
  if found then
    return;
  end if;
  return query
    select p.status, null::uuid from public.agent_pairings p
    where p.secret_hash = p_secret_hash and p.status in ('waiting', 'declined') and p.expires_at > now();
end $$;

-- Only the owner role may write a session row. A renewal (`p_first` false) moves an end and never gives a session
-- its first one, so a browser session keeps its life.
create function public.set_agent_session_end(p_session uuid, p_end timestamptz, p_first boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  update auth.sessions s set not_after = p_end where s.id = p_session and (p_first or s.not_after is not null);
  return found;
end $$;

revoke all on function
  public.start_agent_pairing(text, text, text), public.answer_agent_pairing(uuid, text, text),
  public.claim_agent_pairing(text), public.set_agent_session_end(uuid, timestamptz, boolean)
  from public, anon, authenticated, service_role;
grant execute on function
  public.start_agent_pairing(text, text, text), public.answer_agent_pairing(uuid, text, text),
  public.claim_agent_pairing(text), public.set_agent_session_end(uuid, timestamptz, boolean)
  to service_role;
grant execute on function private.member_is_active(uuid) to service_role;
