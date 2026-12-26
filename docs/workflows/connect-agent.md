---
title: Connect an agent
type: workflow
status: draft
created: 2026-12-26
updated: 2026-12-26
description: "How a member connects their own AI agent to Onda with a pairing code, and how they disconnect it."
audience: [learner, admin]
shipped: false
related: [README.md, ../features/agent-access.md, ../features/account-access.md, build-course-with-agent.md]
tags: [agents, access, sign-in]
---

# Connect an agent

## Purpose

Let an AI agent that the member runs outside Onda [act as that member](../features/agent-access.md#planned-connecting-an-agent).

## Planned: prerequisites

- The member is active and can sign in to Onda in a browser.
- The member runs an AI agent with the command-line tool, and knows the address of their installation.

## Planned: flow

1. The member asks the agent to connect to their installation.
2. The tool shows a pairing code.
3. The member opens Onda in a browser and signs in as usual.
4. The member enters the code. Onda says that an outside tool will act as them.
5. The member confirms.
6. The tool receives its access and names the member.

To disconnect, the member asks the agent to sign the tool out. Onda also [disconnects an unused tool](../features/agent-access.md#planned-acting-as-a-member).

## Planned: sequence

```mermaid
sequenceDiagram
    Member->>Agent: Connect to my installation
    Agent->>Onda: Start a pairing
    Onda-->>Agent: Pairing code
    Agent-->>Member: Show the code
    Member->>Onda: Sign in, enter the code, confirm
    Agent->>Onda: Collect access
    Onda-->>Agent: Access as the member
```

## Planned: result

The agent names the member and the installation. It can now read what the member can read.

## Planned: failures

- **The code expired or was used.** The member asks the agent to connect again.
- **The member entered a wrong code five times.** Onda refuses the code. The member asks the agent to connect again.
- **The member declines.** The tool receives no access.
- **The member is suspended or removed.** Onda refuses to connect the agent.
