-- Slide images (ADR-0036, ADR-0003): a file purpose and a private bucket. The contract is docs/data-models/public/files.md.
-- Storage still holds no policy: the server signs every upload and every read, and only the server writes `files`.

alter table public.files
  drop constraint files_purpose_check,
  add constraint files_purpose_check check (purpose in ('video', 'source_document', 'slide_image'));

-- The limits repeat the server's check, so storage itself refuses a large or foreign object.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('slide-images', 'slide-images', false, 5242880, array['image/png', 'image/jpeg', 'image/webp']);

-- The daily limit counts one member's slide images by day.
create index files_slide_image_day on public.files (created_by, created_at) where purpose = 'slide_image';
