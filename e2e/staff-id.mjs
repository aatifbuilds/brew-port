// Opens the app once as "staff", saves the session to .e2e/staff.json and prints the user id.
import { mkdirSync } from 'node:fs'
import { chromium, BASE } from './pw.mjs'
mkdirSync('.e2e', { recursive: true })
const browser = await chromium.launch()
const ctx = await browser.newContext()
const page = await ctx.newPage()
await page.goto(BASE + '#/console')
await page.getByText('Brewery console').waitFor()
const uid = await page.evaluate(() => { const k = Object.keys(localStorage).find((x) => x.includes('auth-token')); return JSON.parse(localStorage.getItem(k)).user.id })
await ctx.storageState({ path: '.e2e/staff.json' })
console.log(uid)
await browser.close()
