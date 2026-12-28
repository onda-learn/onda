-- ADR-0050: the one write that changes a part of a shared or published lesson. The contract is
-- docs/data-models/public/lessons.md. ON041: the count is not 1 to 20.

create function public.set_questions_shown(p_lesson uuid, p_count integer) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not (select private.is_active_member()) then
    raise exception using errcode = 'ON022', message = 'the caller is not an active member';
  end if;
  if p_count is null or p_count not between 1 and 20 then
    raise exception using errcode = 'ON041', message = 'a quiz asks 1 to 20 questions';
  end if;
  perform 1 from public.lessons l
  where l.id = p_lesson and l.created_by = (select auth.uid()) and l.status in ('shared', 'published') and not l.is_deleted
  for update;
  if not found then
    raise exception using errcode = 'ON020', message = 'no shared or published lesson of the caller has this id';
  end if;
  update public.lesson_activities set content = content || jsonb_build_object('questions_shown', p_count)
  where lesson_id = p_lesson and kind = 'quiz';
  update public.lessons set version = version + 1 where id = p_lesson;
end $$;

revoke all on function public.set_questions_shown(uuid, integer) from public, anon, service_role;
grant execute on function public.set_questions_shown(uuid, integer) to authenticated;
