---
title: "ADR-0003: Keep files in private buckets behind signed URLs"
type: adr
id: ADR-0003
template: decision-record
version: 1.4.0
status: accepted
deciders: [Lưu Trọng Hiếu]
created: 2026-12-20
updated: 2026-12-20
related: [README.md, 0001-nextjs-and-supabase.md, 0002-access-and-realtime.md, 0004-agent-runtime.md, 0014-no-worker-in-v0-1.md, 0017-soft-delete.md]
tags: [files, storage, video]
---

# ADR-0003: Keep files in private buckets behind signed URLs

## Status

**Accepted** by Lưu Trọng Hiếu on 2026-12-20.

[ADR-0014](0014-no-worker-in-v0-1.md) delays decision 5 until the worker ships. [ADR-0017](0017-soft-delete.md) makes that deletion a soft delete. v0.1 has no groups, so the first confirmation test reads "a member without the admin right".

## Context

Onda stores lesson videos, slide images and the organization's source documents. Some of these documents are confidential.

- Phones upload large videos over unstable connections.
- A person can abandon a draft after the upload finishes.
- [ADR-0001](0001-nextjs-and-supabase.md) selects Supabase Storage, on Supabase Cloud or on a self-hosted server.

## Decision drivers

1. A file must follow the same read rule as the record that owns it.
2. An upload must survive a lost connection.
3. Storage must not fill with files that nobody uses.

## Options considered

| Option | Advantages | Disadvantages |
| --- | --- | --- |
| **Private bucket, server signs each URL** | One access check, in the same place as other rules | Each view needs a server call |
| Private bucket with storage policies | The browser reads files directly | The read rule exists again in storage policies |
| Public bucket with long random names | Simple, and easy to cache | Anyone with the link can read the file |

## Decision

We will keep every file in a private bucket, and the server will sign each upload and download.

1. **One row per file.** A table row records the owner, type, size and state of each file.
2. **Reads.** The server checks that the caller can read the row. It then signs a short-lived URL.
3. **Uploads.** The server checks the role, type and size limit, then signs the upload. The browser sends the file to Supabase Storage. Large files use resumable uploads.
4. **Link after upload.** The server links a file to a lesson or document only after it finds the object and checks it again.
5. **Cleanup.** A worker job deletes unlinked files after a grace period. It uses the Storage API, because [a SQL delete leaves the object behind](https://supabase.com/docs/guides/storage/management/delete-objects).
6. **Video.** The first version plays the uploaded file as it is. It does not transcode.

## Consequences

### Easier

- Lesson media and confidential documents share one access rule.
- The app server never carries the bytes of a large upload.

### Harder

- Anyone who holds a signed URL can open the file until the URL expires.
- Signed URLs change, so browsers and CDNs cache files less often.
- A video in an unsupported format fails on some phones. The upload screen must state the accepted formats.

## Confirmation

- A test proves that a member outside the group cannot obtain a URL for its file.
- A test interrupts a large upload and resumes it.
- A test proves that the cleanup job keeps every linked file.

## Links

- [Supabase: resumable uploads](https://supabase.com/docs/guides/storage/uploads/resumable-uploads)
- [Supabase: storage permissions](https://supabase.com/docs/guides/storage/security/permissions)
