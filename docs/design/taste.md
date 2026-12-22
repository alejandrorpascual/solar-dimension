# Taste and direction

## Direction

One block per target, written by the grill.

### Kit builder (`/`, all four steps)

- **Goal:** A home or office owner who knows nothing about batteries gets from "what must stay on" to a kit they can download, and sees how long it would run at every step.
- **Direction:** Calm, sunny and precise. One green in a few tones, and the sun's lime for one thing only: the answer, "your kit so far".
- **Keep:** The four steps, the engine's figures and safety wording, the solar step as a map of the space drawn to scale (a roof as places to tap, a big site as a map to zoom into), with what sets the panels beside it and the kit as a strip under both, and the spec sheet's parts list on page one.
- **Type:** Instrument Sans for words. Martian Mono for figures read off an instrument (runtime, watts, sizes), never for a sentence.
- **Surfaces:** Tone tells them apart, not an edge. Page, card, and what sits on a card are 1.1 to 1.2:1 apart on purpose, so do not add borders to raise that. A border means a field to type in, a thing not yet added, or the picked option.
- **Picked:** An ink ring and a filled check, so the choice never rests on colour alone.
- **Amber:** The one colour off the green. It always means "look at this".
- **Words:** A big figure takes its unit as a word ("16.6 hours", "1 hour"). Compact chips and rows may say "10 h". Plain words before trade terms, and no invented savings.
- **Phones:** The same order with the answer in a bar at the foot. The bar keeps the runtime and the way on.
- **Avoid:** A dark mode (the app has none); side-scrolling chip rows; a combobox where a short grouped select does the job; rail rows that wrap; anything beside the solar map but the controls to its left; additions above the parts list on the printed spec sheet.
- **Users:** Owners sizing one backup kit, often on a phone, and repeat users comparing projects.

## Taste rules

| id | Rule |
|---|---|
| T1 | **Stay in the visual world.** Tokens, fonts, radii and shared components stay unless Direction names them. |
| T2 | **The primary task leads.** The first thing the eye lands on is what the visitor came for: the key figure, the main action, the content. |
| T3 | **One color per meaning, from tokens.** Two shades for one meaning is a bug, and so is a raw value next to a token. Color marks meaning, not decoration. |
| T4 | **One spacing scale, one type scale.** Every gap and size comes from the repo's scale. Related things sit closer than unrelated things. |
| T5 | **Aligned edges.** Content reads along a left edge. Labels, figures and actions line up across rows and sections. |
| T6 | **Both themes are real.** Dark mode gets the same hierarchy and contrast as light. Nothing disappears, glows or turns muddy. |
| T7 | **Both widths are real.** At 390 nothing clips, scrolls sideways or shrinks below a 24px tap target. Tables scroll or collapse inside themselves. |
| T8 | **Cut before you add.** Remove duplicate actions, redundant copy and decorative chrome before adding a section, a color or an animation. |
| T9 | **Honest copy.** Labels say what things do. Errors say what failed and how to fix it. Claims match the product. |
| T10 | **Reuse, then extend.** Use the repo's shared components and extend them by prop. A one-off copy is a problem even when it looks good. |

## Slop tells

Check every screenshot for these. Each hit is a problem citing the tell and the rule it breaks.

- **S1** A grid of equal tiles, each with an icon on top, a bold title and two lines of filler. (T2, T8)
- **S2** Gradient text, glow, shimmer or pulse rings used as decoration. (T3)
- **S3** Icon-in-a-tile section headers, or emoji as icons. (T8)
- **S4** Pastel washes, tinted banners and badges on everything. (T3, T8)
- **S5** Everything centered, with no edge to read along. (T5)
- **S6** Decorative backgrounds (blobs, mesh gradients) competing with the task. (T2)
- **S7** Fake-precise stats or unverifiable claims. (T9)
- **S8** Oversized padding and type on a working app page. (T4)
- **S9** Repeated chrome: two headers, a card inside a card, two CTAs saying the same thing. (T8)
- **S10** Dark mode as inverted light mode: pure-black surfaces, unreadable gray text, colors that lose meaning. (T6)

## When the brief is open-ended

For "make it better", "less AI slop" or "cleaner":

1. **Name the page type** (marketing, app or dashboard, settings, content) and write the visitor's job in one sentence.
2. **Check the slop tells** against every shot, in both themes and at both widths.
3. **Rank by what blocks the job.** Anything that pushes the task below the fold, or breaks a theme or a width, is P1. Off-taste chrome is P2. Polish is P3.
4. **Prefer cutting over adding** (T8). A problem that adds something must say which job it serves.
