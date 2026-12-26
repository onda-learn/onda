-- The name a tool gives for its machine, so the member sees what they connect.
alter table public.agent_pairings
  add column device text
    constraint agent_pairings_device_check check (char_length(device) between 1 and 100);

-- Dropped, so no overload is left. The default keeps the app of the previous release working during an upgrade.
drop function public.start_agent_pairing(text, text, text);

-- Both limits and the insert are one step, so parallel requests cannot pass them.
create function public.start_agent_pairing(p_code text, p_secret_hash text, p_address_hash text, p_device text default null)
returns text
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
  insert into public.agent_pairings (code, secret_hash, address_hash, device, expires_at)
  values (p_code, p_secret_hash, p_address_hash, p_device, now() + interval '10 minutes');
  return 'ok';
end $$;

revoke all on function public.start_agent_pairing(text, text, text, text)
  from public, anon, authenticated, service_role;
grant execute on function public.start_agent_pairing(text, text, text, text) to service_role;
