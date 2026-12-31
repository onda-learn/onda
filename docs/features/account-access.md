---
title: Account access
type: feature
status: draft
created: 2026-12-21
updated: 2027-01-01
description: "Who can sign in, sign up with a company email, join by invitation or recover an account, and what an operator, an admin and a member may do."
audience: [learner, admin, operator]
shipped: true
related: [README.md, ../workflows/change-admin-access.md, lesson-publication.md, ../adr/0002-access-and-realtime.md, ../workflows/invite-member.md, ../workflows/sign-in-with-code.md, ../workflows/sign-up-with-company-email.md, ../workflows/recover-account.md, ../workflows/change-member-access.md, ../workflows/remove-member.md, ../adr/0017-soft-delete.md]
tags: [access, invitations, recovery]
---

# Account access

An installation operator manages accounts for one organization. Members use Onda to learn, to share lessons and to build courses. Admins also review lessons and courses.

## Who can do what

| Person | May do |
| --- | --- |
| Installation operator | Look up accounts, invite members, request recovery emails, suspend or reactivate accounts, remove members and manage admin rights |
| Person with a company email | [Sign up](#sign-up-by-company-email) |
| Member | Sign in and out, set a password or enter a sign-in code, open the lessons they have access to, [prepare a draft](lesson-preparation.md), [share it](lesson-publication.md#sharing-a-lesson), and [build a course](courses.md#who-manages-a-course) |
| Admin | Everything a member may do, [review shared lessons](lesson-publication.md#review), publish their own lessons, [manage any course](courses.md#who-manages-a-course), [open a course to everyone](courses.md#opening-a-course-to-everyone) and [disable a course](courses.md#disabling-a-course) |

- [Who can see a draft](lesson-publication.md#who-can-see-a-draft) does not depend on admin rights. Neither does [who can change it](lesson-publication.md#drafts).
- The owner or an admin [manages a course](courses.md#who-manages-a-course).
- An admin publishes without operator access.
- An invitation alone grants no admin rights.
- Onda checks [content access](../adr/0002-access-and-realtime.md) independently of sign-in.

## Account changes

**Built.** An account starts with an invitation from the operator or with [sign-up by company email](#sign-up-by-company-email). Onda has no sign-up open to every email.

- [Invitation](../workflows/invite-member.md) and [recovery](../workflows/recover-account.md) links return to Onda.
- An invalid, used or expired link starts no session. It directs the member to the operator for a fresh email. While sign-up is open, it also offers sign-up.
- On first sign-in a member enters a display name of 1 to 80 characters. A nickname and an avatar are optional.
- An installation that signs in with passwords also asks for the first password.
- A member types a new password twice. Onda refuses two different entries.
- With an AI model configured, the first home page opens [Mây's first meeting](companion.md#the-first-meeting).
- A new password must differ from the current one.
- Recovery asks for a new password only. The account keeps its existing permissions.

## Sign-in method

**Built.** Each installation uses one sign-in method: a password, or a [code sent by email](../workflows/sign-in-with-code.md). The operator chooses it. Password is the default. Onda never offers the two together.

With codes:

- A member enters their email, then the 8-digit code from the email.
- Only an existing account receives a sign-in code.
- Onda responds to an unknown email as it does to a known one.
- A wrong, used or expired code starts no session. The member can ask for a new code.
- No member has a password.
- A member who cannot sign in needs no recovery email, only access to their mailbox.

## Sign-up by company email

**Built.** A person with a company email creates their own account. The operator does not invite them.

- The organization keeps a list of email domains. The list can hold more than one domain.
- A person [signs up](../workflows/sign-up-with-company-email.md) with an email on a listed domain. A subdomain counts only when the list holds it.
- Onda refuses any other email and creates no account. The person reads that the email is not from the organization and that the Onda manager can invite them.
- Onda gives one answer for an email on a listed domain, whether or not the email has an account.
- An email that already has an account gets the usual way in: a sign-in code, or an email that sets a new password.
- Onda sends one address at most one email a minute.
- At most 120 addresses can sign up in one hour. After that, Onda says sign-up is unavailable.
- A new account works only after the person proves the email address.
- On an installation that uses codes, the emailed code is the proof.
- On an installation that uses passwords, the person follows a link from an email and sets a password.
- An empty list closes sign-up. The sign-in page offers sign-up only while the list holds a domain.
- Only the operator changes the list. Onda has no screen for this task.
- Removing a domain from the list changes no existing account.
- The list limits sign-up only. The operator still [invites](../workflows/invite-member.md) a person whose email is on another domain.

## Language before sign-in

**Built.** A person can switch between Vietnamese and English on the sign-in and sign-up pages.

- The first-run page offers the same choice.
- The browser keeps the choice.
- A new member with no saved language keeps the choice as their language.
- A member's saved language replaces it after sign-in.
- A member who changes language in Onda reads the sign-in page in that language after sign-out.

## Changing and removing access

**Built.** Only the operator changes a member's access or admin rights. Onda has no screen for these tasks yet. The linked pages hold the flows.

| Change | What the member gets | What stays |
| --- | --- | --- |
| [Suspend](../workflows/change-member-access.md) | No access to Onda | Their account and learning records. The operator can reactivate the member. |
| [Remove](../workflows/remove-member.md), for a member who has left | No access to Onda | Their account and learning records |
| [Grant admin rights](../workflows/change-admin-access.md) | The rights of an admin | Their access to learning |
| [Revoke admin rights](../workflows/change-admin-access.md) | The rights of a member | Their access to learning |

- The operator grants the first admin rights during setup.
- A change applies at the next permission check, even in an existing session. The session does not need to expire first.
- Onda signs a suspended or removed member out when they next open a page.
- The member reads that their access to Onda ended and whom to ask. Onda does not tell them whether they were suspended or removed.
- Suspension is the choice for a temporary block.
- [Issued playback links](lesson-media.md#uploaded-video) can remain valid until they expire.
- A lesson that a former admin shares waits for review. A lesson already waiting stays in the queue for other admins.

## Planned: account tasks of an admin

An admin does some account tasks without the operator. Onda has no screen for them. An admin does them through [their own agent](agent-access.md).

- An admin looks up members, with their status and whether they are an admin.
- An admin invites a person by email. The invitation grants no admin rights.
- An admin suspends a member, and reactivates a suspended one.
- An admin cannot suspend their own account, or another admin.
- The operator keeps every other account task: removal, recovery emails, admin rights and the sign-up domain list.

## Names

- A member can change their interface language in Onda at any time. **Built.**
- Each member has a display name. The member enters it on first sign-in.
- A member can also choose a nickname. Other members see it in [People](my-ocean.md#people).
- A member edits both names. A member cannot change their own status or admin rights.

## Avatar

**Built.** A member picks one of eight ocean portraits: octopus, turtle, seal, pufferfish, shark, jellyfish, penguin and otter.

- A member picks a portrait on their profile or on first sign-in. They can change it at any time.
- Until a member picks one, Onda shows the first letter of their display name.
- Onda never picks for them and never requires a choice.
- Other members see the avatar in [People](my-ocean.md#people), and beside the author's name on a lesson the member shared.
- The pilot has no avatar upload.
- The mascot Mây stays distinct from member avatars.

## Privacy page

**Built.** The profile links to a privacy page. It says [who can see a member's progress](learning-progress.md#who-sees-learning).

## Not in the pilot

The pilot has no group management or separate publisher role.
