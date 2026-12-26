---
name: onda-design-system
description: Apply Onda's mobile-first design system when designing, prototyping, implementing or reviewing Onda screens, components, interaction states and microcopy. Use for learner and admin UI, quizzes, Course Journey, My Ocean, AI companion chat, shadcn styling, and Vietnamese requests such as “dựng giao diện”, “lộ trình học” or “xem lại UX”. Skip backend-only work and system architecture.
metadata:
  internal: true
---

# Onda design system

Help one person take one useful step in a few spare minutes. A small wave can lead to another. Let people pause without losing their place or feeling behind.

## Start with the task

1. Identify the person, goal, release and next action. Default to the standalone v0.1 lesson for unspecified learner work. Honor explicit future explorations and label them.
2. Read the relevant ticket if present. From the repository root, follow AGENTS.md and check the matching feature and workflow. The release scope in `_bmad-output/initiative-onda-v1/prd-onda-v1/prd-onda-v1.md` and accepted rules govern behavior. Flag conflicts. A mockup cannot grant access or expand scope.
3. Read [DESIGN.md](references/DESIGN.md) for visual decisions and [patterns.md](references/patterns.md) for the relevant flow. Reuse the project's existing components and semantic tokens where available. When working with Sally, supply these references to the UX workflow. Keep generated BMad skills untouched.

## Choose the closest example

For artwork, open `assets/onda/index.html` from the repository root. Reuse the SVGs listed in `assets/onda/README.md` for Journey, My Ocean and Onda’s whale mascot (Mây in Vietnamese, May in English). Keep progress and labels separate from artwork.

Resolve the paths below under `_bmad-output/initiative-onda-v1/ux-quick-onda/`. Inspect the relevant screenshot or HTML before inventing a pattern. Read `EXPERIENCE.md` for state copy and interaction details.

| Task | Visual anchor | What transfers |
| --- | --- | --- |
| Learn, practice or review | `.working/video-quiz.html`, `screenshots/video-quiz-flow.png` | Reading width, player, choice rows and feedback. Replace the demo map exit with the actual return destination. |
| Course Journey | `.working/course-journey-space-v2.html` | One stop per lesson. The earlier map hides progress inside a lecture. |
| Companion | `.working/video-quiz-chat.html`, `screenshots/chat-keyboard.png` | Conversation gets the phone screen. The inline demo runs out of room when typing. |

For a new surface, borrow the nearest interaction, explain any new convention and call it a proposal. Keep the requested deliverable small. For an audit, report the affected state, learner impact, evidence and smallest fix. For a prototype, make the central interaction work and identify simulated data or scoring.

## Verify the result

- Walk through start, interruption, recovery and completion. Check focus, exit, back navigation, long labels, errors and unavailable access.
- For runnable UI, check 320px, 390px and a wide viewport (1200px). Try Vietnamese and English, keyboard navigation and reduced motion. Ensure content scrolls past fixed controls. Test chat with the keyboard open. Distinguish simulated checks from device tests.
- Show the changed states with screenshots when possible. Say what was tested and what remains uncertain. For specs, give testable expected outcomes instead of claiming browser checks.
