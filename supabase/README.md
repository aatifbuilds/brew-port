# Supabase backend (Brew Port MVP)

The app talks to Supabase directly with the **publishable** key. Safety lives in the database:
- The public can only **read**, through row-level security: the catalogue for everyone; a night,
  its votes and its bookings only for its crew; stamps only for their owner.
- Every write goes through a checked function (`create_night`, `join_night`, `cast_vote`,
  `close_vote`, `request_booking`, `add_order`, `staff_set_booking`, `staff_set_line`, ...).
- The brewery console unlocks with a staff PIN stored in `app_config`, which the API cannot read.
- Serving an order stamps every signed-in crew member's passport (a trigger, one per brewery per day).

## Set up (once)
1. Dashboard: New project `brew-port`, region Mumbai. DB password goes in a password manager, never here.
2. Authentication > Sign In / Providers: turn on **Anonymous sign-ins**.
3. SQL Editor: paste `schema.sql`, Run. Then paste `seed.sql`, Run. Both are safe to run again.
4. SQL Editor: set the staff PIN (pick your own, never commit it):
   `update public.app_config set staff_pin = 'your-pin';`
5. Project Settings > API: copy the Project URL and the **publishable** key into `.env.local`
   (see `.env.example`) and into the Vercel project's environment variables `VITE_SUPABASE_URL`
   and `VITE_SUPABASE_PUBLISHABLE_KEY`. Never the secret / service_role key.

## Refresh the sample data
`npm run seed` rewrites `seed.sql` from `make-seed.mjs`. Re-running `seed.sql` resets the sample
bookings to today's date, so the console is never empty on demo day.

## Test locally
`npm run test:db` runs both files in an in-memory Postgres (PGlite) and walks the whole demo path
as a host, a friend, a stranger, an under-age guest and a staff member (36 checks).

## Limits
- Free projects pause after about a week without activity; restore from the dashboard.
- Anonymous users pile up in Auth > Users; clear old ones now and then.
