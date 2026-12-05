// Plays the brewery staff from the terminal: node e2e/staff-act.mjs "<group name>" confirm|seat|serve|close
import { chromium, BASE } from './pw.mjs'
const [group, act] = process.argv.slice(2)
const browser = await chromium.launch()
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, storageState: '.e2e/staff.json' })).newPage()
await page.goto(BASE + '#/console')
await page.getByRole('heading', { name: /Tonight,/ }).waitFor()
const row = page.locator('tr', { hasText: group }).last()
await row.waitFor()
if (act === 'serve') {
  await row.click()
  const panel = page.getByLabel('Table orders')
  await panel.waitFor()
  while (await panel.getByRole('button', { name: /Start|Served/ }).count()) {
    await panel.getByRole('button', { name: /Start|Served/ }).first().click()
    await page.waitForTimeout(700)
  }
} else {
  const name = { confirm: 'Confirm', seat: 'Seat', close: 'Close' }[act]
  await row.getByRole('button', { name, exact: true }).click()
  await page.waitForTimeout(1200)
}
console.log(`staff: ${act} done for "${group}"`)
await browser.close()
