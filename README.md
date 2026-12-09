# Brew Port

A product case-study demo. A group heading to a craft brewery in Bengaluru votes on where to go from
one WhatsApp link (no app, no login, no phone number), shares one table pass with a pre-order, orders
from their own phones at the table, and collects a passport stamp at every brewery they visit. The
brewery sees the same bookings, pre-orders and tonight's taste mix on a live console.

**Every brewery, menu, price, event and booking here is fictional sample data. Nothing is ordered or
charged.**

## How it works
- React + Vite single-page app, hosted on Vercel (noindex).
- Supabase: guests get an anonymous account; row-level security makes every table read-only to the
  public, and every write goes through a checked database function (`supabase/schema.sql`).
- Realtime updates for votes, bookings, order status and stamps.
- Recommendations are rule-based and explainable (`src/lib/reco.ts`): taste match, diet, allergies
  and age, with a plain-words reason on every pick.

## Run it
1. Create a Supabase project, turn on anonymous sign-ins, run `supabase/schema.sql` then
   `supabase/seed.sql` in the SQL editor (details in `supabase/README.md`).
2. Copy `.env.example` to `.env.local` and add the project URL and **publishable** key.
3. `npm install && npm run dev`

## Tests
- `npm test`: recommendation rules (allergy, diet, age, reasons, tiers).
- `npm run test:db`: the schema, seed and the whole demo path in an in-memory Postgres, including the
  security rules (strangers, under-age guests, staff-only actions).
- `e2e/`: a three-phone browser run of the full demo path against a live project.

## License
MIT. See [LICENSE](LICENSE).
