-- Member courses: every active member owns courses; an admin approves one for everyone and disables one. A member never
-- writes `status`, `audience` or `created_by`: the functions below do, and the service role writes every column.
-- Refusals: ON022 the caller has no right, ON023 the note is not 1 to 500 characters, ON030 the course is not there for
-- this caller in this state.

-- ---------------------------------------------------------------------------------------------
-- courses: columns and constraints
-- ---------------------------------------------------------------------------------------------

alter table public.courses
  alter column audience set default 'invited',
  add constraint courses_created_by_fk foreign key (created_by) references public.members (id),
  add column disabled_at timestamptz,
  add column disabled_by uuid references public.members (id),
  add column disable_note text,
  add column public_requested_at timestamptz,
  add column public_declined_at timestamptz,
  add column public_declined_by uuid references public.members (id),
  add column public_decline_note text,
  drop constraint courses_status_check,
  add constraint courses_status_check check (status in ('draft', 'published', 'unpublished', 'disabled')),
  add constraint courses_disable_together check (
    (status = 'disabled' and disabled_at is not null and disabled_by is not null
      and coalesce(char_length(disable_note) between 1 and 500, false))
    or (status <> 'disabled' and disabled_at is null and disabled_by is null and disable_note is null)
  ),
  add constraint courses_public_declined_together check (
    (public_declined_at is null and public_declined_by is null and public_decline_note is null)
    or (public_requested_at is not null and public_declined_at is not null and public_declined_by is not null
      and coalesce(char_length(public_decline_note) between 1 and 500, false))
  );

create index on public.courses (created_by);
create index on public.courses (disabled_by);
create index on public.courses (public_declined_by);

-- A row policy cannot compare old and new values. `current_user` is the client role only for a direct write, so the
-- functions and the service role pass.
create function private.course_owner_writes() returns trigger
language plpgsql set search_path = '' as $$
declare
  v_delete_columns constant text[] := array['is_deleted', 'deleted_at', 'deleted_by', 'updated_at', 'updated_by'];
begin
  if current_user = 'authenticated' and old.created_by is distinct from (select auth.uid())
    and (to_jsonb(new) - v_delete_columns) is distinct from (to_jsonb(old) - v_delete_columns) then
    raise exception using errcode = 'insufficient_privilege', message = 'only the owner changes a course';
  end if;
  return new;
end $$;

revoke all on function private.course_owner_writes() from public;

create trigger owner_writes before update on public.courses for each row execute function private.course_owner_writes();

-- ---------------------------------------------------------------------------------------------
-- Access helpers. Each runs as its owner, so a policy on one table never depends on the policy of another
-- (ADR-0040 decision 4).
-- ---------------------------------------------------------------------------------------------

create or replace function private.can_read_course(p_course uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select (select private.is_active_member()) and exists (
    select 1 from public.courses c
    where c.id = p_course and not c.is_deleted and (
      (select private.is_admin())
      or c.created_by = (select auth.uid())
      or (c.status = 'published' and (
        c.audience = 'everyone'
        or exists (select 1 from public.course_members cm where cm.course_id = c.id and cm.member_id = (select auth.uid()) and not cm.is_deleted)
      ))
    )
  )
$$;

create function private.owns_course(p_course uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select (select private.is_active_member()) and exists (
    select 1 from public.courses c where c.id = p_course and c.created_by = (select auth.uid()) and not c.is_deleted
  )
$$;

create function private.is_invited_to(p_course uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.courses c
    join public.course_members cm on cm.course_id = c.id and cm.member_id = (select auth.uid()) and not cm.is_deleted
    where c.id = p_course and c.audience = 'invited'
  )
$$;

create function private.member_is_active(p_member uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.members m where m.id = p_member and m.status = 'active' and not m.is_deleted)
$$;

revoke all on function private.owns_course(uuid), private.is_invited_to(uuid), private.member_is_active(uuid) from public;
grant execute on function private.owns_course(uuid), private.is_invited_to(uuid), private.member_is_active(uuid) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- Grants and policies
-- ---------------------------------------------------------------------------------------------

revoke insert (status), update (status) on table public.courses from authenticated;
grant update (cover_file_id) on table public.courses to authenticated;

drop policy courses_select on public.courses;
create policy courses_select on public.courses for select to authenticated
  using (
    (select private.is_active_member()) and (
      -- An admin and the owner read from the row's own columns: a function cannot see a row the same statement inserts.
      -- The last branch only lets the statement that soft-deletes a row see it.
      (not is_deleted and ((select private.is_admin()) or created_by = (select auth.uid()) or (select private.can_read_course(id))))
      or (((select private.is_admin()) or created_by = (select auth.uid())) and deleted_at = now())
    )
  );

drop policy courses_insert on public.courses;
create policy courses_insert on public.courses for insert to authenticated
  with check (
    (select private.is_active_member()) and created_by = (select auth.uid())
    and status = 'draft' and audience = 'invited' and not is_deleted
  );

drop policy courses_update on public.courses;
create policy courses_update on public.courses for update to authenticated
  using ((select private.is_active_member()) and not is_deleted and (created_by = (select auth.uid()) or (select private.is_admin())))
  with check ((select private.is_active_member()) and (created_by = (select auth.uid()) or (select private.is_admin())));

drop policy lectures_insert on public.lectures;
drop policy lectures_update on public.lectures;
drop policy lectures_delete on public.lectures;
create policy lectures_insert on public.lectures for insert to authenticated
  with check ((select private.is_active_member()) and (select private.owns_course(course_id)));
create policy lectures_update on public.lectures for update to authenticated
  using ((select private.is_active_member()) and (select private.owns_course(course_id)))
  with check ((select private.is_active_member()) and (select private.owns_course(course_id)));
create policy lectures_delete on public.lectures for delete to authenticated
  using ((select private.is_active_member()) and (select private.owns_course(course_id)));

drop policy lecture_lessons_select on public.lecture_lessons;
drop policy lecture_lessons_insert on public.lecture_lessons;
drop policy lecture_lessons_update on public.lecture_lessons;
drop policy lecture_lessons_delete on public.lecture_lessons;
create policy lecture_lessons_select on public.lecture_lessons for select to authenticated
  using (
    (select private.is_active_member())
    and (select private.can_read_course(course_id))
    and (
      (select private.is_admin())
      or (select private.owns_course(course_id))
      or lesson_id in (select l.id from public.lessons l where not l.is_deleted and l.status = 'published')
      or ((select private.is_invited_to(course_id))
        and lesson_id in (select l.id from public.lessons l where not l.is_deleted and l.status = 'shared'))
    )
  );
create policy lecture_lessons_insert on public.lecture_lessons for insert to authenticated
  with check (
    (select private.is_active_member())
    and (select private.owns_course(course_id))
    and lesson_id in (
      select l.id from public.lessons l
      where not l.is_deleted and (l.status = 'published' or (l.status = 'shared' and l.created_by = (select auth.uid())))
    )
  );
-- `lesson_id` has no update grant, so an update never brings in another lesson.
create policy lecture_lessons_update on public.lecture_lessons for update to authenticated
  using ((select private.is_active_member()) and (select private.owns_course(course_id)))
  with check ((select private.is_active_member()) and (select private.owns_course(course_id)));
create policy lecture_lessons_delete on public.lecture_lessons for delete to authenticated
  using ((select private.is_active_member()) and (select private.owns_course(course_id)));

drop policy course_members_select on public.course_members;
drop policy course_members_insert on public.course_members;
drop policy course_members_update on public.course_members;
-- The last branch only lets the statement that soft-deletes a row see it.
create policy course_members_select on public.course_members for select to authenticated
  using (
    (select private.is_active_member()) and (
      (not is_deleted and ((select private.is_admin()) or member_id = (select auth.uid()) or (select private.owns_course(course_id))))
      or ((select private.owns_course(course_id)) and deleted_at = now())
    )
  );
create policy course_members_insert on public.course_members for insert to authenticated
  with check (
    (select private.is_active_member()) and (select private.owns_course(course_id))
    and (select private.member_is_active(member_id)) and not is_deleted
  );
create policy course_members_update on public.course_members for update to authenticated
  using ((select private.is_active_member()) and (select private.owns_course(course_id)) and not is_deleted)
  with check ((select private.is_active_member()) and (select private.owns_course(course_id)));

-- ---------------------------------------------------------------------------------------------
-- Moves and reads. Each runs as its owner and reads the caller from the session, so a caller names no member.
-- ---------------------------------------------------------------------------------------------

create function public.publish_course(p_course uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not (select private.is_active_member()) then
    raise exception using errcode = 'ON022', message = 'the caller is not an active member';
  end if;
  update public.courses set status = 'published'
  where id = p_course and created_by = (select auth.uid()) and status in ('draft', 'unpublished') and not is_deleted;
  if not found then
    raise exception using errcode = 'ON030', message = 'no course of the caller to publish has this id';
  end if;
end $$;

create function public.unpublish_course(p_course uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not (select private.is_active_member()) then
    raise exception using errcode = 'ON022', message = 'the caller is not an active member';
  end if;
  update public.courses set status = 'unpublished'
  where id = p_course and created_by = (select auth.uid()) and status = 'published' and not is_deleted;
  if not found then
    raise exception using errcode = 'ON030', message = 'no published course of the caller has this id';
  end if;
end $$;

create function public.request_public_course(p_course uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not (select private.is_active_member()) then
    raise exception using errcode = 'ON022', message = 'the caller is not an active member';
  end if;
  update public.courses
  set public_requested_at = now(), public_declined_at = null, public_declined_by = null, public_decline_note = null
  where id = p_course and created_by = (select auth.uid()) and status = 'published' and audience = 'invited' and not is_deleted;
  if not found then
    raise exception using errcode = 'ON030', message = 'no published invited course of the caller has this id';
  end if;
end $$;

create function public.approve_public_course(p_course uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not (select private.is_admin()) then
    raise exception using errcode = 'ON022', message = 'the caller is not an admin';
  end if;
  update public.courses set audience = 'everyone'
  where id = p_course and status = 'published' and audience = 'invited' and not is_deleted
    and public_requested_at is not null and public_declined_at is null;
  if not found then
    raise exception using errcode = 'ON030', message = 'no waiting course has this id';
  end if;
end $$;

create function public.decline_public_course(p_course uuid, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_note text := btrim(coalesce(p_note, ''));
begin
  if not (select private.is_admin()) then
    raise exception using errcode = 'ON022', message = 'the caller is not an admin';
  end if;
  if char_length(v_note) not between 1 and 500 then
    raise exception using errcode = 'ON023', message = 'a decline note holds 1 to 500 characters';
  end if;
  update public.courses
  set public_declined_at = now(), public_declined_by = (select auth.uid()), public_decline_note = v_note
  where id = p_course and status = 'published' and audience = 'invited' and not is_deleted
    and public_requested_at is not null and public_declined_at is null;
  if not found then
    raise exception using errcode = 'ON030', message = 'no waiting course has this id';
  end if;
end $$;

create function public.courses_to_review()
returns table (id uuid, title text, owner_display_name text, public_requested_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (select private.is_admin()) then
    raise exception using errcode = 'ON022', message = 'the caller is not an admin';
  end if;
  return query
    select c.id, c.title, coalesce(nullif(btrim(m.display_name), ''), nullif(btrim(m.nickname), ''), ''), c.public_requested_at
    from public.courses c
    left join public.members m on m.id = c.created_by
    where c.public_requested_at is not null and c.public_declined_at is null
      and c.status = 'published' and c.audience = 'invited' and not c.is_deleted
    order by c.public_requested_at, c.id;
end $$;

create function public.disable_course(p_course uuid, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_note text := btrim(coalesce(p_note, ''));
begin
  if not (select private.is_admin()) then
    raise exception using errcode = 'ON022', message = 'the caller is not an admin';
  end if;
  if char_length(v_note) not between 1 and 500 then
    raise exception using errcode = 'ON023', message = 'a disable note holds 1 to 500 characters';
  end if;
  update public.courses
  set status = 'disabled', disabled_at = now(), disabled_by = (select auth.uid()), disable_note = v_note
  where id = p_course and status = 'published' and not is_deleted;
  if not found then
    raise exception using errcode = 'ON030', message = 'no published course has this id';
  end if;
end $$;

create function public.enable_course(p_course uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not (select private.is_admin()) then
    raise exception using errcode = 'ON022', message = 'the caller is not an admin';
  end if;
  update public.courses set status = 'published', disabled_at = null, disabled_by = null, disable_note = null
  where id = p_course and status = 'disabled' and not is_deleted;
  if not found then
    raise exception using errcode = 'ON030', message = 'no disabled course has this id';
  end if;
end $$;

create function public.join_course(p_course uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not (select private.is_active_member()) then
    raise exception using errcode = 'ON022', message = 'the caller is not an active member';
  end if;
  perform 1 from public.courses c where c.id = p_course and c.status = 'published' and not c.is_deleted;
  if not found then
    raise exception using errcode = 'ON030', message = 'no published course has this id';
  end if;
  insert into public.course_members (course_id, member_id) values (p_course, (select auth.uid()))
  on conflict (course_id, member_id) where not is_deleted do nothing;
end $$;

-- What a member sees of a course before joining it.
create function public.course_preview(p_course uuid)
returns table (title text, description text, owner_display_name text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (select private.is_active_member()) then
    raise exception using errcode = 'ON022', message = 'the caller is not an active member';
  end if;
  return query
    select c.title, c.description, coalesce(nullif(btrim(m.display_name), ''), nullif(btrim(m.nickname), ''), '')
    from public.courses c
    left join public.members m on m.id = c.created_by
    where c.id = p_course and c.status = 'published' and not c.is_deleted;
end $$;

revoke all on function public.publish_course(uuid), public.unpublish_course(uuid), public.request_public_course(uuid),
  public.approve_public_course(uuid), public.decline_public_course(uuid, text), public.courses_to_review(),
  public.disable_course(uuid, text), public.enable_course(uuid), public.join_course(uuid), public.course_preview(uuid)
  from public, anon, service_role;
grant execute on function public.publish_course(uuid), public.unpublish_course(uuid), public.request_public_course(uuid),
  public.approve_public_course(uuid), public.decline_public_course(uuid, text), public.courses_to_review(),
  public.disable_course(uuid, text), public.enable_course(uuid), public.join_course(uuid), public.course_preview(uuid)
  to authenticated;
