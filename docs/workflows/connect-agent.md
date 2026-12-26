---
title: Connect an agent
type: workflow
status: draft
created: 2026-12-26
updated: 2026-12-26
description: "How a member connects their own AI agent to Onda with a pairing code, and how they disconnect it."
audience: [learner, admin]
shipped: true
related: [README.md, ../features/agent-access.md, ../features/account-access.md, build-course-with-agent.md]
tags: [agents, access, sign-in]
---

# Connect an agent

## Purpose

Let an AI agent that the member runs outside Onda [act as that member](../features/agent-access.md#connecting-an-agent).

## Prerequisites

- The member is active and can sign in to Onda in a browser.
- The member runs an AI agent and has [installed the command-line tool](../../cli/README.md).
- The member knows the address of their installation.

## Flow

1. The member asks the agent to connect to their installation.
2. The tool shows a pairing code and opens the page "Connect an agent" in the browser.
3. The member signs in as usual if Onda asks for it, and returns to that page.
4. The member enters the code. Onda says that an outside tool will act as them, and names its machine.
5. The member recognizes the machine and confirms. They can then close the page.
6. The tool receives its access and names the member.

To disconnect, the member asks the agent to sign the tool out. Onda also [disconnects an unused tool](../features/agent-access.md#acting-as-a-member).

## Sequence

```mermaid
sequenceDiagram
    Member->>Agent: Connect to my installation
    Agent->>Onda: Start a pairing
    Onda-->>Agent: Pairing code
    Agent-->>Member: Show the code and the address, open the page
    Member->>Onda: Sign in, enter the code, confirm
    Agent->>Onda: Collect access
    Onda-->>Agent: Access as the member
```

## Result

The agent names the member and the installation. It now acts as the member.

## Failures

- **No browser opens.** The member opens the address that the tool showed, or "Connect an agent" in their profile.
- **It is the member's first sign-in.** Onda sets up the account and then opens the home page. The member opens "Connect an agent" in their profile.
- **The member does not recognize the machine.** They decline.
- **The code expired or was used.** The member asks the agent to connect again.
- **The member entered a wrong code five times.** Onda refuses that member the code. The member asks the agent to connect again.
- **The member declines.** The tool receives no access.
- **Too many connections started from the same network, or in the whole installation.** The tool says which. The member tries again an hour later.
- **The member is suspended or removed.** Onda refuses to connect the agent.
