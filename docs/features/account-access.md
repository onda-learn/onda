---
title: Account access
type: feature
status: draft
created: 2026-12-21
updated: 2026-12-21
related: [README.md, lesson-publication.md, ../adr/0002-access-and-realtime.md, ../workflows/invite-member.md, ../workflows/recover-account.md, ../workflows/change-member-access.md]
tags: [access, invitations, recovery]
---

# Account access

An installation operator manages accounts for one organization. Members use Onda to learn. Designated admins also prepare and publish lessons.

## Who can do what

| Person | Where | Actions |
| --- | --- | --- |
| Installation operator | Supabase Studio | Look up accounts, invite members, request recovery emails, suspend accounts and reactivate them |
| Member | Onda | Sign in and out, follow email links, set a password and open permitted published lessons |
| Onda admin | Onda | Create drafts, preview them and [publish lessons](lesson-publication.md) |

Training staff can publish without access to Studio. An invitation alone grants no publishing rights. Onda checks [content access](../adr/0002-access-and-realtime.md) independently of sign-in.

## Account changes

The pilot assumes email and password sign-in with public signup disabled. [Invitation](../workflows/invite-member.md) and [recovery](../workflows/recover-account.md) links return to Onda. An invalid link directs the member to the operator for a fresh email. Recovery preserves the account’s existing permissions.

A [suspended member](../workflows/change-member-access.md) loses access. The team still needs to decide how quickly existing sessions and live updates must end. The operator grants the first admin permission during setup. The exact grant and revocation process also remains open.

The pilot has no member directory, group management or separate publisher role.
