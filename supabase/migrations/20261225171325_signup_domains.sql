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
