---
name: studio-mock-builder
description: Build, update or audit whole-screen mocks in Onda’s dev-only /studio. Use when prototyping an Onda screen, adding UI states, wiring a screen to live data or checking for differences between app/studio and production. Skip Supabase Studio and test doubles.
metadata:
  internal: true
---

# Onda Studio

Keep one working example of each screen. A developer should be able to open a URL and reproduce the state a member sees.

## Trace the screen

Read `AGENTS.md`, the Studio section of `docs/development-guide/implementation-rules.md` and the `onda-design-system` skill. Check the relevant feature and workflow, then the ticket if one exists.

Find the screen in `app/studio/screens.ts`. Follow the production route through its wrappers to the view. Match each visible field, action and state to a prop, permission or service result. Check the data model for uncertain values. Flag unsupported fields and conflicts with approved rules before changing the affected behavior.

For an audit, compare both directions. Check for missing production states and for states the mock invents. Compare fields in order, message keys, component structure and navigation. Ignore fixture values and the Studio return bar. For read-only requests, report each difference with the state URL, source paths, effect and smallest fix. Leave files untouched.

## Build or update

1. Write a failing test for the difference. Update the mock first. For a new screen, add `app/studio/<slug>/page.tsx`. Keep variants of the same screen in that folder.
2. Register states in `app/studio/screens.ts`. Choose the normal entry state first. Use `pickState(statesOf('slug'), (await searchParams).state)` with the actual slug. Include applicable empty, pending, error, retry and success states. Check role and configuration branches.
3. Use production view types for fixed examples in `_data/`. Include long content and boundary cases. Reuse the production shell, view, controls and translation keys. Keep English and Vietnamese messages in sync.
4. Put local interactions in a client component when needed. Supply fixed outcomes for saves, scores and model replies. Keep mocks independent of auth, database reads, network requests and Server Actions.
5. Route internal links to matching Studio states. Check default URLs in nested controls, including exit, retry and back. Pass destinations as props when needed. Keep production defaults, the production 404 guard and the one-way imports from Studio into shared code.
6. When wiring production, keep the mock and share the view. Let the production route supply live data and actions.

For examples, see `app/studio/sign-in/page.tsx` for alternative forms and `app/studio/profile/mock-lessons.tsx` for local actions.

## Verify

Run `pnpm test:unit app/studio`, targeted feature tests and `pnpm typecheck`. Run `pnpm check:messages` for copy changes. Start `pnpm dev` and open each changed `/studio/<slug>?state=<state>` from the hub. Check that missing and unknown states select the default.

Compare the same production state when available. Check English and Vietnamese at 320, 390 and 1200 px. Follow the main action, failure, recovery and exit. Test keyboard focus, reduced motion and fixed controls.

Return links to the changed states, what you verified and what remains simulated or untested. A successful render alone cannot establish parity.
