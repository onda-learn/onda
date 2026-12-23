-- ADR-0037 decision 11: the version report reads the newest recorded migration. Only the server (service role) may call it.

create function public.latest_migration_version() returns text
language sql stable security definer set search_path = '' as $$
  select max(version) from supabase_migrations.schema_migrations
$$;

revoke all on function public.latest_migration_version() from public, anon, authenticated;
grant execute on function public.latest_migration_version() to service_role;
