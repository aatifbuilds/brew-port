// End-to-end demo path against the real Supabase project, as three separate phones:
// host (Asha), friend (Neel) and brewery staff (console). Run after `node e2e/staff-id.mjs`
// and granting that staff id. Usage: node e2e/demo-path.mjs   (BASE_URL to test the live site)
import { mkdirSync } from 'node:fs'
import { chromium, BASE } from './pw.mjs'

const OUT = 'shots/e2e'
mkdirSync(OUT, { recursive: true })
const browser = await chromium.launch()
const phone = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
const errors = []
let step = 0
const pass = (m) => console.log(`PASS  ${++step}. ${m}`)

async function open(name, opts) {
  const ctx = await browser.newContext(opts)
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(BASE).origin }).catch(() => {})
  const page = await ctx.newPage()
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`[${name}] ${m.text()}`) })
  page.on('pageerror', (e) => errors.push(`[${name}] ${e.message}`))
  return page
}
const shot = (page, name) => page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true })

async function onboard(page, { name, quiz, diet, allergies = [] }) {
  // The optional taste card. People who already gave a name skip straight to the drink question.
  if (await page.getByLabel('Your first name').isVisible().catch(() => false)) {
    await page.getByLabel('Your first name').fill(name)
    await page.getByRole('button', { name: 'Yes', exact: true }).click()
    await page.getByRole('button', { name: 'Continue' }).click()
  }
  await page.getByRole('button', { name: /^Beer, mostly/ }).click()
  for (const q of quiz) await page.getByRole('button', { name: new RegExp(q) }).click()
  await page.getByRole('button', { name: diet, exact: true }).click()
  for (const a of allergies) await page.getByRole('button', { name: a }).click()
  await page.getByRole('button', { name: 'Make my taste card' }).click()
  await page.getByText(`${name}'s taste card`).waitFor()
}

try {
  // ---------- Host ----------
  const host = await open('host', phone)
  await host.goto(BASE + '#/')
  await host.getByRole('heading', { name: /Plan a brewery night/ }).waitFor()
  await shot(host, '01-home')
  await host.getByRole('link', { name: 'Browse breweries' }).click()
  await host.getByRole('link', { name: /Make your taste card to rank these/ }).click()
  await onboard(host, { name: 'Asha', quiz: ['Yes, bring it', 'Curious', 'Easy on it', 'Light'], diet: 'Veg' })
  await shot(host, '02-taste-card')
  pass('host makes the optional taste card (name, 21+, 4 quiz cards, food rules)')

  await host.getByRole('button', { name: 'See breweries for me' }).click()
  await host.getByRole('heading', { name: 'Where tonight?' }).waitFor()
  await host.getByText('Best match').waitFor()
  await shot(host, '03-discover')
  await host.getByRole('link', { name: /Copperline Brewing/ }).click()
  await host.getByRole('heading', { name: 'For you' }).waitFor()
  await shot(host, '04-brewery')
  pass('discover ranks breweries; brewery page shows picks with reasons')

  await host.getByRole('link', { name: 'Plan a night here' }).click()
  await host.getByRole('heading', { name: 'New night' }).waitFor()
  await host.getByRole('button', { name: 'Start the vote' }).click()
  await host.waitForURL(/#\/n\//)
  const nightUrl = host.url()
  await host.getByRole('heading', { name: 'Where tonight?' }).waitFor()
  pass(`host starts a night: ${nightUrl.split('#')[1]}`)

  // ---------- Friend opens the WhatsApp link ----------
  const friend = await open('friend', phone)
  await friend.goto(nightUrl)
  await friend.getByText('Asha invited you').waitFor()
  await shot(friend, '05-invite')
  await friend.getByRole('button', { name: 'Join the vote' }).click()
  const sheet = friend.getByRole('dialog', { name: 'Join the vote' })
  await sheet.getByLabel('Your first name').fill('Neel')
  await sheet.getByRole('button', { name: 'Yes', exact: true }).click()
  await sheet.getByRole('button', { name: 'Join the vote' }).click()
  await friend.getByRole('heading', { name: 'Where tonight?' }).waitFor()
  pass('friend joins from the link with a first name only (no quiz, no install, no login)')

  await friend.locator('button.vote').nth(1).click()
  await friend.locator('.mine').waitFor()
  await host.locator('.avatar .tick').first().waitFor()
  pass('friend votes; host sees it live')

  await host.locator('button.vote').first().click()
  if (await host.getByRole('button', { name: /practice votes/ }).count()) throw new Error('rehearsal button must be hidden without ?rehearse')
  await host.goto(nightUrl + '?rehearse')
  await host.getByRole('button', { name: /add 4 practice votes/ }).click()
  await host.getByText(/6 of \d+ voted/).waitFor()
  await shot(host, '06-vote')
  await friend.getByText(/6 of \d+ voted/).waitFor({ timeout: 15000 })
  pass('demo friends fill the vote; both phones show 6 votes')

  await host.getByRole('button', { name: 'Close the vote' }).click()
  // Fewer votes than the crew size: the host is asked first.
  if (await host.getByRole('button', { name: 'Close anyway' }).isVisible().catch(() => false)) await host.getByRole('button', { name: 'Close anyway' }).click()
  await host.getByRole('heading', { name: 'Copperline Brewing' }).waitFor()
  await host.getByRole('button', { name: 'Request the table' }).click()
  await host.getByLabel('Table pass').waitFor()
  await friend.getByLabel('Table pass').waitFor({ timeout: 15000 })
  pass('host closes the vote and requests the table; the table pass appears on both phones')

  await friend.getByRole('button', { name: 'Add a dish to the pass' }).click()
  await friend.getByRole('dialog').waitFor()
  await shot(friend, '07-add-sheet')
  const sheet = friend.getByRole('dialog')
  await sheet.locator('.add').first().click()
  const count = sheet.locator('.stepper .count').first()
  await count.waitFor()
  const read = async () => Number((await count.textContent()).trim())
  if (await read() !== 1) throw new Error('stepper should show 1 after the first add')
  await sheet.getByRole('button', { name: /^One more/ }).first().click()
  await friend.waitForFunction(() => document.querySelector('[role=dialog] .stepper .count')?.textContent.trim() === '2', null, { timeout: 10000 })
  await sheet.getByRole('button', { name: /^One less/ }).first().click()
  await friend.waitForFunction(() => document.querySelector('[role=dialog] .stepper .count')?.textContent.trim() === '1', null, { timeout: 10000 })
  await friend.waitForTimeout(800)
  if (await read() !== 1) throw new Error('stepper should settle back on 1')
  await shot(friend, '07b-stepper')
  pass('stepper on the add sheet counts +1, +2, then -1 back to 1')
  await sheet.getByRole('button', { name: 'Done' }).click()
  await host.getByRole('heading', { name: 'The pre-order' }).waitFor({ timeout: 15000 })
  await shot(host, '08-table-pass')
  pass('friend pre-orders from crew picks; host sees the pre-order')

  // ---------- Staff console ----------
  const staff = await open('staff', { viewport: { width: 1440, height: 900 }, storageState: '.e2e/staff.json' })
  await staff.goto(BASE + '#/staff')
  await staff.getByRole('heading', { name: /Tonight,/ }).waitFor()
  const row = staff.locator('tr', { hasText: "Asha's crew" }).last()
  await row.waitFor()
  await shot(staff, '09-console')
  await row.getByRole('button', { name: 'Confirm' }).click()
  await host.getByText('Confirmed', { exact: true }).waitFor({ timeout: 15000 })
  pass('staff confirms; host sees Confirmed')

  await row.getByRole('button', { name: 'Seat' }).click()
  await host.getByRole('button', { name: 'Order a round' }).waitFor({ timeout: 15000 })
  await friend.getByRole('button', { name: 'Order a round' }).waitFor({ timeout: 15000 })
  pass('staff seats the table; both phones switch to At the table')

  await host.getByRole('button', { name: 'Order a round' }).click()
  await host.getByRole('dialog').locator('.add').first().click()
  // Inside the sheet the stepper count is the feedback (no toast), so wait for it to read 1.
  await host.waitForFunction(() => document.querySelector('[role=dialog] .stepper .count')?.textContent.trim() === '1', null, { timeout: 10000 })
  await host.getByRole('button', { name: 'Done' }).click()
  pass('host orders a round from their own phone')

  // Rows are grouped per person, item and status ("2 × Hazy IPA"), so add up quantities, not rows.
  const myLines = async () => (await host.getByLabel('Orders').locator('.item', { hasText: 'You' }).locator('.nm').allTextContents())
    .reduce((s, t) => s + (Number(t.match(/^(\d+) ×/)?.[1]) || 1), 0)
  await host.getByLabel('Orders').locator('.item', { hasText: 'You' }).first().waitFor()
  const before = await myLines()
  await host.getByRole('button', { name: 'Same again for me' }).click()
  await host.getByText('Same again, sent to the bar').waitFor()
  await host.waitForTimeout(1500)
  await host.getByRole('button', { name: 'Same again for me' }).click()
  await host.waitForTimeout(2500)
  const after = await myLines()
  if (after !== before + 2) throw new Error(`same again: expected ${before + 2} drinks, got ${after}`)
  pass(`"Same again" twice adds exactly one drink each time (${before} -> ${after})`)

  await host.getByRole('button', { name: 'Bring the bill' }).click()
  await host.getByRole('button', { name: 'Bill on its way' }).waitFor()
  await staff.locator('tr', { hasText: "Asha's crew" }).last().locator('.callbadge', { hasText: 'Bill' }).waitFor({ timeout: 15000 })
  await row.click()
  await staff.getByLabel('Table orders').getByText(/Bill requested/).waitFor()
  await shot(staff, '10b-console-call')
  await staff.getByLabel('Table orders').getByRole('button', { name: 'Done' }).first().click()
  await host.getByRole('button', { name: 'Bring the bill' }).waitFor({ timeout: 15000 })
  pass('"Bring the bill" shows on the console live and clears when staff tap Done')

  await row.click()
  await staff.getByLabel('Table orders').waitFor()
  await staff.getByLabel('Table orders').getByRole('button', { name: 'Start' }).first().waitFor({ timeout: 15000 })
  await shot(staff, '10-console-table')
  await staff.getByLabel('Table orders').getByRole('button', { name: 'Start' }).first().click()
  await staff.getByLabel('Table orders').getByRole('button', { name: 'Served' }).first().click()
  await host.getByText('Stamp collected').waitFor({ timeout: 20000 })
  await friend.getByText('Stamp collected').waitFor({ timeout: 20000 })
  await host.waitForTimeout(700)
  await shot(host, '11-stamp')
  pass('staff serves an item; a stamp lands on BOTH phones live')

  await host.getByRole('link', { name: 'Open my passport' }).click()
  await host.getByRole('heading', { name: /visits?, \d+ brewer/ }).waitFor()
  await host.getByRole('img', { name: /Copperline Brewing stamp/ }).waitFor()
  await shot(host, '12-passport')
  pass('passport shows the Copperline stamp, tier and next pick')

  await row.getByRole('button', { name: 'Close' }).click()
  await friend.getByRole('heading', { name: 'The bill' }).waitFor({ timeout: 15000 })
  await shot(friend, '13-bill')
  pass('staff closes the table; the bill shows per person')

  // Book a table straight from a brewery page (no vote)
  await host.goto(BASE + '#/b/copperline')
  await host.getByRole('link', { name: 'Book a table' }).click()
  await host.getByRole('button', { name: 'Hold the table' }).click()
  await host.getByRole('heading', { name: 'Book the table' }).waitFor({ timeout: 15000 })
  await host.getByRole('button', { name: 'Request the table' }).click()
  await host.getByLabel('Table pass').waitFor()
  await host.getByText(/Waiting for Copperline Brewing to confirm/).waitFor()
  pass('Book a table goes straight to booking, no vote; pass waits for confirmation')

  // Event RSVP survives a reload
  await host.goto(BASE + '#/events')
  await host.getByRole('heading', { name: 'This week' }).waitFor()
  await host.getByRole('button', { name: 'RSVP' }).first().click()
  await host.getByRole('heading', { name: 'My tickets' }).waitFor()
  await host.reload()
  await host.getByRole('heading', { name: 'My tickets' }).waitFor({ timeout: 15000 })
  await shot(host, '14-events')
  pass('RSVP saves a ticket that survives a reload')
} catch (e) {
  console.log(`FAIL  after step ${step}: ${e.message.split('\n').slice(0,14).join('\n')}`)
  process.exitCode = 1
} finally {
  const real = errors.filter((e) => !/favicon|DevTools/.test(e))
  console.log(real.length ? `Console errors (${real.length}):\n${real.slice(0, 10).join('\n')}` : 'Console errors: 0')
  await browser.close()
}
