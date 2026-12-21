---
title: "public.files"
type: data-model
status: draft
created: 2026-12-21
updated: 2026-12-21
related: [README.md, lesson-activities.md, lesson-sources.md, ../../adr/0003-file-storage.md, ../../adr/0011-database-clients.md, ../../adr/0017-soft-delete.md, ../../adr/0014-no-worker-in-v0-1.md, ../../adr/0015-cloud-and-self-hosted.md, ../../features/lesson-media.md]
tags: [data-model, files, storage]
---

# `public.files`

One object in private storage. **Built.**

| Field | Type | Description |
| :---- | :--- | :---------- |
| `id` | `uuid` | Primary key. The storage path derives from it. |
| `purpose` | `text` | `text` + `CHECK`: `video`, `source_document`. |
| `filename` | `text` | The original name. Display only. |
| `media_type` | `text` | The media type that the server accepted. |
| `size_bytes` | `bigint` | The object size in bytes. |
| `status` | `text` | `text` + `CHECK`: `pending`, `verified`. Default `pending`. |
| `verified_at` | `timestamptz` | _Nullable._ When the server verified the object. |
| `is_deleted`, `deleted_at`, `deleted_by` | Multiple | Soft-delete trio. `deleted_by` is `NULL` for the cleanup job. |
| `created_at`, `created_by`, `updated_at` | Multiple | Audit fields. `created_by` is the admin who uploaded the file. The server sets it. |

## Constraints

- `filename` is 1 to 255 characters.
- `size_bytes` is greater than 0.
- `status` never returns from `verified` to `pending`.
- `verified_at` is set exactly when `status` is `verified`.

## CRUD permissions

| Operation | Who can access | Conditions |
| :--- | :--- | :--- |
| **Create** | Server | When the server signs an upload for an admin ([ADR-0011](../../adr/0011-database-clients.md)). |
| **Read** | Admin | Every row that is not deleted. |
| **Update** | Server | The server sets `verified` after it finds the object and checks its type and size. |
| **Delete** | Server | Soft delete only, by the cleanup job. No job runs in v0.1 ([ADR-0014](../../adr/0014-no-worker-in-v0-1.md)). |

## Notes

- The cleanup job removes the object of a deleted row. The row stays.
- A file is linked when a row of `lesson_activities` or `lesson_sources` references it. The table stores no link flag.
- The bucket and the object path derive from `purpose` and `id`. No column stores a path or a URL.
- A member never reads this table. The server signs each playback URL ([ADR-0003](../../adr/0003-file-storage.md)).
- Only one server module calls the Storage API ([ADR-0015](../../adr/0015-cloud-and-self-hosted.md)).
