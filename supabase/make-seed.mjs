// Writes supabase/seed.sql from the sample data below. Run: node supabase/make-seed.mjs
// Every brewery here is fictional sample data for a case-study demo.
import { writeFileSync } from 'node:fs'

const breweries = [
  { id: 'copperline', name: 'Copperline Brewing', area: 'Indiranagar', tagline: 'Copper kettles, hazy pours and an acoustic set most nights.', vibe: ['lively', 'live-music', 'large-groups'], price: 3, hours: '12 PM – 1 AM', tonight: 'Acoustic set at 9', brand: { bg: '#6e3519', ink: '#f6e7cf', accent: '#eaa340', motif: 'rays', mark: 'CB' },
    beers: [
      ['Copper Haze', 'Hazy IPA', 6.2, 'Mango, pine, soft finish', 5, 1, 3, 0],
      ['Kettle Gold', 'Helles lager', 4.8, 'Crisp bread, clean', 1, 0, 2, 1],
      ['Indira Wit', 'Belgian witbier', 5.0, 'Orange peel, coriander', 4, 1, 1, 0],
      ['Night Shift', 'Oatmeal stout', 6.0, 'Cocoa, coffee, silky', 0, 0, 2, 5],
      ['Jamun Sour', 'Fruited sour', 4.5, 'Tart jamun, salt', 4, 5, 0, 0],
      ['Red Bus', 'Amber ale', 5.4, 'Caramel, toast', 1, 0, 3, 3],
    ] },
  { id: 'hopshed', name: 'Hopshed', area: 'Koramangala', tagline: 'Big tables, bigger IPAs and every match on the big screen.', vibe: ['lively', 'sports', 'large-groups'], price: 2, hours: '12 PM – 12:30 AM', tonight: 'Football on the big screen at 8:30', brand: { bg: '#283f26', ink: '#efe9d2', accent: '#c7d45a', motif: 'hops', mark: 'HS' },
    beers: [
      ['Shed Hazy', 'New England IPA', 6.5, 'Passionfruit, oats', 5, 0, 3, 0],
      ['Pitch Pils', 'Pilsner', 4.9, 'Grassy, snappy', 1, 0, 3, 0],
      ['Double Header', 'West Coast DIPA', 8.0, 'Resin, grapefruit, bitter', 3, 0, 5, 0],
      ['Halftime Hefe', 'Hefeweizen', 5.2, 'Banana, clove', 4, 0, 1, 0],
      ['Extra Time', 'Porter', 5.6, 'Chocolate, light smoke', 0, 0, 2, 4],
      ['Ref Shandy', 'Lemon shandy', 2.5, 'Lemon, light', 3, 2, 0, 0],
    ] },
  { id: 'kettle-kiln', name: 'Kettle & Kiln', area: 'HSR Layout', tagline: 'Malt-forward ales and pizza from a wood-fired kiln.', vibe: ['chill', 'family', 'outdoor'], price: 2, hours: '11 AM – 11:30 PM', tonight: 'Board games all evening', brand: { bg: '#3a281d', ink: '#f3e3c8', accent: '#da8a4c', motif: 'grid', mark: 'K&K' },
    beers: [
      ['Kiln Brown', 'Brown ale', 5.3, 'Nutty, toffee', 0, 0, 2, 4],
      ['Ember Lager', 'Vienna lager', 5.0, 'Toasted malt, dry', 1, 0, 2, 2],
      ['Garden Wheat', 'American wheat', 4.6, 'Lemon, soft bread', 3, 0, 1, 0],
      ['Smoke Signal', 'Smoked porter', 6.1, 'Campfire, cocoa', 0, 0, 2, 5],
      ['Pale Hours', 'Pale ale', 5.1, 'Citrus, biscuit', 3, 0, 3, 1],
      ['Kokum Gose', 'Gose', 4.2, 'Kokum, sea salt', 3, 4, 0, 0],
    ] },
  { id: 'saltmarsh', name: 'Saltmarsh Ales', area: 'Koramangala', tagline: 'Sours and goses on a rooftop that catches the breeze.', vibe: ['chill', 'rooftop'], price: 3, hours: '4 PM – 1 AM', tonight: 'Sour flight launch', brand: { bg: '#1c454d', ink: '#e8f1ea', accent: '#f1b85c', motif: 'waves', mark: 'SA' },
    beers: [
      ['Tidepool Gose', 'Gose', 4.0, 'Lime, salt', 3, 4, 0, 0],
      ['Guava Marsh', 'Fruited sour', 5.0, 'Pink guava, chilli salt', 5, 4, 0, 0],
      ['Low Tide', 'Berliner weisse', 3.5, 'Lemon, light', 3, 5, 0, 0],
      ['Driftwood', 'Barrel-aged sour', 6.8, 'Oak, cherry', 3, 5, 1, 2],
      ['Harbour Haze', 'Hazy pale', 5.5, 'Pineapple, soft', 5, 1, 2, 0],
      ['Fog Lager', 'Rice lager', 4.4, 'Clean, dry', 1, 0, 1, 0],
    ] },
  { id: 'northyard', name: 'Northyard', area: 'Hebbal', tagline: 'Stouts, smoke and a long deck by the lake.', vibe: ['chill', 'outdoor', 'large-groups'], price: 2, hours: '12 PM – 12 AM', tonight: 'Stand-up comedy at 9:30', brand: { bg: '#1e242c', ink: '#ece4d4', accent: '#e3a74c', motif: 'peaks', mark: 'NY' },
    beers: [
      ['Lakeside Stout', 'Dry stout', 4.6, 'Roast, dry', 0, 0, 3, 5],
      ['Northern Lager', 'Dortmunder', 5.2, 'Honeyed malt', 1, 0, 2, 1],
      ['Deck Wheat', 'Witbier', 4.9, 'Orange, spice', 4, 1, 1, 0],
      ['Coal Road', 'Imperial stout', 9.5, 'Espresso, dark fruit', 1, 0, 3, 5],
      ['Hebbal Hazy', 'Hazy IPA', 6.3, 'Peach, citrus', 5, 0, 3, 0],
      ['Rust', 'Red ale', 5.0, 'Toffee, berry', 2, 0, 2, 3],
    ] },
  { id: 'tall-grass', name: 'Tall Grass Brewery', area: 'Whitefield', tagline: 'Wheat beers and a lawn the size of a pitch.', vibe: ['family', 'outdoor', 'live-music'], price: 2, hours: '11 AM – 12 AM', tonight: 'Live band at 8', brand: { bg: '#574515', ink: '#f7efd8', accent: '#f2c24f', motif: 'dots', mark: 'TG' },
    beers: [
      ['Lawn Hefe', 'Hefeweizen', 5.1, 'Banana, clove, soft', 4, 0, 1, 0],
      ['Dunkel Field', 'Dunkelweizen', 5.4, 'Caramel, banana bread', 2, 0, 1, 3],
      ['Sunny Side', 'Wheat ale', 4.5, 'Lemon, honey', 4, 1, 1, 0],
      ['Tall IPA', 'American IPA', 6.4, 'Pine, orange', 3, 0, 4, 0],
      ['Monsoon Gose', 'Gose', 4.3, 'Raw mango, salt', 4, 4, 0, 0],
      ['Haybale Lager', 'Kellerbier', 4.9, 'Bready, unfiltered', 1, 0, 2, 1],
    ] },
]

// name, diet, spice, allergens, price, signature, note, pairs (beer index)
const food = [
  ['Loaded fries', 'veg', 1, ['dairy'], 320, false, 'Cheese sauce, jalapeño, spring onion', [1, 5]],
  ['Paneer tikka', 'veg', 2, ['dairy'], 420, true, 'Charred, mint chutney', [0, 2]],
  ['Peri-peri chicken wings', 'nonveg', 3, [], 480, true, 'Six wings, lime', [0, 1]],
  ['Mushroom pepper fry', 'veg', 2, [], 360, false, 'Black pepper, curry leaf', [3, 5]],
  ['Pork belly bites', 'nonveg', 1, [], 560, false, 'Sticky, crackling', [3, 5]],
  ['Prawn ghee roast', 'nonveg', 3, ['dairy'], 620, true, 'Mangalorean, butter-garlic', [2, 4]],
  ['Nachos grande', 'veg', 1, ['dairy'], 380, false, 'Beans, salsa, sour cream', [1, 2]],
  ['Masala peanuts', 'veg', 2, ['nuts'], 180, false, 'Onion, tomato, lime', [1, 4]],
  ['Margherita flatbread', 'veg', 0, ['gluten', 'dairy'], 450, false, 'Wood-fired, basil', [1, 2]],
  ['Egg bhurji pav', 'egg', 2, ['gluten'], 260, false, 'Street-style, buttered pav', [1, 0]],
]

const q = (v) => v === null || v === undefined ? 'null' : typeof v === 'number' ? String(v) : `'${String(v).replace(/'/g, "''")}'`
const arr = (a) => `array[${a.map(q).join(',')}]::text[]`
const lines = ['-- Generated by make-seed.mjs. Fictional sample data for a case-study demo. Safe to run again.', 'begin;']

breweries.forEach((b, bi) => {
  lines.push(`insert into public.breweries (id,name,area,tagline,vibe,price_band,hours,tonight,brand,cutoff_minutes,sort) values (${q(b.id)},${q(b.name)},${q(b.area)},${q(b.tagline)},${arr(b.vibe)},${b.price},${q(b.hours)},${q(b.tonight)},${q(JSON.stringify(b.brand))}::jsonb,60,${bi}) on conflict (id) do update set name=excluded.name,area=excluded.area,tagline=excluded.tagline,vibe=excluded.vibe,price_band=excluded.price_band,hours=excluded.hours,tonight=excluded.tonight,brand=excluded.brand,sort=excluded.sort;`)
  const beerIds = b.beers.map((_, i) => `${b.id}-b${i + 1}`)
  b.beers.forEach(([name, style, abv, note, f, s, bi2, r], i) => {
    const pairs = [`${b.id}-f${(i * 3) % food.length + 1}`, `${b.id}-f${(i * 3 + 1) % food.length + 1}`]
    const price = 360 + Math.round(abv * 20)
    lines.push(`insert into public.menu_items (id,brewery_id,name,kind,style,abv,note,fruity,sour,bitter,roasty,diet,price,signature,pairs_with,sort) values (${q(beerIds[i])},${q(b.id)},${q(name)},'beer',${q(style)},${abv},${q(note)},${f},${s},${bi2},${r},'veg',${price},${i === 0},${arr(pairs)},${i}) on conflict (id) do update set name=excluded.name,style=excluded.style,abv=excluded.abv,note=excluded.note,fruity=excluded.fruity,sour=excluded.sour,bitter=excluded.bitter,roasty=excluded.roasty,price=excluded.price,signature=excluded.signature,pairs_with=excluded.pairs_with;`)
  })
  food.forEach(([name, diet, spice, allergens, price, sig, note, pairs], i) => {
    lines.push(`insert into public.menu_items (id,brewery_id,name,kind,note,diet,spice,allergens,price,signature,pairs_with,sort) values (${q(`${b.id}-f${i + 1}`)},${q(b.id)},${q(name)},'food',${q(note)},${q(diet)},${spice},${arr(allergens)},${price},${sig},${arr(pairs.map((p) => beerIds[p]))},${10 + i}) on conflict (id) do update set name=excluded.name,note=excluded.note,diet=excluded.diet,spice=excluded.spice,allergens=excluded.allergens,price=excluded.price,signature=excluded.signature,pairs_with=excluded.pairs_with;`)
  })
  lines.push(`insert into public.menu_items (id,brewery_id,name,kind,note,diet,price,sort) values (${q(`${b.id}-s1`)},${q(b.id)},'Kokum soda','soft','House-made, no alcohol','veg',160,30) on conflict (id) do nothing;`)
  lines.push(`insert into public.menu_items (id,brewery_id,name,kind,note,diet,price,sort) values (${q(`${b.id}-s2`)},${q(b.id)},'Cold-brew tonic','soft','No alcohol','veg',220,31) on conflict (id) do nothing;`)
  // More zero-proof drinks, so people who don't drink get a real menu (no alcohol-free beers: some non-drinkers avoid them).
  ;[['Jamun & lime fizz', 'Tart jamun, lime, soda', 190], ['Tender coconut cooler', 'Coconut water, mint', 180], ['Masala ginger brew', 'Fresh ginger, jaggery, black salt', 170]].forEach(([nm, note, price], i) => {
    lines.push(`insert into public.menu_items (id,brewery_id,name,kind,note,diet,price,sort) values (${q(`${b.id}-s${i + 3}`)},${q(b.id)},${q(nm)},'soft',${q(note)},'veg',${price},${32 + i}) on conflict (id) do update set name=excluded.name,note=excluded.note,price=excluded.price;`)
  })
})

const ev = [
  ['copperline', 'Acoustic Friday', 'live music', 0, 21, 0, 40, false],
  ['hopshed', 'Derby night on the big screen', 'sports', 0, 20, 0, 60, false],
  ['saltmarsh', 'Sour flight launch', 'tasting', 1, 19, 600, 18, true],
  ['northyard', 'Stand-up on the deck', 'comedy', 2, 21, 299, 35, false],
  ['kettle-kiln', 'Brew-day tour', 'tour', 3, 11, 450, 12, true],
  ['tall-grass', 'Sunday lawn band', 'live music', 2, 17, 0, 80, false],
  ['saltmarsh', 'Board-game night', 'community', 5, 19, 0, 30, false],
]
ev.forEach(([bid, title, kind, day, hour, price, seats, alc], i) => {
  lines.push(`insert into public.events (id,brewery_id,title,kind,starts_at,price,seats_left,alcohol) values ('ev${i + 1}',${q(bid)},${q(title)},${q(kind)},(((now() at time zone 'Asia/Kolkata')::date + ${day})::timestamp + time '${hour}:00') at time zone 'Asia/Kolkata',${price},${seats},${alc}) on conflict (id) do update set starts_at=excluded.starts_at,title=excluded.title;`)
})

// Sample bookings so a brewery console is never empty (marked sample, refreshed to today on every run).
lines.push(`delete from public.bookings where sample;`)
const samples = [
  ["Rahul's team", 10, '7:30 PM', 'Lager, wheat', 1, '3 paddles, 2 platters', 'seated', { fruity: 2, sour: 0.5, bitter: 2, roasty: 1 }],
  ['Meera +5', 6, '8:00 PM', 'Hazy, sour', 3, '2 paddles, nachos', 'seated', { fruity: 4, sour: 3, bitter: 1, roasty: 0 }],
  ['Kabir +3', 4, '8:30 PM', 'Stout, roasty', 5, null, 'confirmed', { fruity: 1, sour: 0, bitter: 2, roasty: 4.5 }],
  ['Birthday: Dev', 12, '9:00 PM', 'Wheat, lager', 1, 'Cake slot, 4 paddles', 'confirmed', { fruity: 3, sour: 0, bitter: 1, roasty: 1 }],
  ['Riya +6', 7, '9:30 PM', 'Sour, hazy', 2, '2 paddles', 'requested', { fruity: 4, sour: 4, bitter: 1, roasty: 0 }],
]
for (const b of breweries) {
  for (const [g, size, slot, taste, visits, pre, status, mix] of samples) {
    lines.push(`insert into public.bookings (brewery_id,group_name,party_size,booked_for,slot,taste,taste_mix,visits,preorder_note,status,sample) values (${q(b.id)},${q(g)},${size},(now() at time zone 'Asia/Kolkata')::date,${q(slot)},${q(taste)},${q(JSON.stringify(mix))}::jsonb,${visits},${q(pre)},${q(status)},true);`)
  }
}
lines.push('commit;')
writeFileSync(new URL('./seed.sql', import.meta.url), lines.join('\n') + '\n')
console.log(`seed.sql: ${lines.length} lines`)
