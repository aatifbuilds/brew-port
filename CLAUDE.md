# Brew Port MVP

Mobile web app for a product case-study demo: a crew votes on a Bengaluru brewery from a WhatsApp link,
shares one table pass with a pre-order, orders at the table, and every served order stamps their
passport. The brewery console (`#/console`) shows the same bookings live.

- Plan and spec notes: docs/plan.md (local only, not in git).
- Stack: Vite + React + TS, HashRouter, motion, plain CSS tokens in src/index.css. Supabase
  (anonymous sign-in, RLS read-only, all writes via functions in supabase/schema.sql, Realtime).
- Commands: `npm run dev`, `npm run build`, `npm run lint`, `npm test` (rules), `npm run test:db`
  (schema + seed + whole demo path in PGlite), `npm run seed` (regenerate seed.sql).
  E2E against a running app: `node e2e/staff-id.mjs` (grant the printed id staff access), then
  `node e2e/demo-path.mjs`; `node e2e/smoke.mjs` for every route in Chromium + WebKit.
- Deploy: push to main → GitHub Action → Pages at /brew-port/. Keys come from repo secrets.
- Rules: fictional breweries only; no alcohol discounts or drink-more rewards; never the Supabase
  secret key anywhere; staff PIN only in the database; noindex stays on; the repo is public, so no
  personal or programme details in tracked files.
