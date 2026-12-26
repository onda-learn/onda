---
id: 1
type: story
title: "A member connects their own agent to Onda"
parent: epic-work-through-agent
covers: [E14-REQ-97, E14-REQ-01, E14-REQ-02, E14-REQ-03, E14-REQ-04, E14-REQ-05, E14-REQ-06, E14-REQ-07, E14-REQ-08, E14-REQ-09, E14-REQ-10, E14-REQ-11, E14-REQ-12, E14-REQ-13, E14-REQ-14, E14-REQ-15, E14-REQ-16, E14-REQ-17, E14-REQ-18, E14-REQ-19, E14-REQ-20, E14-REQ-21, E14-REQ-23, E14-REQ-24, E14-REQ-25, E14-REQ-26, E14-REQ-27, E14-REQ-28, E14-REQ-30, E14-REQ-31, E14-REQ-29]
okrs: [OKR-8]
invariants: [INV-11, INV-12, INV-13, INV-14, INV-15, INV-16]
context:
  - _bmad-output/initiative-onda-for-agents/tickets/epic-work-through-agent/arch-epic-work-through-agent/arch-epic-work-through-agent.md
  - _bmad-output/initiative-onda-for-agents/arch-spine-onda-for-agents/arch-spine-onda-for-agents.md
  - _bmad-output/initiative-onda-for-agents/arch-spine-onda-for-agents/spike-member-token.md
  - docs/adr/0049-public-api-for-member-agents.md
  - docs/features/agent-access.md
  - docs/workflows/connect-agent.md
  - .agents/skills/onda-design-system/SKILL.md
  - docs/development-guide/implementation-rules.md
after: []
refined: true
hitl: false
risk: high
---

# A member connects their own agent to Onda

## Description

A member installs the tool and the skill on a Mac or on Windows, confirms a pairing code in Onda in a browser, and their agent then acts as them until they sign the tool out or leave it unused for 30 days.

## Requirements

- **E14-REQ-97 — Install:** The project shall publish the tool with its skill for macOS through Homebrew and for Windows through one documented command.
- **E14-REQ-01 — Start a pairing:** WHEN the tool asks an installation for a pairing, the API shall return a code for the member and a secret for the tool.
- **E14-REQ-02 — Notice:** WHEN a signed-in member enters a waiting code, Onda shall state that an outside tool will act as them.
- **E14-REQ-03 — Confirm:** WHEN the member confirms the code, Onda shall record that member on the pairing.
- **E14-REQ-04 — Collect:** WHEN the tool presents the secret of a confirmed pairing, the API shall create a separate session for that member and return its tokens once.
- **E14-REQ-05 — One use, ten minutes:** IF a code was used or is older than 10 minutes, THEN Onda shall refuse it.
- **E14-REQ-06 — Wrong entries:** IF a member enters a wrong code five times, THEN Onda shall refuse the code.
- **E14-REQ-07 — Decline:** IF the member declines the code, THEN the API shall give the tool no session.
- **E14-REQ-08 — Inactive member:** IF a suspended or removed member enters a code, THEN Onda shall refuse to connect the tool.
- **E14-REQ-09 — Secrets stay in the browser:** The pairing shall pass no password and no sign-in code to the tool.
- **E14-REQ-10 — Pairing limit:** IF one address starts more pairings than the limit, THEN the API shall refuse the next pairing.
- **E14-REQ-11 — Who am I:** WHEN a signed-in tool asks, the API shall name the member, their role and the installation's version.
- **E14-REQ-12 — Valid member only:** IF a request carries no valid token of an active member, THEN the API shall refuse it as unauthenticated.
- **E14-REQ-13 — Stored sign-in:** The tool shall keep its tokens in one file that only its user can read, one entry for each installation address.
- **E14-REQ-14 — Named address only:** The tool shall send its secret and its tokens only to the address that the member named, over HTTPS or to the local machine.
- **E14-REQ-15 — No redirect:** IF the installation answers with a redirect, THEN the tool shall stop and send nothing to the new address.
- **E14-REQ-16 — Renewal:** WHEN the tool renews its access, the API shall return new tokens and set the session's end to 30 days later.
- **E14-REQ-17 — Unused tool:** IF a tool's session passes 30 days without renewal, THEN Onda shall refuse to renew it.
- **E14-REQ-18 — Sign out:** WHEN the member signs the tool out, the API shall end renewal for that session.
- **E14-REQ-19 — Forget the sign-in:** WHEN the member signs the tool out, the tool shall delete its entry for that installation.
- **E14-REQ-20 — Browser sign-out:** WHEN a member signs out in the browser, Onda shall keep the sessions of their tools.
- **E14-REQ-21 — Renewals together:** WHEN two commands renew the same session together, the tool shall renew once and keep the session.
- **E14-REQ-23 — Machine output:** The tool shall write one JSON value to standard output and messages for people to standard error.
- **E14-REQ-24 — Exit codes:** The tool shall exit with a different code for success, a refusal, no sign-in, an old installation and an unreachable installation.
- **E14-REQ-25 — Command list:** WHEN an agent asks, the tool shall list every command with its arguments and its lowest installation version as JSON.
- **E14-REQ-26 — Old installation:** IF the installation is older than a command needs, THEN the tool shall refuse the command and name the needed release.
- **E14-REQ-27 — Unknown fields:** IF a request holds a field that the operation does not know, THEN the API shall refuse the request as invalid.
- **E14-REQ-28 — Skill:** The skill shall teach an agent to discover commands from the tool, to connect and to sign out.
- **E14-REQ-30 — Inactive at collection:** IF the member is no longer active when the tool collects, THEN the API shall create no session.
- **E14-REQ-31 — Inactive at renewal:** IF the tool of a suspended or removed member renews, THEN the API shall refuse the renewal.
- **E14-REQ-29 (OKR-8) — Guide:** The guide shall take a member from no tool to a connected agent without other help.

## Invariants & Boundaries

- INV-11 — Member identity.
- INV-12 — Same rules.
- INV-13 — No other credential.
- INV-14 — One installation.
- INV-15 — Version check.
- INV-16 — Stable contract.
- Must not change: sign-in, sign-out and the life of a browser session.
- Must not change: which rows a member reads. The table of pairings has no policy.
- Out: a screen that lists connected tools, a link that carries the code, and a keychain.
- Out: any lesson or course operation.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E14-REQ-01 | Start a pairing with no token | A code of eight letters and a secret; the stored row holds the hash of the secret only | Integration test |
| E14-REQ-02, E14-REQ-03, E14-REQ-04 | A member enters the code, reads the notice and confirms; the tool collects | A session of its own for that member. A second collection gets `not_found`. | Integration test, browser test |
| E14-REQ-02, E14-REQ-07 | The member declines | The tool reads `declined` and gets no session | Integration test, browser test |
| E14-REQ-05 | A used code; a code older than 10 minutes | The same refusal for both | Integration test |
| E14-REQ-06 | Five wrong entries, then the right code | Refused. A pairing that starts afterwards works. Another member can still use the first code. | Integration test |
| E14-REQ-08, E14-REQ-30, E14-REQ-31 | A suspended or a removed member enters a code, is suspended before collection, or renews | No session each time | Integration test |
| E14-REQ-09 | The answers of every pairing operation | They hold no password and no sign-in code | Unit test of the result schema |
| E14-REQ-10 | The 21st pairing of one address in an hour; the 201st of the installation | Refused | Integration test |
| E14-REQ-11, E14-REQ-12 | `GET /session` as an admin, a member, a suspended member, a removed member, with a changed token, with no token, and with a session cookie only | The name, the role and the version for the first two; `unauthenticated` for the others | Integration test |
| E14-REQ-13, E14-REQ-19 | Connect to two addresses, then sign out of one | One file with mode 600; the other entry stays | Unit test of the tool |
| E14-REQ-14 | An address over plain HTTP that is not the local machine | Refused, and nothing is sent | Unit test of the tool |
| E14-REQ-15 | The installation answers with a redirect | The tool stops. The new address receives no request. | Unit test of the tool |
| E14-REQ-16, E14-REQ-17 | Renew; move the end into the past and renew | New tokens and an end 30 days ahead; then refused. The browser session of the member still renews. | Integration test |
| E14-REQ-18, E14-REQ-20 | Sign the tool out; sign the browser out | The tool cannot renew; the tool still renews | Integration test |
| E14-REQ-21 | Two processes renew one session together | One renewal, and both commands succeed | Unit test of the tool |
| E14-REQ-23, E14-REQ-24 | One command for each exit code | One JSON value on standard output and the codes 0 to 4 | Unit test of the tool |
| E14-REQ-25, E14-REQ-26 | `onda commands`; a command against an installation at 0.12.0 | JSON with arguments and versions; exit code 3 that names 0.13.0 | Unit test of the tool |
| E14-REQ-27 | An unknown field in a body | `invalid`, and the field is named | Integration test |
| E14-REQ-28, E14-REQ-29 | A new agent with the skill and the guide only | It connects, names the member, and signs out | Session with a new agent |
| E14-REQ-97 | The packed file on Windows and the formula on macOS | `onda commands` runs on both | CI job |

Verify: Give a new agent the skill only. It starts a pairing on a local installation, the member confirms the code in a signed-in browser, and the agent names the member and the installation's version. After a sign-out the agent can do nothing. A used code, a wrong code and a suspended member are each refused.

## References

- design — _bmad-output/initiative-onda-for-agents/tickets/epic-work-through-agent/arch-epic-work-through-agent/arch-epic-work-through-agent.md (AD-20, AD-21, AD-22, AD-26, AD-27, AD-28)
- architecture — _bmad-output/initiative-onda-for-agents/arch-spine-onda-for-agents/arch-spine-onda-for-agents.md (AD-14 to AD-18)
- adr — docs/adr/0049-public-api-for-member-agents.md
- feature — docs/features/agent-access.md
- workflow — docs/workflows/connect-agent.md
- design — .agents/skills/onda-design-system/SKILL.md
- convention — docs/development-guide/implementation-rules.md

## Notes

- Build the studio mock of `/pair` before the page. A row "Connect an agent" in the profile leads to the page.
