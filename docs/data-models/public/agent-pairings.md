---
title: "public.agent_pairings"
type: data-model
status: draft
created: 2026-12-26
updated: 2026-12-26
related: [README.md, members.md, ../../adr/0049-public-api-for-member-agents.md, ../../features/agent-access.md]
tags: [data-model, access, agents]
---

# `public.agent_pairings`

One request of an outside tool to act as a member. **Built.**

| Field | Type | Description |
| :---- | :--- | :---------- |
| `id` | `uuid` | Primary key. |
| `code` | `text` | The code that the member enters. Eight letters. |
| `secret_hash` | `text` | SHA-256 of the secret that the tool holds. |
| `status` | `text` | `text` + `CHECK`: `waiting`, `confirmed`, `declined`, `used`. Default `waiting`. |
| `member_id` | `uuid` | _Nullable._ FK to `public.members`. The member who confirmed or declined. |
| `wrong_entries` | `jsonb` | Count of wrong codes per member id. Default `{}`. |
| `device` | `text` | _Nullable._ The machine as the tool names it. 1 to 100 characters. |
| `address_hash` | `text` | SHA-256 of the network address that asked. |
| `expires_at` | `timestamptz` | Ten minutes after creation. |
| `created_at`, `updated_at` | Multiple | Audit fields. |

## Constraints

- `code` is unique.
- `secret_hash` is unique.
- `member_id` is null exactly while `status` is `waiting`.

## CRUD permissions

| Operation | Who can access | Conditions |
| :--- | :--- | :--- |
| **Create** | Server | Within both [limits](#functions). |
| **Read** | Server | No member and no visitor. |
| **Update** | Server | The member id comes from the verified browser session. |
| **Delete** | Server | Hard delete, when a pairing starts and the row is older than one hour. |

## Functions

Only the server may execute them.

| Function | Contract |
| :--- | :--- |
| `public.start_agent_pairing()` | Stores one pairing, with the device when the tool gives one. Refuses the 21st of one address and the 201st of the installation within an hour. Removes rows older than one hour. |
| `public.answer_agent_pairing()` | Checks, confirms or declines a code for one member. An unknown code adds one wrong entry for that member to every waiting row. Refuses a member with five wrong entries on the row. The member who confirmed can confirm again, or decline until the row is `used`. |
| `public.claim_agent_pairing()` | Marks a confirmed row `used` and returns its member once. |
| `public.set_agent_session_end()` | Sets the end of one session of the sign-in service. A renewal moves only an end that exists. |

## Notes

- The table has no history table, because a row means nothing after an hour.
- A `used` row returns to `confirmed` when the server could not create the session. The tool then collects again, until the row expires.
- The [feature page](../../features/agent-access.md#connecting-an-agent) holds the rules for a code.
- The end of a session is a column that the sign-in service owns ([ADR-0049](../../adr/0049-public-api-for-member-agents.md)).
