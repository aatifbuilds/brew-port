-- Brew Port MVP schema. Safe to run again: tables are kept, functions and policies are replaced.
-- Model: the public can only READ through row-level security; every write goes through a
-- security-definer function below that checks who is calling.

create extension if not exists pgcrypto;

-- ---------- Catalogue (public read) ----------
create table if not exists public.breweries (
  id text primary key,
  name text not null,
  area text not null,
  tagline text not null,
  vibe text[] not null default '{}',
  price_band int not null default 2,
  hours text not null,
  tonight text,
  brand jsonb not null default '{}',
  cutoff_minutes int not null default 60,
  sort int not null default 0
);

create table if not exists public.menu_items (
  id text primary key,
  brewery_id text not null references public.breweries(id) on delete cascade,
  name text not null,
  kind text not null check (kind in ('beer','food','soft')),
  style text,
  abv numeric,
  note text not null default '',
  fruity int not null default 0, sour int not null default 0,
  bitter int not null default 0, roasty int not null default 0,
  diet text not null default 'veg' check (diet in ('veg','egg','nonveg')),
  spice int not null default 0,
  allergens text[] not null default '{}',
  price int not null,
  signature boolean not null default false,
  pairs_with text[] not null default '{}',
  sort int not null default 0
);

create table if not exists public.events (
  id text primary key,
  brewery_id text not null references public.breweries(id) on delete cascade,
  title text not null,
  kind text not null,
  starts_at timestamptz not null,
  price int not null default 0,
  seats_left int not null default 20,
  alcohol boolean not null default false
);

-- ---------- People ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  adult boolean not null default true,
  fruity int not null default 3 check (fruity between 0 and 5),
  sour int not null default 2 check (sour between 0 and 5),
  bitter int not null default 2 check (bitter between 0 and 5),
  roasty int not null default 2 check (roasty between 0 and 5),
  diet text not null default 'nonveg' check (diet in ('veg','egg','nonveg')),
  spice int not null default 2 check (spice between 0 and 3),
  allergies text[] not null default '{}',
  no_alcohol boolean not null default false,
  created_at timestamptz not null default now()
);

-- ---------- Nights, crews, votes ----------
create table if not exists public.nights (
  id uuid primary key default gen_random_uuid(),
  host uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 60),
  night_date date not null,
  slot text not null,
  party_size int not null check (party_size between 2 and 30),
  shortlist text[] not null,
  deadline timestamptz not null,
  status text not null default 'voting' check (status in ('voting','closed','booked','live','done')),
  winner text references public.breweries(id),
  created_at timestamptz not null default now()
);

create table if not exists public.night_members (
  id uuid primary key default gen_random_uuid(),
  night_id uuid not null references public.nights(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  demo boolean not null default false,
  joined_at timestamptz not null default now(),
  unique (night_id, user_id)
);

create table if not exists public.votes (
  night_id uuid not null references public.nights(id) on delete cascade,
  member_id uuid not null references public.night_members(id) on delete cascade,
  brewery_id text not null references public.breweries(id),
  voted_at timestamptz not null default now(),
  primary key (night_id, member_id)
);

-- ---------- Bookings, orders, stamps ----------
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  night_id uuid references public.nights(id) on delete cascade,
  brewery_id text not null references public.breweries(id),
  group_name text not null,
  party_size int not null,
  booked_for date not null,
  slot text not null,
  seating text not null default 'any',
  occasion text not null default 'none',
  taste text not null default '',
  taste_mix jsonb not null default '{}',
  visits int not null default 1,
  preorder_note text,
  status text not null default 'requested' check (status in ('requested','confirmed','seated','closed','declined')),
  sample boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.order_lines (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  member_id uuid references public.night_members(id) on delete set null,
  member_name text not null,
  item_id text not null references public.menu_items(id),
  qty int not null default 1 check (qty between 1 and 12),
  round int not null default 0,
  status text not null default 'pre' check (status in ('pre','sent','preparing','served')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.stamps (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  brewery_id text not null references public.breweries(id),
  stamp_date date not null default current_date,
  kind text not null default 'visit',
  night_id uuid references public.nights(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (user_id, night_id)
);

create table if not exists public.staff (
  user_id uuid not null references auth.users(id) on delete cascade,
  brewery_id text not null references public.breweries(id),
  primary key (user_id, brewery_id)
);

-- Private config: no policy, so nobody can read it through the API.
create table if not exists public.app_config (
  id int primary key default 1 check (id = 1),
  staff_pin text not null default 'change-me'
);
insert into public.app_config (id) values (1) on conflict do nothing;

-- Upgrades for databases created by an earlier version of this file.
alter table public.stamps drop constraint if exists stamps_user_id_brewery_id_stamp_date_key;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'stamps_user_id_night_id_key') then
    alter table public.stamps add constraint stamps_user_id_night_id_key unique (user_id, night_id);
  end if;
end $$;
-- 6. one booking per night, even under a double tap
alter table public.order_lines add column if not exists batch uuid;
create unique index if not exists bookings_one_per_night on public.bookings (night_id) where night_id is not null;
-- 1. console unlock attempts (no policy: invisible to the API)
create table if not exists public.console_attempts (
  id bigserial primary key,
  user_id uuid,
  ok boolean not null,
  at timestamptz not null default now()
);

-- ---------- Helpers ----------
create or replace function public.is_member(n uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from night_members where night_id = n and user_id = auth.uid());
$$;

create or replace function public.is_staff(b text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from staff where brewery_id = b and user_id = auth.uid());
$$;

create or replace function public.can_see_booking(bk uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from bookings b
    where b.id = bk and ((b.night_id is not null and is_member(b.night_id)) or is_staff(b.brewery_id))
  );
$$;

create or replace function public.shares_night(other uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select other = auth.uid() or exists (
    select 1 from night_members a join night_members b on a.night_id = b.night_id
    where a.user_id = auth.uid() and b.user_id = other
  );
$$;

create or replace function public.my_member(n uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select id from night_members where night_id = n and user_id = auth.uid();
$$;

-- ---------- Row-level security: read only ----------
alter table public.breweries enable row level security;
alter table public.menu_items enable row level security;
alter table public.events enable row level security;
alter table public.profiles enable row level security;
alter table public.nights enable row level security;
alter table public.night_members enable row level security;
alter table public.votes enable row level security;
alter table public.bookings enable row level security;
alter table public.order_lines enable row level security;
alter table public.stamps enable row level security;
alter table public.staff enable row level security;
alter table public.app_config enable row level security;

drop policy if exists read_breweries on public.breweries;
create policy read_breweries on public.breweries for select using (true);
drop policy if exists read_menu on public.menu_items;
create policy read_menu on public.menu_items for select using (true);
drop policy if exists read_events on public.events;
create policy read_events on public.events for select using (true);

drop policy if exists read_profiles on public.profiles;
create policy read_profiles on public.profiles for select to authenticated using (shares_night(id));
drop policy if exists insert_own_profile on public.profiles;
create policy insert_own_profile on public.profiles for insert to authenticated with check (id = auth.uid());
drop policy if exists update_own_profile on public.profiles;
create policy update_own_profile on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
drop policy if exists delete_own_profile on public.profiles;
create policy delete_own_profile on public.profiles for delete to authenticated using (id = auth.uid());

drop policy if exists read_nights on public.nights;
create policy read_nights on public.nights for select to authenticated
  using (is_member(id) or exists (select 1 from bookings b where b.night_id = nights.id and is_staff(b.brewery_id)));
drop policy if exists read_members on public.night_members;
create policy read_members on public.night_members for select to authenticated
  using (is_member(night_id) or exists (select 1 from bookings b where b.night_id = night_members.night_id and is_staff(b.brewery_id)));
drop policy if exists read_votes on public.votes;
create policy read_votes on public.votes for select to authenticated using (is_member(night_id));
drop policy if exists read_bookings on public.bookings;
create policy read_bookings on public.bookings for select to authenticated
  using ((night_id is not null and is_member(night_id)) or is_staff(brewery_id));
drop policy if exists read_lines on public.order_lines;
create policy read_lines on public.order_lines for select to authenticated using (can_see_booking(booking_id));
drop policy if exists read_stamps on public.stamps;
create policy read_stamps on public.stamps for select to authenticated using (user_id = auth.uid());
drop policy if exists read_staff on public.staff;
create policy read_staff on public.staff for select to authenticated using (user_id = auth.uid());

-- Explicit grants (new Supabase projects no longer expose tables to the API automatically).
grant usage on schema public to anon, authenticated;
grant select on public.breweries, public.menu_items, public.events to anon, authenticated;
grant select on public.profiles, public.nights, public.night_members, public.votes, public.bookings,
  public.order_lines, public.stamps, public.staff to authenticated;
grant insert, update, delete on public.profiles to authenticated;

revoke insert, update, delete on public.breweries, public.menu_items, public.events, public.nights,
  public.night_members, public.votes, public.bookings, public.order_lines, public.stamps,
  public.staff, public.app_config from anon, authenticated;
revoke select on public.app_config from anon, authenticated;
alter table public.console_attempts enable row level security;
revoke all on public.console_attempts from anon, authenticated;

-- ---------- Write functions ----------
create or replace function public.night_preview(p_night uuid)
returns table (title text, host_name text, members int, status text, night_date date, slot text)
language sql stable security definer set search_path = public as $$
  select n.title,
         (select m.name from night_members m where m.night_id = n.id and m.user_id = n.host),
         (select count(*)::int from night_members m where m.night_id = n.id),
         n.status, n.night_date, n.slot
  from nights n where n.id = p_night;
$$;

create or replace function public.create_night(p_title text, p_date date, p_slot text, p_size int, p_shortlist text[])
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_name text;
begin
  if auth.uid() is null then raise exception 'sign in first'; end if;
  select name into v_name from profiles where id = auth.uid();
  if v_name is null then raise exception 'make a profile first'; end if;
  if (select count(*) from nights where host = auth.uid() and created_at > now() - interval '1 day') >= 20 then
    raise exception 'too many nights today';
  end if;
  if array_length(p_shortlist, 1) is null or array_length(p_shortlist, 1) > 4 then
    raise exception 'pick 1 to 4 breweries';
  end if;
  if exists (select 1 from unnest(p_shortlist) b where b not in (select id from breweries)) then
    raise exception 'unknown brewery on the shortlist';
  end if;
  if p_slot !~ '^(1[0-2]|[1-9]):[0-5][0-9] (AM|PM)$' then raise exception 'pick a time from the list'; end if;
  if p_date < (now() at time zone 'Asia/Kolkata')::date or p_date > (now() at time zone 'Asia/Kolkata')::date + 14 then
    raise exception 'pick a date in the next two weeks';
  end if;
  insert into nights (host, title, night_date, slot, party_size, shortlist, deadline)
  values (auth.uid(), left(trim(p_title), 60), p_date, p_slot, p_size, p_shortlist,
          (p_date::timestamp + time '18:00') at time zone 'Asia/Kolkata')
  returning id into v_id;
  insert into night_members (night_id, user_id, name) values (v_id, auth.uid(), v_name);
  return v_id;
end $$;

create or replace function public.join_night(p_night uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_name text;
begin
  if auth.uid() is null then raise exception 'sign in first'; end if;
  select name into v_name from profiles where id = auth.uid();
  if v_name is null then raise exception 'make a profile first'; end if;
  if not exists (select 1 from nights where id = p_night) then raise exception 'night not found'; end if;
  -- A finished night is closed to newcomers; people already in the crew can still open it.
  if (select status from nights where id = p_night) = 'done'
     and not exists (select 1 from night_members where night_id = p_night and user_id = auth.uid()) then
    raise exception 'this night has ended';
  end if;
  if (select count(*) from night_members where night_id = p_night) >= 30 then raise exception 'crew is full'; end if;
  insert into night_members (night_id, user_id, name) values (p_night, auth.uid(), v_name)
  on conflict (night_id, user_id) do update set name = excluded.name
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.cast_vote(p_night uuid, p_brewery text)
returns void language plpgsql security definer set search_path = public as $$
declare v_member uuid;
begin
  v_member := my_member(p_night);
  if v_member is null then raise exception 'join the night first'; end if;
  if not exists (select 1 from nights where id = p_night and status = 'voting' and p_brewery = any(shortlist)) then
    raise exception 'voting is closed or that brewery is not on the list';
  end if;
  insert into votes (night_id, member_id, brewery_id) values (p_night, v_member, p_brewery)
  on conflict (night_id, member_id) do update set brewery_id = excluded.brewery_id, voted_at = now();
end $$;

create or replace function public.demo_fill(p_night uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_names text[] := array['Dev','Meera','Kabir','Riya','Sana','Arjun'];
        v_short text[]; v_m uuid; i int; v_have int;
begin
  if not exists (select 1 from nights where id = p_night and host = auth.uid() and status = 'voting') then
    raise exception 'only the host can do this while voting is open';
  end if;
  select shortlist into v_short from nights where id = p_night;
  select count(*) into v_have from night_members where night_id = p_night and demo;
  if v_have >= 6 then return; end if;
  for i in (v_have + 1)..least(v_have + 4, 6) loop
    insert into night_members (night_id, name, demo) values (p_night, v_names[i], true) returning id into v_m;
    insert into votes (night_id, member_id, brewery_id)
    values (p_night, v_m, v_short[1 + (case when i % 3 = 0 and array_length(v_short,1) > 1 then 1 else 0 end)]);
  end loop;
end $$;

create or replace function public.close_vote(p_night uuid)
returns text language plpgsql security definer set search_path = public as $$
declare v_winner text; v_short text[];
begin
  if not exists (select 1 from nights where id = p_night and host = auth.uid()) then raise exception 'only the host can close the vote'; end if;
  select shortlist into v_short from nights where id = p_night;
  select s.b into v_winner
  from unnest(v_short) with ordinality as s(b, ord)
  left join votes v on v.night_id = p_night and v.brewery_id = s.b
  group by s.b, s.ord order by count(v.member_id) desc, s.ord asc limit 1;
  update nights set status = 'closed', winner = v_winner where id = p_night and status = 'voting';
  return v_winner;
end $$;

create or replace function public.request_booking(p_night uuid, p_seating text, p_occasion text)
returns uuid language plpgsql security definer set search_path = public as $$
declare n nights%rowtype; v_id uuid; v_mix jsonb; v_taste text; v_host text; v_visits int;
begin
  select * into n from nights where id = p_night and host = auth.uid();
  if n.id is null then raise exception 'only the host can book'; end if;
  if n.winner is null then raise exception 'close the vote first'; end if;
  if coalesce(p_seating,'indoor') not in ('indoor','outdoor','screen','any') or coalesce(p_occasion,'none') not in ('none','birthday','team') then
    raise exception 'pick seating and occasion from the list';
  end if;
  select id into v_id from bookings where night_id = p_night;
  if v_id is not null then return v_id; end if;
  select jsonb_build_object(
    'fruity', coalesce(round(avg(p.fruity),1),0), 'sour', coalesce(round(avg(p.sour),1),0),
    'bitter', coalesce(round(avg(p.bitter),1),0), 'roasty', coalesce(round(avg(p.roasty),1),0),
    'veg', count(*) filter (where p.diet = 'veg'), 'no_alcohol', count(*) filter (where p.no_alcohol),
    'allergies', coalesce((select jsonb_agg(distinct a) from night_members m2 join profiles p2 on p2.id = m2.user_id, unnest(p2.allergies) a where m2.night_id = p_night), '[]'::jsonb))
  into v_mix
  from night_members m join profiles p on p.id = m.user_id where m.night_id = p_night;
  v_taste := concat_ws(', ',
    case when (v_mix->>'fruity')::numeric >= 3 then 'Hazy, fruity' end,
    case when (v_mix->>'sour')::numeric >= 3 then 'sour' end,
    case when (v_mix->>'bitter')::numeric >= 3 then 'hoppy' end,
    case when (v_mix->>'roasty')::numeric >= 3 then 'stout, roasty' end);
  if v_taste = '' then v_taste := 'Lager, wheat'; end if;
  select name into v_host from night_members where night_id = p_night and user_id = auth.uid();
  select count(distinct stamp_date) + 1 into v_visits from stamps where user_id = auth.uid() and brewery_id = n.winner;
  insert into bookings (night_id, brewery_id, group_name, party_size, booked_for, slot, seating, occasion, taste, taste_mix, visits)
  values (p_night, n.winner, n.title, greatest(n.party_size, (select count(*) from night_members where night_id = p_night)::int),
          n.night_date, n.slot, coalesce(p_seating,'any'), coalesce(p_occasion,'none'), v_taste, v_mix, v_visits)
  returning id into v_id;
  update nights set status = 'booked' where id = p_night;
  return v_id;
end $$;

drop function if exists public.add_order(uuid, text, int);
create or replace function public.add_order(p_booking uuid, p_item text, p_qty int default 1, p_batch uuid default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare b bookings%rowtype; v_member uuid; v_name text; v_round int; v_id uuid; v_status text;
begin
  select * into b from bookings where id = p_booking;
  if b.id is null or b.night_id is null then raise exception 'booking not found'; end if;
  v_member := my_member(b.night_id);
  if v_member is null then raise exception 'join the night first'; end if;
  if b.status in ('closed','declined') then raise exception 'this table is closed'; end if;
  if not exists (select 1 from menu_items where id = p_item and brewery_id = b.brewery_id) then raise exception 'not on this menu'; end if;
  if exists (select 1 from menu_items i join profiles p on p.id = auth.uid() where i.id = p_item and i.kind = 'beer' and (not p.adult or p.no_alcohol)) then
    raise exception 'alcohol is not available on your profile';
  end if;
  if (select count(*) from order_lines where booking_id = p_booking) >= 200 then raise exception 'too many items'; end if;
  select name into v_name from night_members where id = v_member;
  v_status := case when b.status = 'seated' then 'sent' else 'pre' end;
  v_round := case when b.status <> 'seated' then 0
    when exists (select 1 from order_lines where booking_id = p_booking and round > 0 and created_at > now() - interval '2 minutes')
      then (select max(round) from order_lines where booking_id = p_booking)
    else (select coalesce(max(round), 0) + 1 from order_lines where booking_id = p_booking) end;
  insert into order_lines (booking_id, member_id, member_name, item_id, qty, round, status, batch)
  values (p_booking, v_member, v_name, p_item, greatest(1, least(coalesce(p_qty,1), 12)), v_round, v_status, coalesce(p_batch, gen_random_uuid()))
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.remove_order(p_line uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  delete from order_lines l using bookings b, nights n
  where l.id = p_line and b.id = l.booking_id and n.id = b.night_id
    and l.status in ('pre','sent')
    and (l.member_id = my_member(b.night_id) or n.host = auth.uid());
end $$;

create or replace function public.console_unlock(p_brewery text, p_pin text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return false; end if;
  if (select count(*) from console_attempts where user_id = auth.uid() and not ok and at > now() - interval '15 minutes') >= 5
     or (select count(*) from console_attempts where not ok and at > now() - interval '10 minutes') >= 30 then
    raise exception 'Too many wrong PINs. Try again in 15 minutes.';
  end if;
  if not exists (select 1 from app_config where staff_pin = p_pin and staff_pin <> 'change-me' and char_length(staff_pin) >= 6) then
    insert into console_attempts (user_id, ok) values (auth.uid(), false);
    return false;
  end if;
  insert into console_attempts (user_id, ok) values (auth.uid(), true);
  insert into staff (user_id, brewery_id) values (auth.uid(), p_brewery) on conflict do nothing;
  return true;
end $$;

create or replace function public.staff_set_booking(p_booking uuid, p_status text)
returns void language plpgsql security definer set search_path = public as $$
declare b bookings%rowtype;
begin
  select * into b from bookings where id = p_booking;
  if b.id is null or not is_staff(b.brewery_id) then raise exception 'staff only'; end if;
  if not ((b.status = 'requested' and p_status in ('confirmed','declined'))
       or (b.status = 'confirmed' and p_status in ('seated','declined'))
       or (b.status = 'seated' and p_status = 'closed')) then
    raise exception 'This table is already %', b.status;
  end if;
  update bookings set status = p_status where id = p_booking;
  if p_status = 'seated' then
    update order_lines set status = 'sent', round = 1, updated_at = now() where booking_id = p_booking and status = 'pre';
    update nights set status = 'live' where id = b.night_id;
  elsif p_status = 'closed' then
    update nights set status = 'done' where id = b.night_id;
  end if;
end $$;

create or replace function public.staff_set_line(p_line uuid, p_status text)
returns void language plpgsql security definer set search_path = public as $$
declare v_brewery text; v_from text;
begin
  select b.brewery_id, l.status into v_brewery, v_from from order_lines l join bookings b on b.id = l.booking_id where l.id = p_line and b.status = 'seated';
  if v_brewery is null or not is_staff(v_brewery) then raise exception 'staff only, and the table must be seated'; end if;
  if not ((v_from = 'sent' and p_status = 'preparing') or (v_from = 'preparing' and p_status = 'served') or (v_from = 'sent' and p_status = 'served')) then
    raise exception 'This item is already %', v_from;
  end if;
  update order_lines set status = p_status, updated_at = now() where id = p_line;
end $$;

-- A served order stamps every signed-in member of that night's crew (one per brewery per day).
create or replace function public.stamp_on_serve() returns trigger
language plpgsql security definer set search_path = public as $$
declare b bookings%rowtype; v_first boolean;
begin
  if new.status = 'served' and old.status is distinct from 'served' then
    select * into b from bookings where id = new.booking_id;
    if b.night_id is not null then
      insert into stamps (user_id, brewery_id, kind, night_id)
      select m.user_id, b.brewery_id,
             case when exists (select 1 from stamps s where s.user_id = m.user_id and s.brewery_id = b.brewery_id) then 'visit' else 'first' end,
             b.night_id
      from night_members m where m.night_id = b.night_id and m.user_id is not null
      on conflict (user_id, night_id) do nothing;
    end if;
  end if;
  return new;
end $$;

drop trigger if exists trg_stamp_on_serve on public.order_lines;
create trigger trg_stamp_on_serve after update of status on public.order_lines
for each row execute function public.stamp_on_serve();

revoke execute on function public.stamp_on_serve() from public, anon, authenticated;
revoke execute on function public.night_preview(uuid), public.create_night(text,date,text,int,text[]),
  public.join_night(uuid), public.cast_vote(uuid,text), public.demo_fill(uuid), public.close_vote(uuid),
  public.request_booking(uuid,text,text), public.add_order(uuid,text,int,uuid), public.remove_order(uuid),
  public.console_unlock(text,text), public.staff_set_booking(uuid,text), public.staff_set_line(uuid,text)
  from public, anon;
grant execute on function public.is_member(uuid), public.is_staff(text), public.can_see_booking(uuid),
  public.shares_night(uuid), public.my_member(uuid) to anon, authenticated;
grant execute on function public.night_preview(uuid), public.create_night(text,date,text,int,text[]),
  public.join_night(uuid), public.cast_vote(uuid,text), public.demo_fill(uuid), public.close_vote(uuid),
  public.request_booking(uuid,text,text), public.add_order(uuid,text,int,uuid), public.remove_order(uuid),
  public.console_unlock(text,text), public.staff_set_booking(uuid,text), public.staff_set_line(uuid,text)
  to authenticated;

-- ---------- Calls to staff (water, help, the bill) ----------
create table if not exists public.table_calls (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  member_name text not null,
  reason text not null check (reason in ('water','help','bill')),
  created_at timestamptz not null default now(),
  done_at timestamptz
);
alter table public.table_calls enable row level security;
drop policy if exists read_calls on public.table_calls;
create policy read_calls on public.table_calls for select to authenticated using (can_see_booking(booking_id));
grant select on public.table_calls to authenticated;
revoke insert, update, delete on public.table_calls from anon, authenticated;

create or replace function public.call_staff(p_booking uuid, p_reason text)
returns uuid language plpgsql security definer set search_path = public as $$
declare b bookings%rowtype; v_member uuid; v_name text; v_id uuid;
begin
  select * into b from bookings where id = p_booking;
  if b.id is null or b.night_id is null then raise exception 'booking not found'; end if;
  v_member := my_member(b.night_id);
  if v_member is null then raise exception 'join the night first'; end if;
  if b.status <> 'seated' then raise exception 'You can call staff once you are seated.'; end if;
  if p_reason not in ('water','help','bill') then raise exception 'pick water, help or the bill'; end if;
  select id into v_id from table_calls where booking_id = p_booking and reason = p_reason and done_at is null;
  if v_id is not null then return v_id; end if;
  select name into v_name from night_members where id = v_member;
  insert into table_calls (booking_id, member_name, reason) values (p_booking, v_name, p_reason) returning id into v_id;
  return v_id;
end $$;

create or replace function public.staff_clear_call(p_call uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_brewery text;
begin
  select b.brewery_id into v_brewery from table_calls c join bookings b on b.id = c.booking_id where c.id = p_call;
  if v_brewery is null or not is_staff(v_brewery) then raise exception 'staff only'; end if;
  update table_calls set done_at = now() where id = p_call and done_at is null;
end $$;

-- ---------- Event RSVPs ----------
create table if not exists public.event_rsvps (
  event_id text not null references public.events(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  code text not null,
  created_at timestamptz not null default now(),
  primary key (event_id, user_id)
);
alter table public.event_rsvps enable row level security;
drop policy if exists read_own_rsvps on public.event_rsvps;
create policy read_own_rsvps on public.event_rsvps for select to authenticated using (user_id = auth.uid());
grant select on public.event_rsvps to authenticated;
revoke insert, update, delete on public.event_rsvps from anon, authenticated;

create or replace function public.rsvp(p_event text, p_going boolean)
returns text language plpgsql security definer set search_path = public as $$
declare e events%rowtype; p profiles%rowtype; v_code text;
begin
  if auth.uid() is null then raise exception 'sign in first'; end if;
  select * into p from profiles where id = auth.uid();
  if p.id is null then raise exception 'Make your taste card first.'; end if;
  select * into e from events where id = p_event for update;
  if e.id is null then raise exception 'event not found'; end if;
  if not p_going then
    delete from event_rsvps where event_id = p_event and user_id = auth.uid();
    if found then update events set seats_left = seats_left + 1 where id = p_event; end if;
    return null;
  end if;
  select code into v_code from event_rsvps where event_id = p_event and user_id = auth.uid();
  if v_code is not null then return v_code; end if;
  if e.alcohol and (not p.adult or p.no_alcohol) then raise exception 'This one is a tasting, for 21 and over.'; end if;
  if e.starts_at < now() - interval '3 hours' then raise exception 'This event has already happened.'; end if;
  if e.seats_left <= 0 then raise exception 'Sorry, it''s full.'; end if;
  v_code := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
  insert into event_rsvps (event_id, user_id, code) values (p_event, auth.uid(), v_code);
  update events set seats_left = seats_left - 1 where id = p_event;
  return v_code;
end $$;

revoke execute on function public.call_staff(uuid,text), public.staff_clear_call(uuid), public.rsvp(text,boolean) from public, anon;
grant execute on function public.call_staff(uuid,text), public.staff_clear_call(uuid), public.rsvp(text,boolean) to authenticated;

-- ---------- Quick entry and real delete (6 Dec) ----------
-- false = joined with just a name; their beer taste is unknown, so crew matching skips it.
alter table public.profiles add column if not exists taste_set boolean not null default true;

-- "Delete my data": removes the person's auth user, and every row cascades from it
-- (profile, nights they host, crew memberships, votes, stamps, tickets). Seats go back first.
create or replace function public.delete_me()
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'sign in first'; end if;
  update events e set seats_left = e.seats_left + 1
    from event_rsvps r where r.event_id = e.id and r.user_id = auth.uid();
  delete from auth.users where id = auth.uid();
end $$;
revoke execute on function public.delete_me() from public, anon;
grant execute on function public.delete_me() to authenticated;

-- ---------- Bill splitting: "I had some" on a shared dish (6 Dec) ----------
-- A line's cost splits evenly among the person who ordered it and everyone who shared it.
create table if not exists public.line_shares (
  line_id uuid not null references public.order_lines(id) on delete cascade,
  member_id uuid not null references public.night_members(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (line_id, member_id)
);
alter table public.line_shares enable row level security;
drop policy if exists read_shares on public.line_shares;
create policy read_shares on public.line_shares for select to authenticated
  using (exists (select 1 from order_lines l where l.id = line_id and can_see_booking(l.booking_id)));
grant select on public.line_shares to authenticated;

-- Each person adds or removes only themselves; nobody can put a share on someone else.
create or replace function public.share_line(p_line uuid, p_on boolean)
returns void language plpgsql security definer set search_path = public as $$
declare v_night uuid; v_owner uuid; v_me uuid;
begin
  select b.night_id, l.member_id into v_night, v_owner
    from order_lines l join bookings b on b.id = l.booking_id where l.id = p_line;
  if v_night is null then raise exception 'item not found'; end if;
  v_me := my_member(v_night);
  if v_me is null then raise exception 'only the crew can share this'; end if;
  if v_me = v_owner then raise exception 'you ordered this one'; end if;
  if p_on then
    insert into line_shares (line_id, member_id) values (p_line, v_me) on conflict do nothing;
  else
    delete from line_shares where line_id = p_line and member_id = v_me;
  end if;
end $$;
revoke execute on function public.share_line(uuid, boolean) from public, anon;
grant execute on function public.share_line(uuid, boolean) to authenticated;

-- ---------- Realtime ----------
do $$
declare t text;
begin
  foreach t in array array['nights','night_members','votes','bookings','order_lines','stamps','table_calls','events','event_rsvps','line_shares'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
