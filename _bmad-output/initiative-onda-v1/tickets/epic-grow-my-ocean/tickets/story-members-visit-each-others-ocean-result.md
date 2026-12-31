---
title: "Members visit each other's ocean"
ticket: 5
status: built
interactive: true
review: medium
baseline_revision: "cfdd41a1f41be459ecab126bd190268ab69a8a30"
---

# Members visit each other's ocean: result

## Verification & AC Proof

| ID | Implementation | Executed test | Observed result |
| --- | --- | --- | --- |
| E06-REQ-14.1 | `member_list()` in `supabase/migrations/20261231190425_members_visit_oceans.sql` | `member-reads.integration.test.ts` | Pass. Most treasures first, then by shown name. Suspended, removed and nameless members are left out |
| E06-REQ-14.2 | `features/ocean/components/member-list.tsx` | `member-reads.integration.test.ts`, `parity.test.ts` | Pass. The 16 newest of 18 |
| E06-REQ-14.3 | `features/shared/components/bottom-bar.tsx`, `features/ocean/components/my-ocean-view.tsx` | `home.spec.ts`, `members.spec.ts`, `parity.test.ts` | Pass |
| E06-REQ-14.4 | `member_list()`, `member_ocean()` | `member-reads.integration.test.ts` | Pass. A blank nickname falls back to the display name |
| E06-REQ-14.5 | `features/learning/components/home-view.tsx` | `members.spec.ts`, `parity.test.ts` | Pass, with and without an item due |
| E06-REQ-15.1 | `app/members/[memberId]/page.tsx` | `members.spec.ts` | Pass |
| E06-REQ-15.2 | `member_ocean()` | `member-reads.integration.test.ts` | Pass. The answer has four fields and no course |
| E06-REQ-15.3 | `MemberNotFound` in `features/ocean/components/visit-ocean-view.tsx` | `member-reads.integration.test.ts`, `app/members/[memberId]/__tests__/page.test.ts` | Pass. One answer for a suspended, removed, unknown or malformed id |
| E06-REQ-16.1 | `member_ocean()`; the table policies are unchanged | `member-reads.integration.test.ts`, `members.spec.ts` | Pass. A member and an admin read no treasure or progress row of another member |
| E06-REQ-16.2 | `features/access/components/privacy-statement.tsx` | `parity.test.ts` | Pass in both languages |
| INV-1 | No reminder, count or rank number is shown | Review | Pass |
| INV-6 | Privacy page, `docs/features/my-ocean.md`, starter lesson A1 | `pnpm check:docs`, review | Pass |

Full runs on the local stack: 1726 unit, 1264 integration and 122 browser tests passed. The mocks were read at 320, 390 and 1200 px.

NOT VERIFIED: eval case 58, which asks Mây why Onda has no ranking. It costs model calls.

## Review

Medium, one fresh reviewer. No defect in the access rules, services or routes. Four findings, all fixed:

- The starter lesson A1 told Mây that only the learner sees My Ocean.
- The PRD named the old navigation and a private reef.
- One Studio mock of My Ocean lacked the link to People.
- The new Vietnamese privacy text broke the spelling rule for "khóa".

## Notes

- Installations that already loaded the starter course keep the old text of lesson A1. The release notes tell an admin to correct it.
- The Review link uses a new `secondary` button, at the maintainer's request.
