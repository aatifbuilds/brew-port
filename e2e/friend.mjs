// A friend on another phone opens the night link, gives a first name and votes.
// node e2e/friend.mjs <night url> <name> <vote index> [add-dish]
import { chromium } from './pw.mjs'
const [url, name, idx = '0', extra] = process.argv.slice(2)
const browser = await chromium.launch()
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })).newPage()
await page.goto(url)
await page.getByRole('button', { name: 'Join the vote' }).click()
const sheet = page.getByRole('dialog', { name: 'Join the vote' })
await sheet.getByLabel('Your first name').fill(name)
await sheet.getByRole('button', { name: 'Yes', exact: true }).click()
await sheet.getByRole('button', { name: 'Join the vote' }).click()
await page.locator('button.vote').nth(Number(idx)).click()
await page.locator('.mine').waitFor()
console.log(`${name} joined and voted`)
await browser.close()
