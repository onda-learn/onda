---
id: 4
type: story
title: "The reef grows as island scenes"
parent: epic-grow-my-ocean
covers: [E06-REQ-11, E06-REQ-12, E06-REQ-13]
okrs: [OKR-1]
invariants: [INV-1, INV-2]
context:
  - docs/features/my-ocean.md
  - .agents/skills/onda-design-system/references/DESIGN.md
  - .agents/skills/onda-design-system/references/patterns.md
  - assets/onda/README.md
  - docs/development-guide/implementation-rules.md
after: [3]
refined: true
hitl: false
risk: medium
---

# The reef grows as island scenes

## Description

The reef becomes a set of island scenes: a sand island with rocks, corals, fish, light and bubbles. Corals fill islands in order. Home shows the island being built as its main picture. My Ocean shows it large, with finished islands below.

## Requirements

- **E06-REQ-11.1 — Islands:** The corals of a member, oldest first, shall fill islands in the order lagoon (12), arch (13), peaks (13), then repeat. Coral k shall take the next free slot of the island that holds it. One pure function maps corals to islands.
- **E06-REQ-11.2 — Home:** The home page shall show the island that holds the newest coral, or an empty lagoon with no coral (island, rocks, fish, light and bubbles, no coral), at full content width in the scene's 16:10 shape. The chips sit on it and the whole picture links to My Ocean. The first-screen rules of E06-REQ-08.1 still hold.
- **E06-REQ-11.3 — My Ocean:** My Ocean shall show the island being built large at the top with the chips, the press-for-bubbles of E06-REQ-08.4 and the grow-in of E06-REQ-07.2. Finished islands shall follow in two columns, newest first, each a complete scene. The picture carries no visible caption. Assistive technology hears "Island N, complete".
- **E06-REQ-11.4 — Rendering:** The scenes shall be inline SVG built from `assets/onda/my-ocean/scenes/`, which stay the only source. Slots above the filled count shall be hidden by attribute and never removed. A unit test shall fail when the generated module and the source files differ. No request value goes into the markup.
- **E06-REQ-11.5 — Motion:** On the island being built, fish shall drift back and forth facing the way they swim and bob, bubbles shall rise, light rays shall drift, filled corals shall sway from their base and the coral just earned shall grow once from its base. Motion uses CSS transforms and opacity, no loop is shorter than 5 seconds, and none runs under reduced motion. Moving parts are decorative, hidden from assistive technology, take no pointer and never sit over text. Finished islands are still.
- **E06-REQ-11.6 — Cleanup:** The flat reef drawing, the placeholder fish and the loose coral copies in `public/` shall be removed.
- **E06-REQ-11.7 — Chips:** The chips shall show a flame and the streak, then a star and the stars, with no visible word. Their meaning is text for assistive technology.

- **E06-REQ-12.1 — Pack scenes:** Four scenes from My Ocean Asset Pack v1 shall replace the lagoon, arch and peaks, in the order Turtle Bay, Moonlit Passage, Peach Cove, Mint Gardens, then repeat. A script shall draw each scene from `assets/onda/my-ocean/compositions.js` (also the source of `pack.html`) and the piece drawings. Each piece keeps its own ids, and a scene shown twice on a page shares none. The drawn scene shall match `pack.html`.
- **E06-REQ-12.2 — Start and growth:** From lesson zero a reef shall show sea, light, seabed, rocks, pebbles, bubbles and two fish. Every other piece (coral, plant, seafloor detail, the remaining fish, sea friend) shall take one slot, one slot per finished lesson. Each scene fixes its own slot order: a coral first, a fish or sea friend every four or five slots, and the scene's signature friend around the middle, never first and never last. Slot counts come from the generated artwork.
- **E06-REQ-12.3 — Motion by kind:** Fish shall swim slowly across their part of the water and back, facing the way they move. Turtle and ray shall glide on a long path with a slight tilt. Jelly shall rise and sink with a soft squash. Seahorse shall bob upright. Octopus and crab shall shift a few units sideways. Urchin, starfish and shells shall stay still. Corals shall sway about 3 degrees and plants about 5, staggered per slot. The piece just earned shall grow in once: a coral, plant or detail from its base, a fish or sea friend by fading and sliding in. No loop is shorter than 4 seconds, nothing runs under reduced motion, and finished islands are still.
- **E06-REQ-12.4 — Words:** The one sentence on My Ocean shall hold for any kind of piece: "New from “{title}”." The count for assistive technology shall speak of reef pieces, not corals.
- **E06-REQ-13.1 — Still pieces:** Coral, plants, shells, rocks and every other still piece shall keep their place and slot, and never change. Only creatures (every fish and sea friend) vary.
- **E06-REQ-13.2 — Creature spots:** The two starting fish and every creature slot of a composition shall stay creature spots, with the same place and slot number. The count of creatures shown shall stay 2 plus one per earned creature slot, and slot totals shall not change.
- **E06-REQ-13.3 — Today's visitors:** Each creature spot shall show one species of the whole pack, facing a random way, drawn from the member, the organization-local date and the island number. The draw shall be the same all day, on Home and on My Ocean, and the same on the server and the client. It shall differ on other days and for other members. A plain seeded generator in TypeScript draws it; no dependency is added.
- **E06-REQ-13.4 — Sensible visitors:** A floor spot (crab, octopus) shall take a floor creature, a large spot (turtle, ray) a large swimmer and any other spot a small swimmer (fish, jelly, seahorse). A creature shall be drawn at its natural pack size, never stretched, and inside the picture. A species shall not sit twice in a scene while its class has another.
- **E06-REQ-13.5 — Finished islands:** A finished island shall follow the same rule, still and without motion.
- **E06-REQ-13.6 — Grow-in:** A newly earned creature shall still fade and slide in once (E06-REQ-12.3).
- **E06-REQ-13.7 — Silent:** No sentence on screen shall explain the rule.

## Invariants & Boundaries

- Must not change: reward rules, how corals are derived, the summary, the course map.
- Nothing is taken away: a removed lesson keeps its coral.
- Fonts stay in the stock `text-sm` to `text-xl` scale. No new visible sentence.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E06-REQ-11.1 | 0, 1, 12, 13 and 40 corals | Island, filled count and grown slot as stated | Unit — `npm run test:unit` |
| E06-REQ-11.4 | Slots hidden at 0, 1, 5 and all; two copies of one scene; changed asset | Paint order unchanged; unique ids; the module test fails when the files differ | Unit |
| E06-REQ-11.2, 11.3 | New member; member with one lesson | Rocks and fish, zero slots; then exactly slot 1 on Home and on My Ocean | Browser — `npm run test:e2e` |
| E06-REQ-11.2, 11.3 | Studio mocks: empty, one coral, a full island plus 3, 40 corals | Home shows the second island; My Ocean shows it large with finished islands below, newest first | Browser (studio) |
| E06-REQ-11.5 | Summary link; then reduced motion | One coral-grow run; no animation running | Browser |
| E06-REQ-11.7 | Home and My Ocean chips | Flame then star; numbers visible; labels as text for assistive technology | Browser |
| E06-REQ-12.1 | Generated scenes against `pack.html` in a browser | Differing pixels stay at anti-aliasing noise; unit tests: module matches sources, ids unique across two copies | Unit; Playwright script |
| E06-REQ-12.2 | The four compositions | Rocks, pebbles and two fish fixed; slots 1..n once each; coral first; arrivals every four or five slots; signature friend near the middle | Unit — `npm run test:unit`; contact sheets in `assets/onda/my-ocean/scenes/.preview/` |
| E06-REQ-12.3 | Studio: each scene full | Each kind carries its own animations; every loop at least 4 s; none under reduced motion; a new fish fades in | Browser (studio) |
| E06-REQ-13.1, 13.2 | Every scene at 0, 1, 6, half, all but one and all slots | Creatures shown = 2 + earned creature slots; slot order and every still piece unchanged; hidden spots hold no drawing | Unit |
| E06-REQ-13.3 | Same member and day; next days; another member; another island | Same visitors; at least one spot differs each next day and for the other member | Unit |
| E06-REQ-13.3 | Visitor key from member and organization day, in two time zones | Same all day; new after local midnight | Unit |
| E06-REQ-13.4 | Every scene over 12 days | Class rules hold; no repeat while the class has another; every species and both facings appear over 60 days; drawn at natural aspect inside 640 x 400 | Unit |
| E06-REQ-13.3, 13.1 | Studio `?day=100`, `?day=101` | Another set of creatures, the same slots and byte-identical still pieces; the same day gives the same set | Browser (studio) |
| E06-REQ-13.3 | Studio Home and My Ocean, same `day` | The same visitors on both | Browser (studio) |
| E06-REQ-13.6 | Studio `new-coral` | The new creature spot runs `friend-in` once | Browser (studio) |
| E06-REQ-13.4, 13.5 | One scene on four days; all four scenes | Nothing off screen, upside down or stretched; `.preview/daily-visitors.png` | Contact sheet, by eye |

Verify: Finish a lesson, open My Ocean from the summary and watch the first coral grow. Open Home and see the same island. Check the fish turn and the bubbles rise.

## References

- parent — _bmad-output/initiative-onda-v1/tickets/epic-grow-my-ocean/epic-grow-my-ocean.md
- previous — story 6.3 in the same folder
- artwork — assets/onda/my-ocean/ (pack, compositions.js, scenes/.preview/)

## Notes

- Decision (2026-12-21): islands repeat after the third, so a long-term learner keeps growing without a cap.
- Decision (2026-12-21): E06-REQ-12 replaces the scene names, counts and motion of 11.1, 11.4 and 11.5 with the My Ocean pack.
- Decision (2026-12-21): E06-REQ-13 changes only who fills the creature spots. The pack scene of E06-REQ-12.1 still matches `pack.html` for every still piece.
- Docs sync: `docs/features/my-ocean.md`, `assets/onda/README.md`.
