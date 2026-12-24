---
title: Account access
type: feature
status: draft
created: 2026-12-21
updated: 2026-12-22
description: "Who can sign in, join by invitation and recover an account, and what an operator, an admin and a member may each do."
audience: [learner, admin, operator]
shipped: true
related: [README.md, ../workflows/change-admin-access.md, lesson-publication.md, ../adr/0002-access-and-realtime.md, ../workflows/invite-member.md, ../workflows/sign-in-with-code.md, ../workflows/recover-account.md, ../workflows/change-member-access.md, ../workflows/remove-member.md, ../adr/0017-soft-delete.md]
tags: [access, invitations, recovery]
---

# Account access

An installation operator manages accounts for one organization. Members use Onda to learn. Designated admins also prepare and publish lessons.

## Who can do what

| Person | Where | Actions |
| --- | --- | --- |
| Installation operator | Supabase Studio | Look up accounts, invite members, request recovery emails, suspend or reactivate accounts, remove members and manage Onda admin rights |
| Member | Onda | Sign in and out, follow email links, set a password or enter a sign-in code, and open permitted published lessons |
| Onda admin | Onda | Create drafts, preview them and [publish lessons](lesson-publication.md) |

Training staff can publish without access to Studio. An invitation alone grants no publishing rights. Onda checks [content access](../adr/0002-access-and-realtime.md) independently of sign-in.

## Account changes

The pilot assumes email and password sign-in with public signup disabled. [Invitation](../workflows/invite-member.md) and [recovery](../workflows/recover-account.md) links return to Onda. An invalid, used or expired link directs the member to the operator for a fresh email and starts no session. On first sign-in a member sets up their profile on one screen: a display name of 1 to 80 characters, an optional nickname and an optional avatar. An installation that signs in with passwords asks for the first password there too. With an AI model configured, the home page that follows opens [Mây's first meeting](companion.md#the-first-meeting). A new password must differ from the current one. A validation error shows beside its field. Recovery asks for a new password only and preserves the account’s existing permissions. **Built.**

## Sign-in method

Each installation uses one sign-in method: a password, or a [code sent by email](../workflows/sign-in-with-code.md). The operator chooses it with the `ONDA_SIGN_IN` setting. Password is the default. The two are never offered together. **Built.**

With codes, a member enters their email, then the 8-digit code from the email. Public signup stays disabled, so only an existing account receives a code. Onda shows the same screen and messages for an unknown email. A wrong, used or expired code gets one message, and the member can ask for a new code.

With codes, no member has a password. The first sign-in screen has no password field. A member who cannot sign in needs no recovery email, only access to their mailbox.

## Planned: changing and removing access

The operator grants the first admin access during setup. The operator [grants and revokes admin rights](../workflows/change-admin-access.md) manually in Supabase Studio. Removing those rights leaves the member free to learn. [Suspending the account](../workflows/change-member-access.md) blocks all member access.

The server denies the revoked access at the next permission check, even in an existing session. An open session never needs to expire first. [Issued playback links](lesson-media.md) can remain valid until they expire.

### Removing a member

The operator can [remove a member](../workflows/remove-member.md) who has left. Removal blocks all access. Onda keeps the row and the member's learning records. Suspension is the reversible choice.

## Names

A member can change their interface language in Onda at any time. The profile opens the Language screen, and Done returns to the profile. The screen opened any other way leads home on Done. **Built.**

Each member has a display name. The member enters it on first sign-in. A member can also choose a nickname. A member edits both, and cannot change their own status or admin rights.

## Avatar

A member picks one of eight ocean portraits on their profile: octopus, turtle, seal, pufferfish, shark, jellyfish, penguin and otter. Each has a localized label. Onda saves the choice on the member's own row as soon as they pick it, and they can change it at any time. A member can also pick one on first sign-in. **Built.**

Until a member picks one, Onda shows a neutral circle with the first letter of their display name. Onda never picks for them and never requires a choice. The avatar shows on the profile, on My Ocean and in the greeting on the home page. The pilot has no avatar upload, and other members never see it. The mascot Mây stays distinct from member avatars. The "saved" notice sits beside the avatar and never moves a tile or a control.

The profile also links to the privacy page at `/privacy`, which says who can see a member's progress and My Ocean ([progress](learning-progress.md)). **Built.**

The picker is one radio group. Arrow keys move the selection, each option names its animal, the selected option shows a check mark besides its outline, and every target is at least 44 px. The database accepts only the eight identifiers or no value. See [`public.members`](../data-models/public/members.md).

The pilot has no member directory, group management or separate publisher role.
