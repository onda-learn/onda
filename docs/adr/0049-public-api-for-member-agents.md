---
title: "ADR-0049: Serve a public API that acts as the signed-in member"
type: adr
id: ADR-0049
template: decision-record
version: 1.0.0
status: proposed
deciders: [Lưu Trọng Hiếu]
created: 2026-12-26
updated: 2026-12-26
related: [README.md, 0011-database-clients.md, 0002-access-and-realtime.md, 0010-member-rights.md, 0003-file-storage.md, 0018-integration-tests.md, ../features/agent-access.md]
tags: [api, agents, access, cli]
---

# ADR-0049: Serve a public API that acts as the signed-in member

## Status

**Proposed** on 2026-12-26.

It adds a second way in beside the Server Actions of [ADR-0011](0011-database-clients.md), and three steps to its service client. It changes no access rule.

## Context

A member can let their own AI agent [work in Onda for them](../features/agent-access.md). The agent runs outside Onda, on the member's machine.

- Every mutation is a Server Action, and a Server Action reads the session from cookies. A program outside the browser cannot call one.
- Onda has two route handlers: the health check and the email-link callback.
- [RLS decides what a member reads](0002-access-and-realtime.md), and Postgres [reads member rights on every check](0010-member-rights.md).
- The service functions for lessons take a database client as an argument.
- An installation signs members in with a password or with an email code.
- Each organization runs its own installation, at its own address and on its own version.

## Decision drivers

1. The agent must get exactly the rights of its member.
2. No credential that lives for ever may act as a member.
3. One rule must have one implementation, for screens and for the API.
4. The tool must work against many installations on different versions.
5. The password or the code that signs a member in must never leave the browser.
6. An agent must be able to start the sign-in and wait for its person.

## Options considered

| Option | Advantages | Disadvantages |
| --- | --- | --- |
| **Route handlers that build a member client from the member's access token, obtained by a pairing code** | RLS applies unchanged. Suspension works at once. The agent starts the sign-in. | One table and one page. The service client creates a session. The tool must renew a short-lived token. |
| The same handlers, with the password or the email code typed into the tool | No table and no service-client step | The agent cannot start it. A password is typed outside the browser. |
| Personal tokens that a member creates | A token outlives a session and suits unattended runs. | Needs a table, a screen and a way to act as the member without a session, which means the service client or a minted token. |
| Let the tool call Supabase directly | No handler to write | The rules that live in TypeScript are skipped. The tool needs a second address and a key. The tables become the contract. |
| The sign-in service's own inactivity setting, to end an unused session | No code | It covers every session, web sessions too. Its hosted form needs a paid plan. |
| An MCP server | Reaches agents that have no terminal | Needs an authorization flow per installation. It can be added later over the same service functions. |

## Decision

We will serve a public API as route handlers that act as the signed-in member, with a command-line client.

### The API

1. Each operation is one route handler under `/api/v1`.
2. A handler resolves the member, validates the input with one schema and calls one service function. It holds no rule and no query.
3. A screen and a handler call the same service function.
4. A handler returns the result shape and the error codes of the Server Actions, with one HTTP status per code.

### The member

5. A request carries the member's access token in the `Authorization` header. A handler under `/api/v1` ignores cookies.
6. One server module verifies the token, checks that the member is active and builds a member client from the token.
7. The service client keeps the steps of [ADR-0011](0011-database-clients.md). Only the [sign-in](#sign-in) adds to them. The member id comes from the verified token.

### Sign-in

8. The tool asks the API for a pairing: a short code for the person and a secret for the tool.
9. The member confirms the code in Onda, in a browser where they are signed in. The server records that member on the pairing.
10. The tool polls with its secret. After the confirmation, the server checks that the member is active, creates a new session for that member through the sign-in service and returns its tokens once.
11. The server creates the sign-in link and verifies it in one step. A second link for the same member cancels the first.
12. The service client gains five steps beyond [ADR-0011](0011-database-clients.md): it keeps the pairing row, it checks that the member is active, it creates that session, it sets its end, and it ends the session when the tool signs out. The member id comes from the verified browser session.
13. A pairing works once and for a short time. The member types the code, and no link carries it. The [feature page](../features/agent-access.md#connecting-an-agent) holds the limits and the period.
14. A tool's session ends after a period without renewal. The server writes that end on the session row of the sign-in service, through one Postgres function that only the service role may call. It moves the end at each renewal through the API.
15. The tool stores the tokens in a file that only its user can read. Signing out revokes the refresh token.
16. The tool sends its secret or a token over HTTPS only, except to the local machine. It follows no redirect.
17. Onda creates no personal token and signs no token itself.

### Versions

18. Within one version of the API, a release adds operations and optional fields. It removes and renames nothing.
19. A handler refuses a field that it does not know. An older installation therefore never drops a newer field in silence.
20. The tool ships from this repository with the same version number as the application.
21. Each command names the lowest installation version that serves it. The tool reads the version from the health check and refuses a command below it.

### Files

22. A file goes to [private storage](0003-file-storage.md) through a signed link, then the API verifies it. The link carries no sign-in. A large file uses a resumable upload, as ADR-0003 decides.

## Consequences

### Easier

- An agent can do what its member may do, with no new permission to design or test.
- The tool needs no password prompt, and works on a machine without a browser.
- A later client, such as an MCP server, reuses the same service functions.
- A suspended member's agent stops at its next request.

### Harder

- The API is a contract. A shape that ships cannot change within its version.
- Each rule that a Server Action holds in its own body must move into a service function before the API can share it.
- Onda cannot tell an agent's action from its member's. A log shows the member only.
- An access token stays valid until it expires, also after sign-out. The default lifetime is one hour.
- An unattended run, with no person to sign in, has no path yet.
- The agent runs as the same user as the tool, so it can read the stored tokens. Only the password and the code stay out of its reach.
- The sign-in service limits verifications per address. Every pairing verifies from the server's address, so the limit caps pairings for the whole installation.
- A person can be tricked into confirming a stranger's code. The confirmation must say what it grants.
- The screens sign out one session. A member has no way yet to end a tool's session from Onda.
- Creating the session may cancel a sign-in email that the same member has not used yet.
- The end of a session is a column of the sign-in service, not a public contract. An upgrade of that service can change it.

## Confirmation

- An integration test calls each operation as an admin, a member, another member, a suspended member, a removed member and with no token. It compares each result with the access rule, as [ADR-0018](0018-integration-tests.md) asks.
- An integration test sends a valid session cookie and no token to an operation, and gets `unauthenticated`.
- An integration test collects a pairing before its confirmation, after its expiry and a second time, and gets no session each time.
- An integration test confirms a pairing as a suspended member, and the tool gets no session.
- An integration test moves the end of a tool's session into the past. Renewal is refused, and the member's browser session still renews.
- A lint rule keeps `cli/` and the application from importing each other.
- A test runs an older command list against the current API and finds every operation.

## Links

- [Agent access](../features/agent-access.md)
- [ADR-0011: database clients](0011-database-clients.md)
- [ADR-0002: access and realtime](0002-access-and-realtime.md)
- [ADR-0010: member rights](0010-member-rights.md)
