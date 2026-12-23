---
title: "ADR-0015: Support Supabase Cloud and self-hosted Supabase equally"
type: adr
id: ADR-0015
template: decision-record
version: 1.4.0
status: accepted
deciders: [Lưu Trọng Hiếu]
created: 2026-12-21
updated: 2026-12-22
related: [README.md, 0001-nextjs-and-supabase.md, 0003-file-storage.md, 0010-member-rights.md]
tags: [deployment, self-hosting, supabase, storage, s3]
---

# ADR-0015: Support Supabase Cloud and self-hosted Supabase equally

## Status

**Accepted** by Lưu Trọng Hiếu on 2026-12-21.

[ADR-0028](0028-job-queue.md) refines decision 2: the worker creates the job queue's schema.

[ADR-0037](0037-one-image-and-database-command.md) settles the command that applies migrations.

## Context

[ADR-0001](0001-nextjs-and-supabase.md) lets each organization choose Supabase Cloud or self-hosted Supabase. It requires the same migrations on both. It does not say what else must match.

- Supabase Cloud offers features that the self-hosted stack lacks, such as branching and the Management API.
- Supabase documents migration pushes for Cloud projects only.
- Upload size limits differ. Supabase Free and the self-hosted default both stop at 50 MB.
- Some organizations keep files in Amazon S3.

## Decision drivers

1. An organization must be able to change its hosting choice without a different Onda.
2. Onda must not take on the operator's infrastructure work.
3. A storage change must not reach feature code.

## Options considered

| Option | Advantages | Disadvantages |
| --- | --- | --- |
| **Both targets equal, limited to the shared feature set** | One codebase and one test list | Onda cannot use a Cloud-only feature |
| Cloud first, self-hosted as best effort | Every Cloud feature is available | Self-hosted installations break without warning |
| Self-hosted only | One target to test | Small organizations must run the database stack |
| A storage interface with several providers now | S3 works directly | An abstraction with one user, before anyone needs it |

## Decision

We will treat Supabase Cloud and self-hosted Supabase as equal targets.

### Feature set

1. Onda uses only the Supabase features that the self-hosted Docker Compose stack ships.
2. Migrations create every database object that Onda needs. These include storage buckets and the Auth user trigger.
3. No step of a feature depends on the Supabase dashboard, the Management API or a Cloud-only add-on.
4. Environment variables hold every difference between installations.

### Operations

5. A release passes its release checks on a Cloud project and on a self-hosted stack.
6. Sizing, upgrades and backups belong to the operator. Onda states the Supabase versions it was tested with.
7. One environment variable sets the upload size limit. The default is 50 MB. A higher limit needs the operator to raise the Supabase limit too.

### Storage

8. Only one server module calls the Storage API.
9. Self-hosted Supabase Storage can keep its objects in S3. Onda needs no change for that.
10. A direct S3 adapter replaces that one module when an installation cannot use Supabase Storage.

## Consequences

### Easier

- An operator moves between hosting choices with a database and storage copy.
- A storage change touches one module.

### Harder

- Each release needs two test environments.
- Onda cannot adopt a Cloud-only feature, however useful.
- The operator must find the Supabase settings that Onda cannot set, such as SMTP and the global upload limit.

### Not decided

- The command an operator uses to apply migrations to a self-hosted database. The first release must prove one.
- Whether the self-hosted Studio supports every [operator task](../features/account-access.md). The first release must check each one.

## Confirmation

- The release checks pass on a Cloud project and on a self-hosted stack.
- A fresh database reaches a working installation through migrations and environment variables only.
- A lint rule rejects a Storage API call outside the storage module.

## Links

- [Supabase: self-hosting with Docker](https://supabase.com/docs/guides/self-hosting/docker)
- [Supabase: file limits](https://supabase.com/docs/guides/storage/uploads/file-limits)
