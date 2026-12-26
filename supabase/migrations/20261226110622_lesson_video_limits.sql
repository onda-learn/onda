-- A signed upload carries no limit of its own, and a member's tool can declare one size and send another.
update storage.buckets set file_size_limit = 524288000, allowed_mime_types = array['video/mp4'] where id = 'lesson-videos';
