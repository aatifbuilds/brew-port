// Runs schema.sql + seed.sql in an in-memory Postgres (PGlite) with stand-ins for Supabase's auth
// schema and roles, then walks the whole demo path as different users and checks the security rules.
// Run: npm run test:db
import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'

const db = new PGlite()
const read = (f) => readFileSync(new URL(f, import.meta.url), 'utf8')
let failures = 0
const ok = (cond, msg) => { console.log(`${cond ? 'PASS' : 'FAIL'}  ${msg}`); if (!cond) failures++ }

await db.exec(`
  create schema auth;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
  create role anon nologin; create role authenticated nologin;
  grant usage on schema public to anon, authenticated;
  grant usage on schema auth to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
  -- Worst case for a new Supabase project: no automatic table grants and no default function execute.
  alter default privileges in schema public revoke execute on functions from public;
  create publication supabase_realtime;
`)
const schema = read('./schema.sql').replace('create extension if not exists pgcrypto;', '')
await db.exec(schema)
await db.exec(schema) // must be safe to run twice
await db.exec(read('./seed.sql'))
await db.exec(read('./seed.sql'))
ok(true, 'schema and seed run twice without errors')

const H = '11111111-1111-1111-1111-111111111111', F = '22222222-2222-2222-2222-222222222222'
const S = '33333333-3333-3333-3333-333333333333', X = '44444444-4444-4444-4444-444444444444'
const L = '55555555-5555-5555-5555-555555555555'
await db.exec(`insert into auth.users values ('${H}'),('${F}'),('${S}'),('${X}'),('${L}')`)

async function as(uid, sql, params = []) {
  await db.exec(`reset role; select set_config('test.uid', '${uid}', false); set role authenticated;`)
  try { return await db.query(sql, params) } finally { await db.exec('reset role') }
}
async function fails(uid, sql, params = []) {
  try { await as(uid, sql, params); return false } catch { return true }
}

const cat = await as(X, `select count(*)::int n from menu_items`)
ok(cat.rows[0].n === 126, `catalogue readable (${cat.rows[0].n} menu items)`)

await as(H, `insert into profiles (id,name,fruity,sour,bitter,roasty,diet) values ($1,'Asha',5,3,1,0,'veg')`, [H])
await as(F, `insert into profiles (id,name,fruity,sour,bitter,roasty,diet,allergies) values ($1,'Neel',2,1,3,4,'nonveg','{nuts}')`, [F])
ok(await fails(F, `insert into profiles (id,name) values ($1,'Fake')`, [H]), 'cannot create a profile for someone else')

const night = (await as(H, `select create_night('Asha''s Friday crew', (now() at time zone 'Asia/Kolkata')::date, '8:30 PM', 8, array['copperline','hopshed','kettle-kiln']) id`)).rows[0].id
ok(!!night, 'host creates a night')
ok((await as(F, `select * from nights where id = $1`, [night])).rows.length === 0, 'a stranger cannot read the night before joining')
const prev = (await as(F, `select * from night_preview($1)`, [night])).rows[0]
ok(prev.host_name === 'Asha' && prev.members === 1, 'link preview shows host and crew size')
await as(F, `select join_night($1)`, [night])
await as(F, `select cast_vote($1,'hopshed')`, [night])
await as(F, `select cast_vote($1,'copperline')`, [night]) // changes their vote
ok(await fails(F, `select cast_vote($1,'saltmarsh')`, [night]), 'cannot vote for a brewery off the shortlist')
ok(await fails(F, `insert into votes (night_id, member_id, brewery_id) select $1, id, 'hopshed' from night_members where night_id = $1`, [night]), 'cannot write votes directly')
await as(H, `select cast_vote($1,'copperline')`, [night])
ok(await fails(F, `select demo_fill($1)`, [night]), 'only the host can fill demo friends')
await as(H, `select demo_fill($1)`, [night])
const votes = (await as(F, `select brewery_id, count(*)::int n from votes where night_id = $1 group by 1 order by 2 desc`, [night])).rows
ok(votes.reduce((a, r) => a + r.n, 0) === 6, `6 votes in (${JSON.stringify(votes)})`)
ok((await as(F, `select name from profiles where id = $1`, [H])).rows.length === 1, 'crew members can see each other\'s taste')
ok((await as(X, `select name from profiles where id = $1`, [H])).rows.length === 0, 'strangers cannot see profiles')

ok(await fails(F, `select close_vote($1)`, [night]), 'only the host closes the vote')
const winner = (await as(H, `select close_vote($1) w`, [night])).rows[0].w
ok(winner === 'copperline', `winner is ${winner}`)
ok(await fails(F, `select cast_vote($1,'hopshed')`, [night]), 'no voting after close')
const booking = (await as(H, `select request_booking($1,'indoor','none') id`, [night])).rows[0].id
ok((await as(H, `select request_booking($1,'indoor','none') id`, [night])).rows[0].id === booking, 'a second booking request returns the same booking')
ok(await fails(H, `select request_booking($1,'<script>','none')`, [night]), 'seating outside the list refused')
const bk = (await as(F, `select * from bookings where id = $1`, [booking])).rows[0]
ok(bk.status === 'requested' && bk.party_size === 8, `booking requested, taste "${bk.taste}", mix ${JSON.stringify(bk.taste_mix)}`)

await as(F, `select add_order($1,'copperline-f3',1)`, [booking])
await as(H, `select add_order($1,'copperline-f2',2)`, [booking])
ok(await fails(X, `select add_order($1,'copperline-f2',1)`, [booking]), 'a stranger cannot add to the pass')
ok(await fails(F, `select add_order($1,'hopshed-f1',1)`, [booking]), 'cannot order from another brewery\'s menu')
const pre = (await as(F, `select status, round from order_lines where booking_id = $1`, [booking])).rows
ok(pre.length === 2 && pre.every((r) => r.status === 'pre'), 'pre-order lines saved')

ok(!(await as(S, `select console_unlock('copperline','change-me') u`)).rows[0].u, 'default PIN never unlocks the console')
await db.exec(`update app_config set staff_pin = '432198'`)
ok(!(await as(S, `select console_unlock('copperline','0000') u`)).rows[0].u, 'wrong PIN refused')
ok((await as(S, `select console_unlock('copperline','432198') u`)).rows[0].u, 'right PIN unlocks the console')
for (let i = 0; i < 5; i++) await as(X, `select console_unlock('copperline','000000')`).catch(() => {})
ok(await fails(X, `select console_unlock('copperline','432198')`), 'after 5 wrong PINs even the right one is locked out')
ok(await fails(H, `select create_night('x', (now() at time zone 'Asia/Kolkata')::date, '25:99 PM', 4, array['copperline'])`), 'junk time slot refused')
ok(await fails(H, `select create_night('x', (now() at time zone 'Asia/Kolkata')::date + 60, '8:00 PM', 4, array['copperline'])`), 'date far ahead refused')
ok(await fails(H, `select create_night('x', (now() at time zone 'Asia/Kolkata')::date, '8:00 PM', 4, array['not-a-brewery'])`), 'unknown brewery refused')
ok(await fails(S, `select staff_pin from app_config`), 'nobody can read the PIN through the API')
const consoleRows = (await as(S, `select count(*)::int n from bookings where brewery_id = 'copperline'`)).rows[0].n
ok(consoleRows === 6, `console sees its 6 bookings (5 sample + the crew)`)
ok((await as(S, `select count(*)::int n from bookings where brewery_id = 'hopshed'`)).rows[0].n === 0, 'console cannot see another brewery')
ok(await fails(F, `select staff_set_booking($1,'seated')`, [booking]), 'a guest cannot seat themselves')

await as(S, `select staff_set_booking($1,'confirmed')`, [booking])
await as(S, `select staff_set_booking($1,'seated')`, [booking])
const sent = (await as(F, `select status from order_lines where booking_id = $1`, [booking])).rows
ok(sent.every((r) => r.status === 'sent'), 'seating sends the pre-order to the bar')
ok((await as(F, `select status from nights where id = $1`, [night])).rows[0].status === 'live', 'night goes live')
await as(F, `select add_order($1,'copperline-b1',1)`, [booking])
const line = (await as(F, `select id, status, round from order_lines where booking_id = $1 and item_id = 'copperline-b1'`, [booking])).rows[0]
ok(line.status === 'sent' && line.round >= 1, 'an order at the table goes straight to the bar')
ok(await fails(F, `update order_lines set status = 'served' where id = $1`, [line.id]), 'a guest cannot mark their own order served')

// bill splitting: "I had some"
await as(H, `select share_line($1, true)`, [line.id])
await as(H, `select share_line($1, true)`, [line.id]) // twice keeps one share
ok((await as(F, `select count(*)::int n from line_shares where line_id = $1`, [line.id])).rows[0].n === 1, 'a crew member can share a dish (and only once)')
ok(await fails(F, `select share_line($1, true)`, [line.id]), 'you cannot share your own order')
ok(await fails(X, `select share_line($1, true)`, [line.id]), 'a stranger cannot share a dish')
ok(await fails(X, `select count(*) from line_shares`) || (await as(X, `select count(*)::int n from line_shares`)).rows[0].n === 0, 'strangers cannot see shares')
ok(await fails(H, `insert into line_shares (line_id, member_id) select $1, id from night_members where user_id = $2`, [line.id, F]), 'nobody writes shares directly (cannot add someone else)')
await as(H, `select share_line($1, false)`, [line.id])
ok((await as(F, `select count(*)::int n from line_shares where line_id = $1`, [line.id])).rows[0].n === 0, 'unsharing removes only your share')
await as(H, `select share_line($1, true)`, [line.id])
const b1 = '99999999-0000-0000-0000-000000000001'
await as(F, `select add_order($1,'copperline-b4',1,$2)`, [booking, b1])
await as(F, `select add_order($1,'copperline-b5',1,$2)`, [booking, b1])
ok((await as(F, `select count(*)::int n from order_lines where batch = $1`, [b1])).rows[0].n === 2, 'one repeat action shares one batch id')

const call = (await as(F, `select call_staff($1,'bill') id`, [booking])).rows[0].id
ok((await as(F, `select call_staff($1,'bill') id`, [booking])).rows[0].id === call, 'a second bill request reuses the open call')
ok((await as(S, `select count(*)::int n from table_calls where booking_id = $1 and done_at is null`, [booking])).rows[0].n === 1, 'staff see the open call')
ok(await fails(X, `select call_staff($1,'water')`, [booking]), 'a stranger cannot call staff for this table')
ok(await fails(F, `select staff_clear_call($1)`, [call]), 'a guest cannot clear a call')
await as(S, `select staff_clear_call($1)`, [call])
ok((await as(F, `select done_at from table_calls where id = $1`, [call])).rows[0].done_at !== null, 'staff clear the call')
await as(S, `select staff_set_line($1,'preparing')`, [line.id])
await as(S, `select staff_set_line($1,'served')`, [line.id])
const hs = (await as(H, `select * from stamps`)).rows, fs = (await as(F, `select * from stamps`)).rows
ok(hs.length === 1 && fs.length === 1 && hs[0].kind === 'first', 'serving stamps every signed-in crew member (first visit)')
ok(await fails(S, `select staff_set_line($1,'preparing')`, [line.id]), 'a served item cannot go back to preparing')
ok(await fails(S, `select staff_set_booking($1,'confirmed')`, [booking]), 'a seated table cannot go back to confirmed')
ok((await as(F, `select * from stamps where user_id = $1`, [H])).rows.length === 0, 'stamps are private')
await as(S, `select staff_set_line(id,'served') from order_lines where booking_id = $1 and status <> 'served'`, [booking])
ok((await as(H, `select count(*)::int n from stamps`)).rows[0].n === 1, 'one stamp per night, however many orders')

// under-age / no-alcohol guard
await as(X, `insert into profiles (id,name,adult) values ($1,'Teen',false)`, [X])
await as(X, `select join_night($1)`, [night])
ok(await fails(X, `select add_order($1,'copperline-b2',1)`, [booking]), 'under-age guest cannot order beer')
ok(!(await fails(X, `select add_order($1,'copperline-s1',1)`, [booking])), 'under-age guest can order a soft drink')

await as(S, `select staff_set_booking($1,'closed')`, [booking])
ok((await as(H, `select status from nights where id = $1`, [night])).rows[0].status === 'done', 'closing the table ends the night')
await as(L, `insert into profiles (id,name) values ($1,'Late')`, [L])
ok(await fails(L, `select join_night($1)`, [night]), 'a newcomer cannot join a finished night')
ok((await as(L, `select * from nights where id = $1`, [night])).rows.length === 0, 'a newcomer still cannot read a finished night')
ok(!(await fails(F, `select join_night($1)`, [night])), 'a crew member can still reopen a finished night')

// event RSVPs
const seats0 = (await as(H, `select seats_left from events where id = 'ev1'`)).rows[0].seats_left
const code = (await as(H, `select rsvp('ev1', true) c`)).rows[0].c
ok(/^[0-9A-F]{6}$/.test(code), `RSVP returns a ticket code (${code})`)
ok((await as(H, `select rsvp('ev1', true) c`)).rows[0].c === code, 'RSVP twice keeps one ticket')
ok((await as(H, `select seats_left from events where id = 'ev1'`)).rows[0].seats_left === seats0 - 1, 'RSVP takes one seat')
ok((await as(F, `select count(*)::int n from event_rsvps`)).rows[0].n === 0, 'tickets are private')
ok(await fails(X, `select rsvp('ev3', true)`), 'under-age guest cannot RSVP to a tasting')
await as(H, `select rsvp('ev1', false)`)
ok((await as(H, `select seats_left from events where id = 'ev1'`)).rows[0].seats_left === seats0, 'cancelling gives the seat back')
ok(await fails(H, `insert into event_rsvps values ('ev2', $1, 'X')`, [H]), 'cannot write RSVPs directly')

// quick entry (name only) and a real delete
const Q = '66666666-6666-6666-6666-666666666666'
await db.exec(`insert into auth.users values ('${Q}')`)
await as(Q, `insert into profiles (id,name,taste_set) values ($1,'Meera',false)`, [Q])
ok((await as(Q, `select taste_set from profiles where id = $1`, [Q])).rows[0].taste_set === false, 'quick entry saves a profile without a taste')
ok((await as(H, `select taste_set from profiles where id = $1`, [H])).rows[0].taste_set === true, 'existing profiles count as tasted')
const qNight = (await as(H, `select create_night('Quick crew', (now() at time zone 'Asia/Kolkata')::date, '8:00 PM', 4, array['copperline','hopshed']) id`)).rows[0].id
await as(Q, `select join_night($1)`, [qNight])
await as(Q, `select cast_vote($1, 'hopshed')`, [qNight])
ok((await as(Q, `select count(*)::int n from votes where night_id = $1`, [qNight])).rows[0].n === 1, 'a quick-entry guest can join and vote')
ok(await fails('', `select delete_me()`), 'delete_me refuses without a session')
const qSeats = (await as(Q, `select seats_left from events where id = 'ev1'`)).rows[0].seats_left
await as(Q, `select rsvp('ev1', true)`)
const qOwn = (await as(Q, `select create_night('Meera hosts', (now() at time zone 'Asia/Kolkata')::date, '8:00 PM', 4, array['copperline']) id`)).rows[0].id
await as(Q, `select delete_me()`)
await db.exec('reset role')
const left = (await db.query(`select
  (select count(*) from auth.users where id = $1)::int u, (select count(*) from profiles where id = $1)::int p,
  (select count(*) from night_members where user_id = $1)::int m, (select count(*) from event_rsvps where user_id = $1)::int r,
  (select count(*) from nights where id = $2)::int n, (select count(*) from votes where night_id = $3)::int v`, [Q, qOwn, qNight])).rows[0]
ok(left.u + left.p + left.m + left.r + left.n === 0, 'delete_me removes the user, profile, memberships, tickets and hosted nights')
ok(left.v === 0, 'delete_me removes their votes')
ok((await db.query(`select seats_left from events where id = 'ev1'`)).rows[0].seats_left === qSeats, 'delete_me gives event seats back')
ok((await db.query(`select count(*)::int n from nights where id = $1`, [qNight])).rows[0].n === 1, 'other crews keep their nights')

console.log(failures ? `\n${failures} FAILED` : '\nALL PASS')
process.exit(failures ? 1 : 0)
