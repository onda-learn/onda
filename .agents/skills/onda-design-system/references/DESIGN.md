---
name: Onda
description: A light reading surface with tactile controls and small moments of play.
colors:
  background: '#EEF1FF'
  surface: '#FFFFFF'
  foreground: '#172345'
  muted-foreground: '#515F7E'
  primary: '#5849DC'
  primary-foreground: '#FFFFFF'
  primary-edge: '#3930A7'
  secondary: '#DCD6FF'
  secondary-foreground: '#3930A7'
  disabled: '#E8EBF7'
  disabled-foreground: '#5C6486'
  border: '#DFE4F1'
  selected: '#F2F0FF'
  selected-border: '#7061EE'
  progress: '#1BC3A9'
  track: '#E9EAF7'
  player: '#151E48'
  hint: '#F0EFFF'
  success: '#DDF9F0'
  success-foreground: '#07594E'
  retry: '#FFF3D9'
  retry-foreground: '#784413'
  focus: '#FF9532'
typography:
  body: {fontFamily: 'ui-rounded, system-ui, sans-serif', fontSize: 16px, lineHeight: 1.45}
  title: {fontSize: 20px, fontWeight: 800}
  question: {fontSize: 18px}
  action: {fontSize: 16px, fontWeight: 700}
  support: {fontSize: 14px}
rounded: {sm: 11px, md: 17px, lg: 18px, xl: 22px, full: 9999px}
spacing: {compact: 15px, gutter: 21px, wide: 30px, section: 22px}
components:
  primary-button: {background: '{colors.primary}', radius: '{rounded.md}', minHeight: 54px}
  choice: {radius: '{rounded.lg}', padding: 13px, gap: 13px}
  video: {background: '{colors.player}', radius: '{rounded.xl}'}
---

# Onda

## Brand & Style

See the [brand guide](../../../../docs/brand/onda-brand-guide.pdf) for wordmark variants and voice examples. The browser icon uses the simplified whale from `assets/onda/brand/may-icon.svg`.

Use the video and quiz prototype as the visual baseline. Keep the lowercase onda wordmark compact and bold. Give the learner's material the most room. Onda’s official mascot is **Mây** in Vietnamese and **May** in English. Use the whale from the lesson mockups. The reference avatar is `assets/onda/companion/may.svg`. Keep the turquoise body, pale belly, navy outline, pink cheeks and twin water droplets recognizable across poses.

May can welcome learners, appear in a lesson or celebrate a milestone. Give the question room when learners need to concentrate. Reserve the AI label for the companion interface. Keep May separate from selectable member avatars.

## Colors

Use ink on white with a pale periwinkle surround. Violet signals action. Mint shows progress alongside a text count. Reserve amber for a useful retry and green for success. Components come from shadcn/ui (ADR-0020), with its theme variables mapped onto these roles in `app/globals.css`. Onda's `muted` is a text colour: use `bg-tile` where shadcn expects `bg-muted`. Scope the outer background separately from the white reading surface. Keep selected, correct and incorrect distinct.

## Typography

Inherit the body family throughout. Use only stock Tailwind sizes text-sm, text-base, text-lg and text-xl, as shadcn/ui does; no custom size tokens.

| Role | Class | Size |
| --- | --- | --- |
| Screen title (h1) | `text-xl` | 20px |
| Prompt, question, in-screen heading (h2) | `text-lg` | 18px |
| Body, buttons, choice text, input text | `text-base` | 16px |
| Supporting text, hints, chips, captions, uppercase context labels, bottom-bar labels | `text-sm` | 14px |

Weight carries hierarchy where size no longer does: bold or extra-bold for titles and actions, semibold for labels. Inputs stay at 16px so iOS does not zoom on focus. Let Vietnamese accents and longer translations wrap naturally. Limit uppercase to short context labels. Keep copy short: titles of about five words, one-sentence captions, buttons of one to three words.

## Layout & Spacing

Center one white column up to 530px including padding. This is the phone layout; from 761px (`wide:`) see Wide screens below. Start with 21px side gutters. At 365px and below use 15px gutters. From 600px use 30px gutters and rounded outer corners. Let the primary action settle near the bottom on short screens of content and follow the content when it grows. Reserve safe area and shadow space.

## Wide screens

One rule from 761px, the `wide:` variant in `app/globals.css`. Below it nothing changes.

- **Rail.** The bottom bar becomes a left rail of 112px: the Onda mark, then the same four links with icon and label. Screens with no bar on a phone get no rail.
- **Width.** `ScreenShell` takes `width`: `column` (default, 640px) for reading and form screens, `media` (900px, so an 820px video and the action in view at 800px tall) for the lesson video, `wide` (1190px) for home, Lessons and My Ocean. The course map has its own layout.
- **Two columns.** Home and My Ocean put the reef on the left (58%) and the rest on the right. Lessons use a grid of two columns, three from 1100px.
- **Actions.** A footer action is at most 28rem wide and centred.
- **Same rules.** Stock sizes only, no new copy, no sideways scroll at 761, 1024, 1280, 1440 and 1920px.

## Elevation & Depth

Use a solid 5px lower edge in primary-edge on the main button and a subtle 3px lip on choices. Move an enabled control down 2px on press when motion is welcome. Keep reading areas flat.

## Shapes

Use the rounded scale above. Reserve pills for progress tracks and small badges. Keep the video at 16:9 with controls on a dark strip.

## Components

- Give one full-width primary action a clear verb. Use the soft violet secondary button for a second destination that must stay easy to find. Use quiet text for replay and exit. Keep interactive targets at least 44 × 44px. Explain unavailable actions.
- Make the whole answer row a single control. Use a 2px border, a 33px letter tile, left-aligned wrapping text and a visible selection mark. Expose selected state to assistive technology.
- Pair a 7px segmented track with a localized activity count. For long sequences use a continuous bar if segments no longer fit.
- Put feedback directly after the choices. Pair a result label with a concrete explanation and a next action. Announce changes in reading order.
- Show Mây as one card per lesson step, collapsed to a single row, and open the full-screen conversation from it. Details in [patterns](patterns.md).
- Put captions below the video frame, in a fixed space of four lines at body size, with one native select for Off and the languages. Use no live region: it would talk over the video.
- Use a visible focus ring with separation from the control. Strengthen the prototype orange with a dark outer outline on light backgrounds. Keep focus distinct from selection.

### shadcn components

They live in `features/shared/components/ui/`, styled to the look above.

Add one with `pnpm dlx shadcn@latest add <name>`. It writes one file there and imports `cn` from the `cn` package and primitives from `radix-ui`. Never run `shadcn init` or `apply`: they overwrite the colours, radii and fonts in `app/globals.css`. Restyle the new file to Onda's tokens before use (`bg-tile` where it says `bg-muted`, an explicit border colour, no `ring-*` focus classes).

| Component | Used by |
| --- | --- |
| `Button` | `PrimaryAction`, `SecondaryAction` and `QuietAction` (`actions.tsx`) |
| `Dialog` | The course map's stage card on a phone |
| `Progress` | The course progress bar and the keep-learning card. Both stay `aria-hidden`; the text count carries the meaning. Plain markup in the shadcn shape, without the Radix primitive |
| `Card` | `StageCard` and `KeepLearningCard` (`asChild` keeps the `<section>`) |
| `Input`, `Label` | `TextField` |
| `InputOTP` | `CodeField`, for every code a member enters. `kind="letters"` for a code read elsewhere |

Not shadcn, on purpose: Avatar (a server-rendered local image that cannot fail, where Radix's loads on the client), the choice rows in the quiz, the language switch and the avatar picker (their button and native-radio roles are the tested contract), the lesson step bar (segments, not one bar), and linked cards (a card that is one link stays an `<a>`). Portalled content such as `Dialog` sits outside its screen: pass it any CSS variables the screen sets.

## Do's and Don'ts

A right answer gets one burst of confetti and three rising marimba notes. A wrong answer gets one small shake of the chosen row and one soft, falling "ohh": sympathy, never a buzzer. The Onda mark in a header leads home, except on a screen that holds unsaved edits. When a picture and a line belong to one control, make the whole area the target.

Prefer “Try another question” to a vague “Next” when the destination matters. Avoid nested card grids, punitive red screens and decorative motion during playback. Keep the space theme on the journey map.
