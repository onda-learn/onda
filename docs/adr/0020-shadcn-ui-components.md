---
title: "ADR-0020: Build interface components on shadcn/ui"
type: adr
id: ADR-0020
template: decision-record
version: 1.4.0
status: accepted
deciders: [Lưu Trọng Hiếu]
created: 2026-12-21
updated: 2026-12-21
related: [README.md, 0001-nextjs-and-supabase.md, ../development-guide/implementation-rules.md]
tags: [ui, components, shadcn, tailwind, accessibility]
---

# ADR-0020: Build interface components on shadcn/ui

## Status

**Accepted** by Lưu Trọng Hiếu on 2026-12-21.

## Context

The architecture spine left the component library open and leaned towards shadcn primitives. The UX work confirmed that shadcn fits the design. The learner screens were then built with hand-written Tailwind components. Onda had no shared component base.

- Each hand-written dialog, menu and form control repeats focus, keyboard and screen-reader work.
- Admin screens will need tables, forms, menus and dialogs in volume.
- Onda is also sold under commercial licenses. A dependency must not be GPL or AGPL.

## Decision drivers

1. Keep the look that the learner screens have today.
2. Get correct keyboard and screen-reader behavior without writing it per component.
3. Own the component code, so a brand rule never waits on a library release.
4. Stay within the licensing limits.

## Options considered

| Option | Advantages | Disadvantages |
| --- | --- | --- |
| Hand-written Tailwind components | No dependency. Full control. | Accessibility work repeats. Admin screens cost more. |
| shadcn/ui | Code is copied into the repository and edited freely. Built on accessible primitives. MIT. Matches Tailwind 4. | A theme mapping to maintain. Primitives add dependencies. |
| A packaged library (MUI, Mantine, Ant Design) | Many components ready. | Its own styling system beside Tailwind. Its look fights the Onda brand. |

## Decision

Onda builds interface components on shadcn/ui.

- Onda's design tokens stay the source of truth. shadcn's theme variables map onto them.
- A component that shadcn offers is taken from shadcn and styled to the Onda design system. It is not written by hand.
- Onda keeps its own components where shadcn has no equivalent: the reef, the course map and the phone bottom bar.
- The learner app keeps its own navigation: the bottom bar on a phone and the wide rail from 761 px.
- Learner screens and admin screens may style the same components differently. Both use the same token mapping.

## Consequences

- Existing hand-written primitives move to shadcn in steps. Each step must leave the screens looking the same.
- New dependencies arrive with the primitives. Each one is checked against the licensing limits before it is added.
- The type scale rule holds: stock `text-sm`, `text-base`, `text-lg` and `text-xl` only.
- The admin navigation is not decided here.

## Confirmation

- `components.json` exists and generated components sit in one folder.
- An opt-in visual comparison of every studio screen passes before and after each migration step.
- The font-size, touch-target and focus tests in the browser suite keep passing.

## Links

- [Architecture spine](../../_bmad-output/initiative-onda-v1/arch-spine-onda-v1/arch-spine-onda-v1.md), technology table
- [Implementation rules](../development-guide/implementation-rules.md)
- Design system: `.agents/skills/onda-design-system/references/DESIGN.md`
