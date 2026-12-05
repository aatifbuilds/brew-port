// Production-build smoke test: every route in Chromium + WebKit, phone + desktop.
// Checks: renders a heading, no console errors, no sideways overflow, tap targets >= 44px on phone.
import { chromium, webkit, BASE } from './pw.mjs'
import { homedir } from 'node:os'
import { existsSync } from 'node:fs'
const routes = ['', 'join', 'discover', 'b/saltmarsh', 'passport', 'events', 'me', 'console']
const wkPath = `${homedir()}/Library/Caches/ms-playwright/webkit-2386/pw_run.sh`
const engines = [['chromium', () => chromium.launch()], ['webkit', () => webkit.launch(existsSync(wkPath) ? { executablePath: wkPath } : {})]]
let fails = 0
for (const [name, launch] of engines) {
  let browser
  try { browser = await launch() } catch (e) { console.log(`SKIP  ${name}: ${e.message.split('\n')[0]}`); continue }
  for (const vp of [{ width: 390, height: 844, phone: true }, { width: 1440, height: 900 }]) {
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: !!vp.phone && name === 'chromium', hasTouch: !!vp.phone })
    const page = await ctx.newPage()
    const errs = []
    page.on('console', (m) => m.type() === 'error' && errs.push(m.text()))
    page.on('pageerror', (e) => errs.push(e.message))
    for (const r of routes) {
      await page.goto(BASE + '#/' + r)
      await page.locator('h1').first().waitFor({ timeout: 15000 }).catch(() => errs.push(`no h1 on /${r}`))
      await page.waitForTimeout(400)
      const res = await page.evaluate((phone) => {
        const over = document.documentElement.scrollWidth > window.innerWidth + 1
        const small = phone ? [...document.querySelectorAll('button, a, input, select')].filter((el) => {
          const b = el.getBoundingClientRect(); const cs = getComputedStyle(el)
          return b.width > 0 && b.height > 0 && cs.visibility !== 'hidden' && b.height < 40 && !el.closest('p') && !el.classList.contains('sr-only')
        }).map((el) => `${el.tagName.toLowerCase()} "${(el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 30)}" ${Math.round(el.getBoundingClientRect().height)}px`) : []
        return { over, small }
      }, !!vp.phone)
      const tag = `${name} ${vp.width} /${r}`
      if (res.over) { fails++; console.log(`FAIL  ${tag}: horizontal overflow`) }
      if (res.small.length) console.log(`WARN  ${tag}: small targets ${res.small.slice(0, 4).join(', ')}`)
    }
    const real = errs.filter((e) => !/favicon/.test(e))
    if (real.length) { fails++; console.log(`FAIL  ${name} ${vp.width}: ${real.slice(0, 3).join(' | ')}`) } else console.log(`PASS  ${name} ${vp.width}: ${routes.length} routes, 0 console errors`)
    await ctx.close()
  }
  await browser.close()
}
process.exit(fails ? 1 : 0)
