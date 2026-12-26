-- Email domains that may sign up (ADR-0047). No policy: only the server reads it, and an empty table closes sign-up.
create table public.signup_domains (
  domain text primary key check (domain <> '' and domain = lower(domain) and domain !~ '[@[:space:]]'),
  created_at timestamptz not null default now()
);

alter table public.signup_domains enable row level security;
alter table public.signup_domains force row level security;
revoke all on table public.signup_domains from public, anon, authenticated, service_role;
grant select on table public.signup_domains to service_role;

-- Throttles sign-up, which needs no session: the time of each address's last accepted request (ADR-0047).
create table public.signup_requests (
  email text primary key,
  requested_at timestamptz not null default now()
);

alter table public.signup_requests enable row level security;
alter table public.signup_requests force row level security;
revoke all on table public.signup_requests from public, anon, authenticated, service_role;
grant select, insert, update on table public.signup_requests to service_role;

-- Checks both sign-up limits and records the request in one step, so parallel requests cannot pass them.
create function public.claim_signup_request(p_email text) returns text
language plpgsql set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('public.signup_requests', 0));
  -- The hourly cap bounds what a script can send and create.
  if (select count(*) from public.signup_requests r where r.requested_at >= now() - interval '1 hour') >= 120 then
    return 'full';
  end if;
  if exists (select 1 from public.signup_requests r where r.email = p_email and r.requested_at > now() - interval '60 seconds') then
    return 'wait';
  end if;
  insert into public.signup_requests (email) values (p_email)
  on conflict (email) do update set requested_at = now();
  return 'ok';
end $$;

revoke all on function public.claim_signup_request(text) from public, anon, authenticated, service_role;
grant execute on function public.claim_signup_request(text) to service_role;
