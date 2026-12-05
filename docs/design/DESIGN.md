# Brew Port design system: Night Ticket

Direction B from docs/design/directions.html. Electric, after-dark, gig-night. The table pass is a real tear-off ticket; the stamp glows on like a club hand-stamp.

**Why dark first:** the app is used inside breweries, which are dim at night. A dark screen doesn't glare at the table. Dark is the default on every phone. Light mode exists for daytime planning (office, commute): the guest picks it under Appearance on the Me screen, and the choice is saved on that phone.

## Type

| Role | Font | Size / line height | Weight | Notes |
|---|---|---|---|---|
| Display (hero headline) | Unbounded | 40 / 40 px | 900 | tracking -0.03em, max 3 lines at 330px |
| Title (screen title, ticket name) | Unbounded | 25 / 26 px | 900 | tracking -0.02em |
| Heading (section) | Unbounded | 17 / 22 px | 700 | |
| Body | Instrument Sans | 15 / 23 px | 400 | measure ≤ 34ch on phone |
| Body strong / list item | Instrument Sans | 15 / 22 px | 600 | |
| Small | Instrument Sans | 13 / 18 px | 400 | never below 12px |
| Data (codes, dates on the ticket, times) | JetBrains Mono | 11–13 px | 500 | tracking 0.06em; only for data, never decoration |
| Button | Unbounded | 15 px | 700 | Exception: small utility buttons in a row (call staff) use Instrument Sans 600, 15 px, so labels never wrap at 330px |

Numbers in tables and counts use `font-variant-numeric: tabular-nums`. Never Inter, Roboto or Arial.

## Colour

Signature colour: **cobalt**. It owns every primary action. **Lime** is the ticket and the "it worked" colour (confirmed, stamped, winner).

| Token | Dark (default) | Light | Use |
|---|---|---|---|
| `--bg` | #0D0D14 | #F5F5FA | page |
| `--surface` | #17172A | #FFFFFF | sheets, list groups |
| `--line` | #23233A | #E2E2EE | dividers, input borders |
| `--text` | #F2F2F7 | #0D0D14 | body and headings |
| `--muted` | #B9BBD6 | #4B4D68 | secondary text |
| `--cobalt` | #3A3DFF | #2A2DE0 | primary button fill, selected state fill |
| `--cobalt-text` | #8C8EFF | #2A2DE0 | links, focus ring, cobalt used as text |
| `--on-cobalt` | #FFFFFF | #FFFFFF | text on cobalt |
| `--lime` | #D6FF3D | #C8F02A | ticket, success fill, winner |
| `--on-lime` | #0D0D14 | #0D0D14 | text on lime |
| `--on-lime-muted` | #3D4A10 | #3D4A10 | labels on the ticket |
| `--danger` | #FF7A6B | #C4291A | errors |

Contrast checked (WCAG): text/bg 17.4 (dark) and 17.8 (light); muted/bg 10.3 and 7.6; white on cobalt 6.4 and 8.2; ink on lime 16.8; cobalt-text/bg 6.9 and 7.6; danger 7.6 and 5.3. **Rule:** `--cobalt` is never text on the dark background (3.0:1, fails); use `--cobalt-text`.

Text selection uses lime with ink text. Scrollbars are thin, `--line` on `--bg`.

## Space, shape, depth

- **Spacing scale (px):** 4, 8, 12, 16, 20, 24, 32, 48. Screen padding 20. More space above a heading (24–32) than below it (8–12).
- **Radius:** 12 inputs and chips, 16 buttons, 18 tickets and sheets, 99 pills and avatars.
- **Depth:** no borders around everything. Groups sit on `--surface`; lists use 1px `--line` dividers.
  - Primary button glow (dark): `0 12px 30px -10px rgb(58 61 255 / 0.9)`. Light: `0 10px 22px -12px rgb(42 45 224 / 0.6)`.
  - Sheet: `0 -20px 40px -20px rgb(0 0 0 / 0.6)`.
- **The ticket:** lime fill, 18 radius, a dashed perforation line with two notches cut in the page colour, a mono code at the bottom right.

## Motion

Two curves only:
- `--out: cubic-bezier(.16, 1, .3, 1)` for things arriving.
- `--spring: cubic-bezier(.2, .9, .25, 1.15)` for things being touched. In Motion (React), use `type: 'spring', stiffness: 420, damping: 32`.

| Moment | Rule |
|---|---|
| Entrance | Children rise 18px and fade in, 600ms `--out`, staggered 70ms, max 6 steps. The page is visible by default (no blank flash). |
| Tap feedback | Everything tappable scales to 0.96 on press and springs back (300ms `--spring`); fills darken 5%. Toggles and chips also change fill. |
| Screen transition | Forward: new screen slides in 24px from the right and fades in, 320ms `--out`; back: reverse. No full-width slides. |
| Sheet | Rises from the bottom, spring (stiffness 380, damping 34); backdrop fades to 60% black in 200ms. |
| Numbers | Counts (votes, pre-orders, totals) count up over 600ms `--out` when they change. |
| Lists | New items slide in from 12px below, 280ms; removed items collapse height in 220ms. |
| Loading | Skeleton bars in `--surface` with a slow 1.4s shimmer; spinners only inside buttons. |
| The stamp (magic moment) | Scales from 1.8 with 8px blur and -8° to 1.0 and -6°, 800ms `--out`, plus a cobalt glow that settles. Lands on every phone at once. Happens once per night. |

Reduced motion: entrances and the stamp become a 150ms fade; nothing moves.

## Sample parts

See docs/design/system.html (phone size, dark and light, motion playing): button (primary, secondary, disabled, loading), input (with label, error), card (the ticket), list item (order line), empty state, toast.

## Banned

Purple-to-blue gradients, glowing blobs, everything in bordered cards, rows of 3 feature cards, "Get started" heroes, eyebrow labels above headings, emoji as icons, the words elevate / unlock / seamless, gradient text, monospace for anything that isn't data.
