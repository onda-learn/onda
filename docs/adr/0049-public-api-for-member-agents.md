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

It adds a second way in beside the Server Actions of [ADR-0011](0011-database-clients.md). It changes no client and no access rule.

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
2. No credential may act as a member without that member's session.
3. One rule must have one implementation, for screens and for the API.
4. The tool must work against many installations on different versions.
5. The password or the code that signs a member in must never pass through the agent.

## Options considered

| Option | Advantages | Disadvantages |
| --- | --- | --- |
| **Route handlers that build a member client from the member's access token** | RLS applies unchanged. No new table. Suspension works at once. | The tool must renew a short-lived token. |
| Personal tokens that a member creates | A token outlives a session and suits unattended runs. | Needs a table, a screen and a way to act as the member without a session, which means the service client or a minted token. |
| Let the tool call Supabase directly | No handler to write | The rules that live in TypeScript are skipped. The tool needs a second address and a key. The tables become the contract. |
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
7. The service client keeps the steps of [ADR-0011](0011-database-clients.md) and gains none. The member id comes from the verified token.

### Sign-in

8. The tool signs in through the API with the installation's own method. The API returns the access token and the refresh token of the sign-in service.
9. The person types the password or the code into the tool's own prompt. The tool accepts no secret as an argument.
10. The tool stores the tokens in a file that only its user can read. Signing out revokes the refresh token.
11. The tool sends a sign-in or a token over HTTPS only, except to the local machine. It follows no redirect.
12. Onda creates no personal token and mints no token.

### Versions

13. Within one version of the API, a release adds operations and optional fields. It removes and renames nothing.
14. A handler refuses a field that it does not know. An older installation therefore never drops a newer field in silence.
15. The tool ships from this repository with the same version number as the application.
16. Each command names the lowest installation version that serves it. The tool reads the version from the health check and refuses a command below it.

### Files

17. A file goes to [private storage](0003-file-storage.md) through a signed link, then the API verifies it. The link carries no sign-in. A large file uses a resumable upload, as ADR-0003 decides.

## Consequences

### Easier

- An agent can do what its member may do, with no new permission to design or test.
- A later client, such as an MCP server, reuses the same service functions.
- A suspended member's agent stops at its next request.

### Harder

- The API is a contract. A shape that ships cannot change within its version.
- Each rule that a Server Action holds in its own body must move into a service function before the API can share it.
- Onda cannot tell an agent's action from its member's. A log shows the member only.
- An access token stays valid until it expires, also after sign-out. The default lifetime is one hour.
- An unattended run, with no person to sign in, has no path yet.
- The agent runs as the same user as the tool, so it can read the stored tokens. Only the password and the code stay out of its reach.
- The sign-in service limits attempts per address. Sign-in through the API may share one address among all callers.

## Confirmation

- An integration test calls each operation as an admin, a member, another member, a suspended member, a removed member and with no token. It compares each result with the access rule, as [ADR-0018](0018-integration-tests.md) asks.
- An integration test sends a valid session cookie and no token to an operation, and gets `unauthenticated`.
- A lint rule keeps `cli/` and the application from importing each other.
- A test runs an older command list against the current API and finds every operation.

## Links

- [Agent access](../features/agent-access.md)
- [ADR-0011: database clients](0011-database-clients.md)
- [ADR-0002: access and realtime](0002-access-and-realtime.md)
- [ADR-0010: member rights](0010-member-rights.md)
