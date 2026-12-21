# Onda artwork

Open [the gallery](index.html) locally to inspect the transparent SVGs. Select a landmark, marker or coral to open its file. This is a design library for future releases.

- `journey/<theme>/` holds lecture landmarks and one current-position marker per theme (rocket, boat or pack). Keep lesson stops, path geometry, labels and focus states in the interface. Switching themes preserves progress. Reuse landmarks when needed.
- `my-ocean/coral-1.svg` through `coral-4.svg` share a baseline. Swap them in the same square to show growth. These are visual samples. They do not set reward thresholds.
- [Star](rewards/star.svg) marks the total in My Ocean and rewards in the lesson summary. Use `StarCount` with visible text. Copy the SVG to `public/rewards/star.svg` after edits.
- [Streak flame](rewards/streak.svg) marks the learning days in a row beside the star on the reef chips. Copy the SVG to `public/rewards/streak.svg` after edits.
- [May](companion/may.svg) is Onda’s official whale mascot. Use **Mây** in Vietnamese and **May** in English. The [lesson mockup](../../_bmad-output/initiative-onda-v1/ux-quick-onda/.working/video-quiz-companion.html) shows the whale in the video and as the AI companion avatar.

Use SVGs as separate images to isolate gradient IDs. Provide localized text for meaning and empty alt text for purely decorative images. Keep filenames stable and update the gallery with new artwork.

The planets and rocket come from Onda's [Space V2 prototype](../../_bmad-output/initiative-onda-v1/ux-quick-onda/.working/course-journey-space-v2.html). Mây comes from the [chat prototype](../../_bmad-output/initiative-onda-v1/ux-quick-onda/.working/video-quiz-chat.html). The island, mountain and coral artwork was drawn in SVG for this collection. The prototypes retain their original inline drawings.

## Ocean collection

Open the [avatar picker and reef studies](ocean.html). The picker previews eight circular portraits at full size and 32px. Selection lasts only while this page is open. Each filename under `avatars/` gives a stable identifier, such as `turtle`. Use a localized label for the choice. Keep Mây distinct from member avatars.

The three scenes in `my-ocean/reefs/` explore different rock formations. The individual `branch`, `plate`, `fan`, `kelp` and `tube` SVGs in `my-ocean/` use a shared bottom anchor. Layer them over rocks at different sizes. These are alternative compositions, not successive levels. All portraits and scenes are original vector drawings for Onda.

`my-ocean/scenes/` holds the same three scenes split into addressable layers: `data-layer` names `sea`, `rays`, `particles`, `island`, `rocks`, `growth`, `fish` and `bubbles`, each `data-slot="N"` (with `data-kind` and `data-anchor="x y"`) is one coral in growth order, and each `data-fish="N"` is one fish. `my-ocean/reefs/` keeps the untouched studies, and [the scene preview](my-ocean/scenes/preview.html) shows slots 1 to n with a slider.

The app draws these scenes inline. Run `npm run build:scenes` after editing a scene: it rewrites `features/ocean/scenes/scene-svg.generated.ts`, and a unit test fails when that module and the SVGs differ. Keep the `data-layer`, `data-slot`, `data-anchor` and `data-fish` markup and the paint order.

### [My Ocean Asset Pack v1](my-ocean/pack.html)

![Turtle Bay, Moonlit Passage, Peach Cove and Mint Gardens](my-ocean/preview.png)

Open the page locally to see four reef studies and select any of the 52 original, transparent SVGs. Each scene uses the individual files. To try a layout, edit its list in `pack.html`. Each entry gives the filename without the extension, centre x, bottom y and width on a 640 × 400 canvas. A negative width flips the drawing horizontally.

- Start with one of four 640 × 160 sand beds. Align its bottom with the canvas.
- Layer eight rocks, twelve corals and six plants from back to front. Add six sea creatures and eight small decorations. These files use 120 × 120 squares.
- Place the eight fish in open water. Each faces right in a 120 × 70 frame.

The drawings and four compositions are the source for the next reef scenes in the app. They do not change what learners earn.

## Brand artwork

See the [brand guide](../../docs/brand/onda-brand-guide.pdf) for the [light](brand/onda.svg), [reverse](brand/onda-reverse.svg) and [single-color](brand/onda-ink.svg) wordmarks. [May’s small icon](brand/may-icon.svg) is the source for the [browser favicon](../../app/favicon.ico) at 16, 32, 48 and 64 px.

Edit [the HTML source](../../docs/brand/guide.html) and print it to PDF with CSS page size, background graphics enabled and browser headers and footers disabled. Check all five pages after export.

Use the [logo export guide](brand/README.md) to choose a web image or a print file.

`public/brand/` holds copies of `onda.svg` and `may.svg` for the app. `public/journey/<theme>/` holds copies of the lecture landmarks and the marker of each theme, for the course map. `public/avatars/` holds copies of the eight avatar SVGs for the profile, My Ocean and the lesson list. Edit the originals here, then copy them again.
