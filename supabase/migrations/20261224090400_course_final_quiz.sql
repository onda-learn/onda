-- An admin can leave a course without a final quiz.

alter table public.courses
  add column has_final_quiz boolean not null default true;

grant insert (has_final_quiz) on table public.courses to authenticated;
grant update (has_final_quiz) on table public.courses to authenticated;
