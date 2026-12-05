# Motion study: Taproom Ticket (direction A)

Source: brew-pass-directions.vercel.app, first phone. Read from the page's own CSS and JS (5 Dec 2026), plus a visual check in Chrome (dark and light).

## Look

- Fonts: Big Shoulders Display (900, uppercase, condensed) for headlines, data values and buttons; Hanken Grotesk for body. No monospace: data (dates, times, counts) uses the display face.
- Colours: amber #F5A524, ink #1B110A, cream #F7EBD5, ticket muted #6F5640, ticket accent #9A5A00.
  - Dark: ground #150E08 with a soft amber radial wash at the top (18–26% alpha); amber primary button with ink text; cream ticket.
  - Light: the whole ground turns amber; the primary button flips to ink with cream text; cream ticket stays.
- Buttons: 54–58px tall, 14px radius. The hero CTA is display-font uppercase, label left, arrow right. Secondary is a 1.5px inset outline.
- Ticket: cream card, 18px radius, layered shadow, perforations as half-circle notches cut in the ground colour plus a dashed rule; a rotated "CONFIRMED" rubber stamp in the accent colour.

## Motion system

**Real springs, not curves.** A small function simulates a spring (response + damping ratio, Apple style) and turns it into a CSS `linear()` easing plus a duration. Three presets:

| Preset | Response | Damping | Used for |
|---|---|---|---|
| crit | 0.42s | 1.0 (no overshoot) | default entrances, button spring-back |
| drawer | 0.50s | 0.88 (tiny overshoot) | screen change, the ticket rising, the stub |
| soft | 0.46s | 0.74 (visible bounce) | the playful direction only |

Fallback curves: `--ease-out: cubic-bezier(.23,1,.32,1)`, `--ease-in-out: cubic-bezier(.77,0,.175,1)`.

**Entrance types** (each element declares its type and delay; Web Animations API, `fill: backwards`):

| Type | Movement | Timing |
|---|---|---|
| up | fade + rise 18px | crit spring |
| rise | fade + rise 64px (the ticket card) | drawer spring |
| line | headline lines slide up from 108% inside an overflow-hidden mask | crit, 60ms apart |
| feed | the stub slides up from below, like a ticket printing | drawer spring |
| slide | order lines fade in from 22px left | crit, 50ms apart |
| draw | perforation rule scales from 0 to full width, from the left | 620ms ease-in-out |
| pop | crew avatars from 10px below at 60% scale | crit, 30ms apart |
| stamp | from 1.9x scale to 1x, keeps its -6° tilt | 300ms ease-out |
| fade | opacity only | 360ms ease-out |

Delays run 0–770ms across a screen: header first, then data grid, rules, crew, lines, total.

**Numbers** count up over 900ms with ease-out-quart after their row arrives (₹ formatted in en-IN).

**Screen change (drawer):** the next screen rises from 100% to 0 on the drawer spring with a shadow on its top edge; the old screen sinks back (up 10%, scale 0.94, fades, dims to 60% brightness). Done with CSS transitions, so a second tap mid-flight reverses smoothly instead of jumping.

**Touch:** press scales to 0.97 in 110ms, release springs back over 300ms (crit). Optional ripple from the touch point. The sticky top bar gains a ground and a soft shadow once the page scrolls 6px.

**Reduced motion:** every entrance becomes a 220ms fade with delays halved; screen changes become a 200ms opacity cross-fade; counters jump to the final value.

**Theme:** a three-way control (Auto / Light / Dark). Auto follows `prefers-color-scheme` and listens for changes; the choice also updates the `theme-color` meta. Page background and text cross-fade over 300ms.

## Compared with Night Ticket (live)

| | Night Ticket | Taproom Ticket |
|---|---|---|
| Easing | two cubic-beziers | simulated springs as `linear()` |
| Screen change | 24px slide from the right | full-height drawer, old screen recedes |
| Headline entrance | rise + fade | line-mask reveal |
| Stamp | 800ms, blur + glow | 300ms, crisp thump |
| Ticket parts | rise + fade | perforations draw, avatars pop, stub feeds |
| Theme | follows phone only | Auto / Light / Dark control |

## What carries over whatever direction wins

1. The spring-to-`linear()` helper (works in Safari 17.2+ and Chrome 113+; keep a cubic-bezier fallback).
2. Interruptible screen changes via CSS transitions.
3. Draw-on perforations and the line-mask headline: cheap, transform-only, on-brand for a ticket.
4. The Auto / Light / Dark control pattern for step 3.
