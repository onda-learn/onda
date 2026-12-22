# Onda artwork

Open [the gallery](index.html) locally to inspect the transparent SVGs. Select a landmark, marker or coral to open its file. This is a design library for future releases.

- `journey/<theme>/` holds lecture landmarks and one current-position marker per theme (rocket, boat or pack). Keep lesson stops, path geometry, labels and focus states in the interface. Switching themes preserves progress. Reuse landmarks when needed. The sky of the islands and mountains maps is two seamless tiles per theme: `islands/waves.svg` and `glints.svg` (a sea surface), `mountains/ridges.svg` and `mist.svg` (pine ridges and mist). The still tile repeats on the page, the other drifts over it. Their sizes and colours are in `features/learning/theme-sky.ts`. Copy them to `public/journey/<theme>/` after edits.
- `my-ocean/coral-1.svg` through `coral-4.svg` share a baseline. Swap them in the same square to show growth. These are visual samples. They do not set reward thresholds.
- [Star](rewards/star.svg) marks the total in My Ocean and rewards in the lesson summary. Use `StarCount` with visible text. Copy the SVG to `public/rewards/star.svg` after edits.
- [Streak flame](rewards/streak.svg) marks the learning days in a row beside the star on the reef chips. Copy the SVG to `public/rewards/streak.svg` after edits.
- [May](companion/may.svg) is Onda’s official whale mascot. Use **Mây** in Vietnamese and **May** in English. The [lesson mockup](../../_bmad-output/initiative-onda-v1/ux-quick-onda/.working/video-quiz-companion.html) shows the whale in the video and as the AI companion avatar.

Use SVGs as separate images to isolate gradient IDs. Provide localized text for meaning and empty alt text for purely decorative images. Keep filenames stable and update the gallery with new artwork.

The planets and rocket come from Onda's [Space V2 prototype](../../_bmad-output/initiative-onda-v1/ux-quick-onda/.working/course-journey-space-v2.html). Mây comes from the [chat prototype](../../_bmad-output/initiative-onda-v1/ux-quick-onda/.working/video-quiz-chat.html). The island, mountain and coral artwork was drawn in SVG for this collection. The prototypes retain their original inline drawings.

## Ocean collection

Open the [avatar picker and reef studies](ocean.html). The picker previews eight circular portraits at full size and 32px. Selection lasts only while this page is open. Each filename under `avatars/` gives a stable identifier, such as `turtle`. Use a localized label for the choice. Keep Mây distinct from member avatars.

The three scenes in `my-ocean/reefs/` explore different rock formations. The individual `branch`, `plate`, `fan`, `kelp` and `tube` SVGs in `my-ocean/` use a shared bottom anchor. Layer them over rocks at different sizes. These are alternative compositions, not successive levels. All portraits and scenes are original vector drawings for Onda.

### [My Ocean Asset Pack v1](my-ocean/pack.html)

![Turtle Bay, Moonlit Passage, Peach Cove and Mint Gardens](my-ocean/preview.png)

Open the page locally to see four reef studies and select any of the 52 original, transparent SVGs. Each scene uses the individual files. To try a layout, edit its list in `compositions.js`. Each entry gives the filename without the extension, centre x, bottom y and width on a 640 × 400 canvas. A negative width flips the drawing horizontally.

- Start with one of four 640 × 160 sand beds. Align its bottom with the canvas.
- Layer eight rocks, twelve corals and six plants from back to front. Add six sea creatures and eight small decorations. These files use 120 × 120 squares.
- Place the eight fish in open water. Each faces right in a 120 × 70 frame.

The four compositions live in [`compositions.js`](my-ocean/compositions.js), which `pack.html` and the app both read. An optional fifth number on an item is its slot: the piece grows when the learner finishes that many lessons. An item without one is there from the start (rocks, pebbles and two fish). The slot order is part of the design: a coral first, a fish or sea friend every few slots, the signature friend around the middle.

The app draws each scene inline. Run `npm run build:scenes` after editing a composition or a piece: it rewrites `features/ocean/scenes/scene-svg.generated.ts` from `compositions.js` and the piece files, and a unit test fails when they differ. The scene's `data-layer` groups are `sea`, `rays`, `distance`, `particles`, `island`, `reef` and `bubbles`. Inside `reef`, each piece is a group with `data-kind` (`rock`, `coral`, `plant`, `detail`, `fish`, `friend`) and `data-piece`. A grown piece also carries `data-slot="N"`; its `data-move` child takes the motion. Creatures (every fish and sea friend) are not fixed to their composition entry: each entry is a creature spot, and the app draws the day's visitor there from the whole pack, by class (floor, large, small) and at the species' median pack width. The generated module holds the spots and one drawing per creature. [Stage sheets](my-ocean/scenes/.preview/) show each scene at slots 0, 1, 3, 6, half and all. The drawings do not change what learners earn.

## Brand artwork

See the [brand guide](../../docs/brand/onda-brand-guide.pdf) for the [light](brand/onda.svg), [reverse](brand/onda-reverse.svg) and [single-color](brand/onda-ink.svg) wordmarks. [May’s small icon](brand/may-icon.svg) is the source for the [browser favicon](../../app/favicon.ico) at 16, 32, 48 and 64 px.

Edit [the HTML source](../../docs/brand/guide.html) and print it to PDF with CSS page size, background graphics enabled and browser headers and footers disabled. Check all six pages after export.

Use the [logo export guide](brand/README.md) to choose a web image or a print file.

`public/brand/` holds copies of the wordmarks, the wave mark, the account pictures, the link preview image, `may.svg` and May's icon, served at `/brand/`. The app uses `onda.svg`, `onda-reverse.svg`, `may.svg` and, in emails, `onda-reverse-310.png`. `public/journey/<theme>/` holds copies of the lecture landmarks and the marker of each theme, for the course map. `public/avatars/` holds copies of the eight avatar SVGs for the profile, My Ocean and the lesson list. Edit the originals here, then copy them again.
