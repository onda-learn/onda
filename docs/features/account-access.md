---
title: Account access
type: feature
status: draft
created: 2026-12-21
updated: 2026-12-21
related: [README.md, ../workflows/change-admin-access.md, lesson-publication.md, ../adr/0002-access-and-realtime.md, ../workflows/invite-member.md, ../workflows/recover-account.md, ../workflows/change-member-access.md]
tags: [access, invitations, recovery]
---

# Account access

An installation operator manages accounts for one organization. Members use Onda to learn. Designated admins also prepare and publish lessons.

## Who can do what

| Person | Where | Actions |
| --- | --- | --- |
| Installation operator | Supabase Studio | Look up accounts, invite members, request recovery emails, suspend or reactivate accounts and manage Onda admin rights |
| Member | Onda | Sign in and out, follow email links, set a password and open permitted published lessons |
| Onda admin | Onda | Create drafts, preview them and [publish lessons](lesson-publication.md) |

Training staff can publish without access to Studio. An invitation alone grants no publishing rights. Onda checks [content access](../adr/0002-access-and-realtime.md) independently of sign-in.

## Account changes

The pilot assumes email and password sign-in with public signup disabled. [Invitation](../workflows/invite-member.md) and [recovery](../workflows/recover-account.md) links return to Onda. An invalid link directs the member to the operator for a fresh email. Recovery preserves the account’s existing permissions.

The operator grants the first admin access during setup. The operator [grants and revokes admin rights](../workflows/change-admin-access.md) manually in Supabase Studio. Removing those rights leaves the member free to learn. [Suspending the account](../workflows/change-member-access.md) blocks all member access.

The server denies the revoked access at the next permission check, even in an existing session. An open session never needs to expire first. [Existing realtime subscriptions](../adr/0002-access-and-realtime.md) and [issued playback links](lesson-media.md) can remain valid until their next check or expiry.

## Removing a member

The operator can remove a member who has left. Removal blocks all access. Onda keeps the row and the member's learning records. Suspension is the reversible choice.

## Names

Each member has a display name. The member enters it when they first set a password. A member can also choose a nickname. A member edits both, and cannot change their own status or admin rights.

The pilot has no member directory, group management or separate publisher role.
