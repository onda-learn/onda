alter table public.courses
  add column is_featured boolean not null default false,
  add column cover_preset text check (cover_preset in (
    'palm', 'falls', 'beacon', 'sailboat',
    'camp', 'cabin', 'summit', 'backpack',
    'saturn', 'earth', 'mars', 'rocket'
  )),
  add constraint courses_one_cover check (cover_preset is null or cover_file_id is null);

grant insert (cover_preset), update (cover_preset, is_featured) on public.courses to authenticated;

-- RLS limits direct updates to owners and admins. Only admins may change the mark,
-- and the mark must not let them edit another owner's content.
create or replace function private.course_owner_writes() returns trigger
language plpgsql set search_path = '' as $$
declare
  admin_columns constant text[] := array['is_featured', 'is_deleted', 'deleted_at', 'deleted_by', 'updated_at', 'updated_by'];
begin
  if current_user <> 'authenticated' then
    return new;
  end if;
  if old.is_featured is distinct from new.is_featured and not private.is_admin() then
    raise insufficient_privilege using message = 'only an admin features a course';
  end if;
  if old.created_by is distinct from auth.uid()
    and (to_jsonb(new) - admin_columns) is distinct from (to_jsonb(old) - admin_columns) then
    raise insufficient_privilege using message = 'only the owner changes a course';
  end if;
  return new;
end $$;
