---
title: "public.files"
type: data-model
status: draft
created: 2026-12-21
updated: 2026-12-26
related: [README.md, lesson-activities.md, lesson-sources.md, ../../adr/0003-file-storage.md, ../../adr/0011-database-clients.md, ../../adr/0017-soft-delete.md, ../../adr/0014-no-worker-in-v0-1.md, ../../adr/0015-cloud-and-self-hosted.md, ../../features/lesson-media.md]
tags: [data-model, files, storage]
---

# `public.files`

One object in private storage. **Built.**

| Field | Type | Description |
| :---- | :--- | :---------- |
| `id` | `uuid` | Primary key. The storage path derives from it. |
| `purpose` | `text` | `text` + `CHECK`: `video`, `source_document`, `slide_image`, `course_cover`. |
| `filename` | `text` | The original name. Display only. |
| `media_type` | `text` | The media type that the server accepted. |
| `size_bytes` | `bigint` | The object size in bytes. |
| `status` | `text` | `text` + `CHECK`: `pending`, `verified`. Default `pending`. |
| `verified_at` | `timestamptz` | _Nullable._ When the server verified the object. |
| `is_deleted`, `deleted_at`, `deleted_by` | Multiple | Soft-delete trio. `deleted_by` is `NULL` for the cleanup job. |
| `created_at`, `created_by`, `updated_at` | Multiple | Audit fields. `created_by` is the member who uploaded the file or asked for the image. The server sets it. |

## Constraints

- `filename` is 1 to 255 characters.
- `size_bytes` is greater than 0.
- `status` never returns from `verified` to `pending`.
- `verified_at` is set exactly when `status` is `verified`.

## CRUD permissions

| Operation | Who can access | Conditions |
| :--- | :--- | :--- |
| **Create** | Server | When the server signs an upload, or stores a generated image ([ADR-0011](../../adr/0011-database-clients.md), [ADR-0036](../../adr/0036-image-model.md)). A `slide_image`, `video` or `course_cover` is created for any active member. |
| **Read** | Admin | Every row that is not deleted. |
| **Update** | Server | The server sets `verified` after it finds the object and checks its type and size. |
| **Delete** | Server | Soft delete only: a file that fails its check, or by the cleanup job. No job runs in v0.1 ([ADR-0014](../../adr/0014-no-worker-in-v0-1.md)). |

## Notes

- The cleanup job removes the object of a deleted row. The row stays.
- A file is linked when a row of `lesson_activities` or `lesson_sources` references it, or when a slide names it. The table stores no link flag.
- A `video` that a member's tool sends is an MP4 file of at most 500 MiB. The server reads its stored size and first bytes, not the whole object. A lesson takes it only from its `created_by`, or when it holds it already.
- A `slide_image` is a PNG, JPEG or WebP file of at most 5 MiB. The server signs its URL for a caller who may read a lesson whose slide names it.
- The bucket and the object path derive from `purpose` and `id`: `lesson-videos`, `lesson-sources`, `slide-images` and `course-covers`. The `slide-images` bucket also refuses an object over 5 MiB or of another type, and `lesson-videos` one over 500 MB or that is not declared as MP4. No column stores a path or a URL.
- A `course_cover` is a PNG, JPEG or WebP file of at most 5 MiB in the `course-covers` bucket, which refuses any other object. The course's owner sends it through their agent, or an operator adds it in Studio. The server signs its URL for a caller who may read a course that names it.
- A partial index on `created_by` and `created_at` serves the daily count of `slide_image` files. The counts of `video` and `course_cover` have no index.
- A member never reads this table. The server signs each playback URL ([ADR-0003](../../adr/0003-file-storage.md)). A `video` file gets a URL only when it is `verified`, not deleted, named by a Video activity that the caller may read, and has an object in `lesson-videos`. The URL lasts one hour.
- Only one server module calls the Storage API ([ADR-0015](../../adr/0015-cloud-and-self-hosted.md)).
