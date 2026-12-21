-- A course picks the artwork of its map. The theme changes no order and no progress.

alter table public.courses
  add column theme text not null default 'space'
  constraint courses_theme_check check (theme in ('islands', 'mountains', 'space'));

grant insert (theme) on table public.courses to authenticated;
grant update (theme) on table public.courses to authenticated;
