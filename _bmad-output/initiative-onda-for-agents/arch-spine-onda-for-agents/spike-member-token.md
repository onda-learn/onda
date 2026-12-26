---
title: "Spike: a member's token from a terminal"
status: final
created: 2026-12-26
updated: 2026-12-26
---

# Spike: a member's token from a terminal

**Question.** Can a program outside the browser act as a signed-in member through a Bearer token, with the same access as that member's session?

**Answer.** Yes. Both sign-in methods work from a terminal, and a token client reads exactly what the session reads.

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
- **The tool needs no browser** for either sign-in method. This supports AD-16.
- **The tool must not assume a code length.** The installation sets it.
- **The existing session check takes no token.** It reads the cookie session. The module of AD-15 passes the token to the claim check itself.

## Not tested

- A video upload through a signed link.
- A self-hosted sign-in service. The spike used the local stack only.
- A tool on Windows.
