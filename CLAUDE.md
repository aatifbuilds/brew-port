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
- Deploy: Vercel CLI (`npx vercel deploy --prod`), project `brew-port`; the two VITE_ keys are Vercel env vars. GitHub Action = CI only (lint, tests, build). Repo is private.
- Rules: fictional breweries only; no alcohol discounts or drink-more rewards; never the Supabase
  secret key anywhere; staff PIN only in the database; noindex stays on (meta tag + X-Robots-Tag in vercel.json);
  keep personal or programme details out of tracked files in case the repo is ever shared.
