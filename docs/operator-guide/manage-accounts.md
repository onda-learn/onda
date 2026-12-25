---
title: Manage accounts in Studio
type: how-to
status: draft
created: 2026-12-25
updated: 2026-12-25
related: [README.md, ../features/account-access.md, ../workflows/invite-member.md, ../workflows/recover-account.md, ../workflows/change-member-access.md, ../workflows/change-admin-access.md, ../workflows/remove-member.md, ../data-models/public/members.md]
tags: [access, operator, studio]
---

# Manage accounts in Studio

## Purpose

Change a member's account by hand in Supabase Studio, because Onda has no screen for it yet. [Account access](../features/account-access.md) holds the rules.

## Prerequisites

- You can open the Studio of the installation, with its Users screen and its table editor.
- To send an invitation or a recovery email, email delivery and the redirect list are set up as in [Install Onda](install-onda.md#flow).
- You know which account needs the change.

## Invite a member

1. In the Users screen, look up the address. Make sure that it has no account.
2. Send an invitation to the address.

The [invitation flow](../workflows/invite-member.md) continues with the member. If no email arrives, check the address and the mail delivery.

## Send a recovery email

1. In the Users screen, find the existing account.
2. Send a password recovery email.

The [recovery flow](../workflows/recover-account.md) continues with the member.

## Suspend or reactivate a member

1. In the table editor, open the member's row in [`public.members`](../data-models/public/members.md).
2. Set `status` to `suspended` or to `active`. Save the row.
3. Reopen the row and check the value.

## Grant or revoke admin rights

1. In the table editor, open the member's row in `public.members`. Make sure that it is the right person.
2. Set `is_admin` to `true` or to `false`. Save the row.

Use the same steps for the first admin of a new installation.

## Remove a member

Do not delete the account in the Users screen. The database refuses that deletion while the member's row exists.

1. In the table editor, open the member's row in `public.members`.
2. Set `is_deleted` to `true`. Save the row.

To undo a removal, set `is_deleted` to `false` on the same row.

## Result

Test a suspension, a removal or a revoked admin right in a session that was already open. After a suspension or a removal, also try a fresh sign-in.

If a test still allows access, check the row again. Report any protected request that still succeeds.
