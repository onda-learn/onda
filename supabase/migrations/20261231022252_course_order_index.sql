-- Home reads published courses in this order, a few at a time, until it finds an unfinished lesson. With the index, Postgres
-- checks access only for the courses it returns. Without it, the sort checks every published course first.
create index courses_published_order on public.courses (published_at, title, id) where status = 'published';
