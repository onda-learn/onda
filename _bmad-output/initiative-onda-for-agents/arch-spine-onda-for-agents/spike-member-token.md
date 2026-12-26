---
title: "Spike: a member's token from a terminal"
status: final
created: 2026-12-26
updated: 2026-12-26
---

# Spike: a member's token from a terminal

**Question.** Can a program outside the browser act as a signed-in member through a Bearer token, with the same access as that member's session?

**Answer.** Yes. A token client reads exactly what the session reads. A [second run](#second-run-a-session-for-a-pairing) tested the pairing code that the design now uses.

The spike ran on 2026-12-26 against a local installation at version 0.12.0. It used a throwaway script and one throwaway route handler. Neither is in the repository.

## Results

| Check | Observed |
| --- | --- |
| Password sign-in from a script | A session. The access token lasts 3,600 seconds. A refresh token comes with it. |
| Email-code sign-in from a script | A session, with the same lifetime. The code came by email and needed no browser. |
| Rows a token client reads, against the same member's session | Equal: 2,071 lessons each |
| Another member's draft through a token client | 0 rows. Its owner reads 1. |
| Claim check on the token | The member's id. The token must be passed to the check explicitly. |
| Renewal with the refresh token | New tokens. The previous refresh token works for about 10 more seconds, then fails. |
| Renewal after sign-out | Refused |
| The old access token after sign-out | Still accepted until it expires |
| A token of a member suspended after sign-in | The claim check passes. The token reads 0 rows. Renewal still succeeds. |
| Route handler with a valid token | 200, and the same count as the script |
| Route handler with no token, a garbage token or a changed signature | 401 |
| What `proxy.ts` adds to a response under `/api/` | A content security policy. No cookie on a request that carries only a token. |
| Health check | `{"version":"0.12.0","database":"behind"}` |

## What it means for the design

- **The token client works.** Build it with the publishable key and the token as the `Authorization` header, with no stored session and no automatic renewal. This supports AD-15.
- **The claim check is not enough.** It passes for a suspended member and for a signed-out one. The handler must also check that the member is active, as AD-15 says. Access rules already return nothing to a suspended member.
- **Sign-out is not instant.** An access token works for up to one hour after sign-out. A check against the sign-in service on each request would close that hour at the cost of one more call. The spine accepts the hour.
- **Typing a password or a code into the tool works**, for both sign-in methods. The design does not use it: see the second run.
- **The existing session check takes no token.** It reads the cookie session. The module of AD-15 passes the token to the claim check itself.

## Second run: a session for a pairing

**Question.** After a member confirms a pairing in the browser, can the server create a separate session for that member, with no password and no email?

**Answer.** Yes. The server asks the sign-in service for a sign-in link with the service key, then verifies the link's token itself.

| Check | Observed |
| --- | --- |
| Creating the link | No email is sent. |
| Verifying the link's token from the server | A new session with its own id. It lasts 3,600 seconds and has a refresh token. |
| Rows the new session reads, against the browser session | Equal: 2,071 lessons each |
| Renewing one session | The other still renews. |
| Signing out of one session | The other still renews and reads. |
| Signing out of every session of the member | The tool's session can no longer renew. |
| Verifying the same token twice | Refused |
| A second link for the same member | Cancels the first |
| A suspended member | The sign-in service still creates a session. It reads 0 rows. |
| How long an unused token lasts | 3,600 seconds by setting. Not tested. |
| Verifications allowed | 30 in five minutes per address, by setting |

What it means for the design:

- **Pairing works without a new credential.** This supports AD-16.
- **Check the member first.** The sign-in service knows nothing about suspension.
- **Create and verify together.** Two pairings of one member that overlap would otherwise cancel each other.
- **The tool's session is its own.** A sign-out in the browser leaves it alone, because the screens sign out one session.

## Third run: an end for the tool's session

**Question.** Can one session end after a period without use, while the member's web sessions keep their life?

**Answer.** Yes, on the local stack. The row of a session in the sign-in service has an end time. A session past its end cannot renew.

| Check | Observed |
| --- | --- |
| The sign-in service's own time-box and inactivity settings | They cover every session. The hosted service offers them on paid plans only. Not tested. |
| Setting the end of one session in the past | Renewal is refused with `session_expired`. |
| The access token of that session | Still accepted until it expires |
| Setting the end 30 days ahead | Renewal works. A renewal does not move the end. |
| The member's browser session | Untouched. It still renews. |
| A function that only the service role may call | It sets the end. A member who calls it is refused. |
| Who may write the session row | The database owner role. The service role and members cannot. |
| What a renewal changes on the row | Its last-renewed time |

What it means for the design:

- **The server can end one session.** It sets the end when it creates the session.
- **The end does not slide by itself.** The server moves it at each renewal through the API.
- **The end time is internal to the sign-in service.** A test must guard it.

## Not tested

- The sign-in link with email sign-in turned off on the sign-in service. A password installation needs email sign-in on today.
- A hosted sign-in service. Every run used the local stack. No page of its documentation confirms or forbids the write to a session row.

- A video upload through a signed link.
- A tool on Windows.
